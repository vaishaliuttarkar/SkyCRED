export class WeatherApiError extends Error {
  constructor(kind, title, message, options = {}) {
    super(message);
    this.name = 'WeatherApiError';
    this.kind = kind;
    this.title = title;
    this.retryable = Boolean(options.retryable);
    this.code = options.code;
    this.status = options.status;
    if (options.cause) this.cause = options.cause;
  }
}

const CONFIG_CODES = new Set([1002, 1003, 2006, 2008, 2009]);
const NOT_FOUND_CODES = new Set([1006]);
const RATE_LIMIT_CODES = new Set([2007]);

function abortError() {
  if (typeof DOMException === 'function') {
    return new DOMException('The request was aborted.', 'AbortError');
  }
  const error = new Error('The request was aborted.');
  error.name = 'AbortError';
  return error;
}

function notFoundError(city) {
  return new WeatherApiError(
    'not-found',
    'City not found',
    `We couldn't find “${city}”. Check the spelling and try another city.`,
    { retryable: false }
  );
}

function configurationError() {
  return new WeatherApiError(
    'config',
    'API configuration error',
    'The WeatherAPI key is missing, invalid, or inactive. Check the API key configuration and rebuild the app.',
    { retryable: false }
  );
}

function rateLimitError() {
  return new WeatherApiError(
    'rate-limit',
    'Temporary service limit',
    'The weather service limit has been reached. Please wait a moment and retry.',
    { retryable: true }
  );
}

function networkError(cause) {
  return new WeatherApiError(
    'network',
    'Network unavailable',
    "We can't reach the weather service. Check your internet connection and try again.",
    { retryable: true, cause }
  );
}

function timeoutError() {
  return new WeatherApiError(
    'timeout',
    'Request timed out',
    'The weather service took too long to respond. Please try again.',
    { retryable: true }
  );
}

function unavailableError(status) {
  return new WeatherApiError(
    'unavailable',
    'Service unavailable',
    'The weather service is temporarily unavailable. Please try again shortly.',
    { retryable: true, status }
  );
}

function unexpectedError(message, cause) {
  return new WeatherApiError(
    'unexpected',
    'Unexpected response',
    message || "The weather service returned a response we couldn't read. Please try again.",
    { retryable: true, cause }
  );
}

function mapApiError(error, status, city) {
  const code = Number(error && error.code);

  if (NOT_FOUND_CODES.has(code)) return notFoundError(city);
  if (CONFIG_CODES.has(code)) return configurationError();
  if (RATE_LIMIT_CODES.has(code)) return rateLimitError();
  if (status === 401 || status === 403) return configurationError();
  if (status === 429) return rateLimitError();
  if (status === 408) return timeoutError();
  if (status >= 500) return unavailableError(status);

  return new WeatherApiError(
    'api',
    'Weather service error',
    'The weather service rejected this request. Please try another city.',
    { retryable: false, code, status }
  );
}

function mapHttpStatus(status) {
  if (status === 401 || status === 403) return configurationError();
  if (status === 429) return rateLimitError();
  if (status === 408) return timeoutError();
  if (status >= 500) return unavailableError(status);

  return new WeatherApiError(
    'unexpected',
    'Unexpected response',
    'The weather service returned an unexpected status. Please try again.',
    { retryable: true, status }
  );
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isValidWeatherPayload(data) {
  if (!data || typeof data !== 'object') return false;

  const { location, current } = data;
  if (!location || typeof location !== 'object') return false;
  if (typeof location.name !== 'string' || !location.name.trim()) return false;
  if (typeof location.tz_id !== 'string' || !location.tz_id.trim()) return false;

  if (!current || typeof current !== 'object') return false;
  if (!current.condition || typeof current.condition !== 'object') return false;
  if (typeof current.condition.text !== 'string') return false;
  if (typeof current.condition.icon !== 'string') return false;

  return (
    isFiniteNumber(current.temp_c) &&
    isFiniteNumber(current.temp_f) &&
    isFiniteNumber(current.feelslike_c) &&
    isFiniteNumber(current.wind_kph) &&
    isFiniteNumber(current.humidity) &&
    isFiniteNumber(current.uv) &&
    isFiniteNumber(current.cloud) &&
    isFiniteNumber(current.vis_km) &&
    isFiniteNumber(current.pressure_mb) &&
    isFiniteNumber(current.last_updated_epoch)
  );
}

/**
 * Creates a WeatherAPI current-conditions client.
 * The fetch implementation is resolved at call time so tests can replace it.
 */
export function createWeatherClient(options = {}) {
  const {
    apiKey,
    baseUrl = 'https://api.weatherapi.com/v1/current.json',
    fetchImpl,
    timeoutMs = 15000
  } = options;

  async function getCurrent(city, requestOptions = {}) {
    const query = String(city || '').trim();
    if (!query) {
      throw new WeatherApiError(
        'validation',
        'City required',
        'Enter a city name before checking the sky.',
        { retryable: false }
      );
    }

    if (!apiKey) throw configurationError();

    const url = new URL(baseUrl);
    url.searchParams.set('key', apiKey);
    url.searchParams.set('q', query);

    const controller = new AbortController();
    const externalSignal = requestOptions.signal;
    let timedOut = false;
    let timer = null;

    const abortFromOutside = () => controller.abort();

    if (externalSignal) {
      if (externalSignal.aborted) throw abortError();
      externalSignal.addEventListener('abort', abortFromOutside, { once: true });
    }

    if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
    }

    try {
      const doFetch = fetchImpl || ((...args) => globalThis.fetch(...args));
      const response = await doFetch(url.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: controller.signal
      });

      const raw = await response.text();
      let data = null;
      let parseFailure = null;

      try {
        data = JSON.parse(raw);
      } catch (cause) {
        parseFailure = cause;
      }

      if (data && data.error) {
        throw mapApiError(data.error, response.status, query);
      }

      if (!response.ok) {
        throw mapHttpStatus(response.status);
      }

      if (parseFailure) {
        throw unexpectedError(
          'The weather service returned an unreadable response. Please try again.',
          parseFailure
        );
      }

      if (!isValidWeatherPayload(data)) {
        throw unexpectedError(
          'The weather service returned incomplete weather data. Please try again.'
        );
      }

      return { data, raw };
    } catch (error) {
      if (error instanceof WeatherApiError) throw error;
      if (error && error.name === 'AbortError') {
        if (timedOut) throw timeoutError();
        throw abortError();
      }
      if (error instanceof TypeError) throw networkError(error);

      throw unexpectedError(undefined, error);
    } finally {
      if (timer) clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', abortFromOutside);
      }
    }
  }

  return { getCurrent };
}
