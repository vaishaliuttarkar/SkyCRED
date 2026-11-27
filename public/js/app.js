import { WeatherApiError, createWeatherClient } from './api.js';
import { POPULAR_CITIES } from './cities.js';
import { createJsonViewer } from './json-viewer.js';
import {
  clearError,
  clearFieldError,
  hideEmpty,
  renderClock,
  renderWeather,
  setActiveCity,
  setLoading,
  showEmpty,
  showError,
  showFieldError
} from './render.js';

const CONFIG = window.SKYCRED_CONFIG || {};

const FALLBACK_ICON =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M38 88h50a17 17 0 0 0 2.5-33.8A26 26 0 0 0 39 59a15 15 0 0 0-1 29Z" fill="none" stroke="rgba(255,255,255,.8)" stroke-width="5" stroke-linejoin="round"/></svg>'
  );

const els = {
  searchForm: document.getElementById('search-form'),
  cityInput: document.getElementById('city-input'),
  searchButton: document.getElementById('search-button'),
  searchLabel: document.getElementById('search-button-label'),
  searchError: document.getElementById('search-error'),
  chips: document.getElementById('popular-cities'),
  statusStrip: document.getElementById('status-strip'),
  statusText: document.getElementById('status-text'),
  errorBanner: document.getElementById('error-banner'),
  errorTitle: document.getElementById('error-title'),
  errorMessage: document.getElementById('error-message'),
  retryButton: document.getElementById('retry-button'),
  dashboard: document.getElementById('dashboard'),
  hero: document.getElementById('weather-card'),
  cityName: document.getElementById('city-name'),
  locationMeta: document.getElementById('location-meta'),
  localTime: document.getElementById('local-time'),
  tempC: document.getElementById('temp-c'),
  conditionText: document.getElementById('condition-text'),
  conditionIcon: document.getElementById('condition-icon'),
  feelsLike: document.getElementById('feels-like'),
  lastUpdated: document.getElementById('last-updated'),
  dayNight: document.getElementById('day-night'),
  emptyState: document.getElementById('hero-empty'),
  emptyTitle: document.getElementById('empty-title'),
  emptyText: document.getElementById('empty-text'),
  scoreCard: document.getElementById('score-card'),
  scoreGauge: document.getElementById('score-gauge'),
  scoreValue: document.getElementById('score-value'),
  scoreGrade: document.getElementById('score-grade'),
  scoreRing: document.getElementById('score-ring'),
  personalityTitle: document.getElementById('personality-title'),
  personalityDesc: document.getElementById('personality-desc'),
  humidityValue: document.getElementById('humidity-value'),
  humiditySub: document.getElementById('humidity-sub'),
  windValue: document.getElementById('wind-value'),
  windSub: document.getElementById('wind-sub'),
  uvValue: document.getElementById('uv-value'),
  uvSub: document.getElementById('uv-sub'),
  cloudValue: document.getElementById('cloud-value'),
  visibilityValue: document.getElementById('visibility-value'),
  pressureValue: document.getElementById('pressure-value'),
  windDetail: document.getElementById('wind-detail'),
  tempFValue: document.getElementById('temp-f-value'),
  updatedDetail: document.getElementById('updated-detail'),
  cityClock: document.getElementById('city-clock'),
  srStatus: document.getElementById('sr-status')
};

const state = {
  requestSeq: 0,
  controller: null,
  lastData: null,
  lastRaw: '',
  lastCity: 'Mumbai',
  lastAttemptedCity: 'Mumbai',
  timezone: 'Asia/Kolkata'
};

const client = createWeatherClient({
  apiKey: CONFIG.WEATHER_API_KEY,
  baseUrl: CONFIG.API_BASE_URL || 'https://api.weatherapi.com/v1/current.json'
});

const jsonViewer = createJsonViewer(document.getElementById('json-viewer'));

function buildChips() {
  for (const city of POPULAR_CITIES) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.dataset.city = city;
    chip.textContent = city;
    chip.setAttribute('aria-pressed', 'false');
    chip.addEventListener('click', () => {
      els.cityInput.value = city;
      clearFieldError(els);
      search(city, { source: 'chip' });
    });
    els.chips.appendChild(chip);
  }
}

