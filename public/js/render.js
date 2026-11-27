import { findPopularCity } from './cities.js';
import {
  formatClock,
  formatFullLocal,
  formatNumber,
  formatTemp,
  formatUpdated,
  humidityLabel,
  normalizeIconUrl,
  uvLabel,
  windLabel
} from './format.js';
import { interpretWeather, skyTheme } from './interpret.js';

export function renderWeather(data, els) {
  const { location, current } = data;
  const timezone = location.tz_id || 'UTC';
  const interpretation = interpretWeather(current);
  const updated = formatUpdated(current.last_updated_epoch, timezone);

  els.hero.dataset.sky = skyTheme(current);
  els.cityName.textContent = location.name;

  const region =
    location.region && location.region.toLowerCase() !== location.name.toLowerCase()
      ? location.region
      : '';
  els.locationMeta.textContent =
    [region, location.country].filter(Boolean).join(', ') || 'Current conditions';

  els.tempC.textContent = formatTemp(current.temp_c);
  els.conditionText.textContent = current.condition.text;
  els.conditionIcon.src = normalizeIconUrl(current.condition.icon);
  els.conditionIcon.alt = `${current.condition.text} weather icon`;
  els.feelsLike.textContent = `${formatTemp(current.feelslike_c)}°`;

  els.lastUpdated.textContent = `Updated ${updated.relative}`;
  els.lastUpdated.title = `Last updated ${updated.short} local time`;
  els.dayNight.textContent = Number(current.is_day) === 1 ? 'Daytime' : 'Night';
  els.dayNight.dataset.mode = Number(current.is_day) === 1 ? 'day' : 'night';

  els.humidityValue.textContent = formatNumber(current.humidity, 0);
  els.humiditySub.textContent = humidityLabel(current.humidity);
  els.windValue.textContent = formatNumber(current.wind_kph, 1);
  els.windSub.textContent = `${current.wind_dir || '—'} · ${windLabel(current.wind_kph)}`;
  els.uvValue.textContent = formatNumber(current.uv, 1);
  els.uvSub.textContent = uvLabel(current.uv);

  els.cloudValue.textContent = `${formatNumber(current.cloud, 0)}%`;
  els.visibilityValue.textContent = `${formatNumber(current.vis_km, 1)} km`;
  els.pressureValue.textContent = `${formatNumber(current.pressure_mb, 0)} mb`;
  els.windDetail.textContent = `${formatNumber(current.wind_kph, 1)} km/h${
    current.wind_dir ? ` ${current.wind_dir}` : ''
  }`;
  els.tempFValue.textContent = `${formatTemp(current.temp_f)}°F`;
  els.updatedDetail.textContent = `${updated.short} · ${updated.relative}`;

  els.scoreValue.textContent = String(interpretation.score);
  els.scoreGrade.textContent = interpretation.grade;
  els.scoreGrade.title = `${interpretation.gradeLabel} sky`;
  els.scoreCard.style.setProperty('--score-color', interpretation.color);
  els.scoreRing.style.strokeDasharray = '100';
  els.scoreRing.style.strokeDashoffset = String(100 - interpretation.score);
  els.scoreGauge.setAttribute(
    'aria-label',
    `Sky score ${interpretation.score} out of 100. Grade ${interpretation.grade}, ${interpretation.gradeLabel}.`
  );
  els.personalityTitle.textContent = interpretation.title;
  els.personalityDesc.textContent = interpretation.description;
  els.scoreCard.dataset.tone = interpretation.tone;
  els.scoreCard.classList.remove('is-empty');

  els.emptyState.hidden = true;
  renderClock(data, els);

  return interpretation;
}

export function renderClock(data, els) {
  const timezone = data.location.tz_id || 'UTC';
  const now = new Date();
  const clock = formatClock(now, timezone);
  const fallbackClock = String(data.location.localtime || '').split(' ')[1] || '--:--';
  const fullLocal = formatFullLocal(now, timezone);
  const updated = formatUpdated(data.current.last_updated_epoch, timezone);

  els.cityClock.textContent = `${data.location.name} · ${
    clock === '--:--' ? fallbackClock : clock
  }`;
  els.localTime.textContent = fullLocal === '—' ? data.location.localtime || '—' : fullLocal;
  els.lastUpdated.textContent = `Updated ${updated.relative}`;
  els.updatedDetail.textContent = `${updated.short} · ${updated.relative}`;
}

export function setLoading(els, loading, message = 'Checking the sky…') {
  els.dashboard.classList.toggle('is-loading', loading);
  els.dashboard.setAttribute('aria-busy', String(loading));
  els.statusStrip.hidden = !loading;
  if (loading) els.statusText.textContent = message;

  els.searchButton.classList.toggle('is-busy', loading);
  els.searchButton.setAttribute('aria-busy', String(loading));
  els.searchLabel.textContent = loading ? 'Checking…' : 'Search';
}

export function showError(els, error, options = {}) {
  const hasData = Boolean(options.hasData);
  els.errorBanner.hidden = false;
  els.errorTitle.textContent = error.title || 'Something went wrong';
  els.errorMessage.textContent = hasData
    ? `${error.message} Your last successful result is still shown below.`
    : error.message;
  els.retryButton.hidden = !error.retryable;
  els.errorBanner.dataset.kind = error.kind || 'generic';
}

export function clearError(els) {
  els.errorBanner.hidden = true;
}

export function showFieldError(els, message) {
  els.searchError.hidden = false;
  els.searchError.textContent = message;
  els.cityInput.setAttribute('aria-invalid', 'true');
  els.cityInput.focus();
}

export function clearFieldError(els) {
  els.searchError.hidden = true;
  els.searchError.textContent = '';
  els.cityInput.removeAttribute('aria-invalid');
}

export function showEmpty(els, error = null) {
  els.scoreCard.classList.add('is-empty');
  els.emptyState.hidden = false;
  els.emptyTitle.textContent = error ? 'Sky data unavailable' : 'No sky data yet';
  els.emptyText.textContent = error
    ? 'We could not load current conditions. Check the message above and try again.'
    : 'Search for a city to see its live sky score.';
}

export function hideEmpty(els) {
  els.emptyState.hidden = true;
}

export function setActiveCity(els, value) {
  const activeCity = findPopularCity(value);

  els.chips.querySelectorAll('.chip').forEach((chip) => {
    const isActive = Boolean(activeCity) && chip.dataset.city === activeCity;
    chip.classList.toggle('is-active', isActive);
    chip.setAttribute('aria-pressed', String(isActive));
  });
}
