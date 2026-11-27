import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WeatherApiError,
  createWeatherClient,
  isValidWeatherPayload
} from '../public/js/api.js';

const BASE_PAYLOAD = {
  location: {
    name: 'Mumbai',
    region: 'Maharashtra',
    country: 'India',
    tz_id: 'Asia/Kolkata',
    localtime: '2026-11-27 23:00',
    localtime_epoch: 1795801200
  },
  current: {
    last_updated_epoch: 1795800600,
    last_updated: '2026-11-27 23:00',
    temp_c: 25.4,
    temp_f: 77.7,
    feelslike_c: 25.8,
    condition: {
      text: 'Smoky haze',
      icon: '//cdn.weatherapi.com/weather/64x64/night/149.png',
      code: 1036
    },
    wind_kph: 6.1,
    wind_dir: 'NE',
    humidity: 52,
    cloud: 0,
    vis_km: 10,
    pressure_mb: 1015,
    uv: 0,
    is_day: 0
  }
};

function payload(overrides = {}) {
  const copy = JSON.parse(JSON.stringify(BASE_PAYLOAD));
  return {
    ...copy,
    ...overrides,
    location: { ...copy.location, ...(overrides.location || {}) },
    current: {
      ...copy.current,
      ...(overrides.current || {}),
      condition: { ...copy.current.condition, ...(overrides.current?.condition || {}) }
    }
  };
}

function jsonResponse(body, status = 200) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

function clientWith(fetchImpl, options = {}) {
  return createWeatherClient({ apiKey: 'test-key', fetchImpl, ...options });
}

async function expectKind(promise, kind) {
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof WeatherApiError);
    assert.equal(error.kind, kind);
    return true;
  });
}

test('a successful request returns parsed data and the exact raw response', async () => {
  const raw = JSON.stringify(payload());
  let requestedUrl = null;
  const client = clientWith(async (url) => {
    requestedUrl = new URL(url);
    return new Response(raw, { status: 200, headers: { 'Content-Type': 'application/json' } });
  });

  const result = await client.getCurrent('Mumbai');
  assert.equal(result.data.location.name, 'Mumbai');
  assert.equal(result.raw, raw);
  assert.equal(requestedUrl.searchParams.get('q'), 'Mumbai');
  assert.equal(requestedUrl.searchParams.get('key'), 'test-key');
  assert.equal(requestedUrl.pathname, '/v1/current.json');
});

test('an empty city never calls the API', async () => {
  let calls = 0;
  const client = clientWith(async () => {
    calls += 1;
    return jsonResponse(payload());
  });

  await expectKind(client.getCurrent('   '), 'validation');
  assert.equal(calls, 0);
});

test('a missing API key returns a configuration error without calling fetch', async () => {
  let calls = 0;
  const client = createWeatherClient({
    apiKey: '',
    fetchImpl: async () => {
      calls += 1;
      return jsonResponse(payload());
    }
  });

  await expectKind(client.getCurrent('Mumbai'), 'config');
  assert.equal(calls, 0);
});

test('WeatherAPI error codes map to user-facing error kinds', async () => {
  await expectKind(
    clientWith(async () => jsonResponse({ error: { code: 1006, message: 'No location found' } }, 400)).getCurrent('Nowhere'),
    'not-found'
  );
  await expectKind(
    clientWith(async () => jsonResponse({ error: { code: 2006, message: 'Invalid key' } }, 403)).getCurrent('Mumbai'),
    'config'
  );
  await expectKind(
    clientWith(async () => jsonResponse({ error: { code: 2007, message: 'Quota exceeded' } }, 403)).getCurrent('Mumbai'),
    'rate-limit'
  );
});

test('HTTP failures map before JSON parsing so empty error bodies are handled', async () => {
  await expectKind(
    clientWith(async () => new Response('', { status: 401 })).getCurrent('Mumbai'),
    'config'
  );
  await expectKind(
    clientWith(async () => new Response('', { status: 429 })).getCurrent('Mumbai'),
    'rate-limit'
  );
  await expectKind(
    clientWith(async () => new Response('', { status: 500 })).getCurrent('Mumbai'),
    'unavailable'
  );
  await expectKind(
    clientWith(async () => new Response('', { status: 408 })).getCurrent('Mumbai'),
    'timeout'
  );
});

test('network failures, invalid JSON and incomplete payloads are normalized', async () => {
  await expectKind(
    clientWith(async () => {
      throw new TypeError('Failed to fetch');
    }).getCurrent('Mumbai'),
    'network'
  );

  await expectKind(
    clientWith(async () => new Response('not json', { status: 200 })).getCurrent('Mumbai'),
    'unexpected'
  );

  await expectKind(
    clientWith(async () => jsonResponse({ location: { name: 'Mumbai', tz_id: 'UTC' }, current: {} })).getCurrent('Mumbai'),
    'unexpected'
  );
});

test('a slow request becomes a timeout error', async () => {
  const client = clientWith(
    (url, options) =>
      new Promise((resolve, reject) => {
        options.signal.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      }),
    { timeoutMs: 20 }
  );

  await expectKind(client.getCurrent('Mumbai'), 'timeout');
});

test('external aborts surface as AbortError and are not reported as API errors', async () => {
  const controller = new AbortController();
  const client = clientWith(
    (url, options) =>
      new Promise((resolve, reject) => {
        options.signal.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      })
  );

  const promise = client.getCurrent('Mumbai', { signal: controller.signal });
  controller.abort();

  await assert.rejects(promise, (error) => error.name === 'AbortError');
});

test('an already-aborted signal does not call fetch', async () => {
  let calls = 0;
  const controller = new AbortController();
  controller.abort();
  const client = clientWith(async () => {
    calls += 1;
    return jsonResponse(payload());
  });

  await assert.rejects(client.getCurrent('Mumbai', { signal: controller.signal }), (error) => {
    return error.name === 'AbortError';
  });
  assert.equal(calls, 0);
});

test('payload validation rejects missing or malformed weather fields', () => {
  assert.equal(isValidWeatherPayload(payload()), true);
  assert.equal(isValidWeatherPayload(null), false);
  assert.equal(isValidWeatherPayload({}), false);
  assert.equal(isValidWeatherPayload(payload({ current: { temp_c: '25' } })), false);
  assert.equal(isValidWeatherPayload(payload({ current: { humidity: undefined } })), false);
  assert.equal(isValidWeatherPayload(payload({ location: { tz_id: '' } })), false);
  assert.equal(isValidWeatherPayload(payload({ current: { condition: { text: '' } } })), true);
  assert.equal(isValidWeatherPayload(payload({ current: { condition: { icon: undefined } } })), false);
});