function bindEvents() {
  els.searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    clearFieldError(els);
    search(els.cityInput.value, { source: 'typed' });
  });

  els.cityInput.addEventListener('input', () => {
    if (!els.searchError.hidden) clearFieldError(els);
  });

  els.retryButton.addEventListener('click', () => {
    const city = state.lastAttemptedCity || state.lastCity || 'Mumbai';
    search(city, { source: 'retry', updateInput: false });
  });

  els.conditionIcon.addEventListener('error', () => {
    if (els.conditionIcon.getAttribute('src') !== FALLBACK_ICON) {
      els.conditionIcon.src = FALLBACK_ICON;
      els.conditionIcon.alt = 'Weather icon unavailable';
    }
  });
}

async function search(rawCity, options = {}) {
  const query = String(rawCity ?? '').trim();
  const updateInput = options.updateInput !== false;

  if (!query) {
    showFieldError(els, 'Enter a city name to check the sky.');
    return;
  }

  if (!CONFIG.WEATHER_API_KEY) {
    showError(els, new WeatherApiError(
      'config',
      'API configuration error',
      'The WeatherAPI key is missing. Add WEATHER_API_KEY to .env and rebuild the app.',
      { retryable: false }
    ));
    showEmpty(els, { message: 'The weather service is not configured yet.' });
    return;
  }

  clearFieldError(els);
  if (updateInput) els.cityInput.value = query;

  state.lastAttemptedCity = query;
  state.requestSeq += 1;
  const sequence = state.requestSeq;

  if (state.controller) state.controller.abort();
  const controller = new AbortController();
  state.controller = controller;

  clearError(els);
  setLoading(els, true, `Checking the sky in ${query}…`);
  setActiveCity(els, query);
  els.srStatus.textContent = `Checking weather for ${query}.`;

  try {
    const { data, raw } = await client.getCurrent(query, { signal: controller.signal });
    if (sequence !== state.requestSeq) return;

    state.lastData = data;
    state.lastRaw = raw;
    state.lastCity = data.location.name;
    state.timezone = data.location.tz_id || 'UTC';

    const interpretation = renderWeather(data, els);
    setActiveCity(els, data.location.name);
    hideEmpty(els);
    jsonViewer.update(data, raw);
    document.title = `${data.location.name} · SKY CRED`;

    els.srStatus.textContent =
      `${data.location.name}: ${data.current.temp_c} degrees Celsius, ${data.current.condition.text}. ` +
      `Sky score ${interpretation.score} out of 100, ${interpretation.gradeLabel}. ` +
      `${interpretation.title}. ${interpretation.description}`;
  } catch (error) {
    if (sequence !== state.requestSeq) return;
    if (error && error.name === 'AbortError') return;

    const normalized =
      error instanceof WeatherApiError
        ? error
        : new WeatherApiError(
            'unexpected',
            'Something went wrong',
            'We could not check the sky just now. Please try again.',
            { retryable: true, cause: error }
          );

    showError(els, normalized, { hasData: Boolean(state.lastData) });

    if (state.lastData) {
      setActiveCity(els, state.lastData.location.name);
    } else {
      setActiveCity(els, null);
      showEmpty(els, normalized);
    }

    els.srStatus.textContent = `${normalized.title}. ${normalized.message}`;
  } finally {
    if (sequence === state.requestSeq) {
      state.controller = null;
      setLoading(els, false);
    }
  }
}

function init() {
  buildChips();
  bindEvents();
  els.scoreCard.classList.add('is-empty');
  els.conditionIcon.src = FALLBACK_ICON;
  els.conditionIcon.alt = 'Weather condition icon';

  setInterval(() => {
    if (state.lastData) renderClock(state.lastData, els);
  }, 30000);

  els.cityInput.value = 'Mumbai';

  if (!CONFIG.WEATHER_API_KEY) {
    const error = new WeatherApiError(
      'config',
      'API configuration error',
      'The WeatherAPI key is missing. Add WEATHER_API_KEY to .env and rebuild the app.',
      { retryable: false }
    );
    setLoading(els, false);
    showError(els, error);
    showEmpty(els, error);
    els.cityClock.textContent = 'Mumbai · --:--';
    return;
  }

  search('Mumbai', { source: 'initial' });
}

init();
