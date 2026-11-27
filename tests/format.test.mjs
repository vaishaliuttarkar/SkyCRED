import assert from 'node:assert/strict';
import test from 'node:test';
import {
  escapeHtml,
  formatClock,
  formatFullLocal,
  formatNumber,
  formatTemp,
  formatUpdated,
  humidityLabel,
  normalizeIconUrl,
  uvLabel,
  windLabel
} from '../public/js/format.js';

test('temperature and number formatting preserves API precision without trailing zeros', () => {
  assert.equal(formatTemp(25.4), '25.4');
  assert.equal(formatTemp(25.0), '25');
  assert.equal(formatTemp(-3.25), '-3.3');
  assert.equal(formatNumber(1015, 0), '1,015');
  assert.equal(formatNumber(6.1, 1), '6.1');
  assert.equal(formatNumber(undefined), '—');
});

test('weather icon URLs are normalized to HTTPS and the sharper variant', () => {
  assert.equal(
    normalizeIconUrl('//cdn.weatherapi.com/weather/64x64/day/113.png'),
    'https://cdn.weatherapi.com/weather/128x128/day/113.png'
  );
  assert.equal(
    normalizeIconUrl('https://cdn.weatherapi.com/weather/64x64/night/149.png'),
    'https://cdn.weatherapi.com/weather/128x128/night/149.png'
  );
  assert.equal(
    normalizeIconUrl('http://cdn.weatherapi.com/icon.png'),
    'https://cdn.weatherapi.com/icon.png'
  );
  assert.equal(normalizeIconUrl(''), '');
});

test('clock and full date use the requested city timezone', () => {
  const instant = new Date('2026-11-27T12:34:00Z');
  assert.equal(formatClock(instant, 'UTC'), '12:34');
  assert.equal(formatClock(instant, 'Asia/Kolkata'), '18:04');
  assert.equal(formatClock(instant, 'Europe/London'), '12:34');
  assert.equal(formatClock(instant, 'Not/AZone'), '--:--');
  assert.match(formatFullLocal(instant, 'Asia/Kolkata'), /Friday, Nov 27/);
});

test('updated timestamps produce a relative label and local short date', () => {
  const twoMinutesAgo = Math.floor(Date.now() / 1000) - 120;
  const updated = formatUpdated(twoMinutesAgo, 'Asia/Kolkata');
  assert.match(updated.relative, /^2 min ago$/);
  assert.ok(updated.short.length > 0);
  assert.equal(formatUpdated(0, 'UTC').relative, '—');
});

test('metric labels cover their thresholds', () => {
  assert.equal(humidityLabel(20), 'Dry air');
  assert.equal(humidityLabel(45), 'Comfortable');
  assert.equal(humidityLabel(70), 'Humid');
  assert.equal(humidityLabel(90), 'Very humid');

  assert.equal(windLabel(0), 'Calm');
  assert.equal(windLabel(5), 'Light breeze');
  assert.equal(windLabel(15), 'Gentle breeze');
  assert.equal(windLabel(25), 'Moderate breeze');
  assert.equal(windLabel(35), 'Fresh breeze');
  assert.equal(windLabel(45), 'Strong breeze');
  assert.equal(windLabel(60), 'Strong wind');

  assert.equal(uvLabel(0), 'Low');
  assert.equal(uvLabel(4), 'Moderate');
  assert.equal(uvLabel(6), 'High');
  assert.equal(uvLabel(9), 'Very high');
  assert.equal(uvLabel(12), 'Extreme');
});

test('HTML escaping neutralizes markup', () => {
  assert.equal(
    escapeHtml('<img src=x onerror="alert(1)"> & "quoted"'),
    '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &quot;quoted&quot;'
  );
});
