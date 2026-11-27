import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PERSONALITY_PRIORITY,
  getConditionCategory,
  interpretWeather,
  skyTheme
} from '../public/js/interpret.js';

function current(overrides = {}) {
  return {
    temp_c: 24,
    feelslike_c: 24,
    wind_kph: 8,
    humidity: 50,
    uv: 2,
    cloud: 20,
    vis_km: 10,
    is_day: 1,
    condition: { text: 'Sunny', code: 1000, icon: '//cdn.weatherapi.com/icon.png' },
    ...overrides
  };
}

test('condition categories use text first and code as a fallback', () => {
  assert.equal(getConditionCategory(1000, 'Sunny'), 'clear');
  assert.equal(getConditionCategory(1183, 'Light rain'), 'rain');
  assert.equal(getConditionCategory(1210, 'Patchy light snow'), 'snow');
  assert.equal(getConditionCategory(1273, 'Patchy light rain with thunder'), 'thunder');
  assert.equal(getConditionCategory(1135, 'Fog'), 'haze');
  assert.equal(getConditionCategory(1006, 'Cloudy'), 'cloudy');
  assert.equal(getConditionCategory(1036, 'Smoky haze'), 'haze');
  assert.equal(getConditionCategory(9999, 'Sunny'), 'clear');
  assert.equal(getConditionCategory(9999, ''), 'clear');
});

test('Freeze Frame wins for very cold conditions', () => {
  const result = interpretWeather(current({ temp_c: 2, feelslike_c: -1, condition: { text: 'Light rain', code: 1183 } }));
  assert.equal(result.id, 'freeze');
  assert.equal(result.title, 'Freeze Frame');
  assert.equal(result.priority, 1);
});

test('Sun Alert wins for very hot conditions', () => {
  const result = interpretWeather(current({ temp_c: 40, feelslike_c: 43 }));
  assert.equal(result.id, 'sun');
  assert.equal(result.title, 'Sun Alert');
});

test('snow and rain use the documented personalities', () => {
  const snow = interpretWeather(current({ temp_c: 10, condition: { text: 'Light snow', code: 1213 } }));
  assert.equal(snow.id, 'snow');
  assert.equal(snow.title, 'Snow Day');

  const rain = interpretWeather(current({ temp_c: 22, condition: { text: 'Light rain', code: 1183 } }));
  assert.equal(rain.id, 'rain');
  assert.equal(rain.title, 'Rain Check');
});

test('Breezy Mode triggers at 30 km/h', () => {
  assert.equal(interpretWeather(current({ wind_kph: 29.9 })).id, 'perfect');
  assert.equal(interpretWeather(current({ wind_kph: 30 })).id, 'breezy');
  assert.equal(interpretWeather(current({ wind_kph: 30 })).title, 'Breezy Mode');
});

test('haze, muggy, warm, cloudy, layer and steady branches are reachable', () => {
  assert.equal(
    interpretWeather(current({ condition: { text: 'Smoky haze', code: 1036 } })).id,
    'haze'
  );
  assert.equal(interpretWeather(current({ temp_c: 27, humidity: 85 })).id, 'muggy');
  assert.equal(interpretWeather(current({ temp_c: 33, cloud: 10 })).id, 'warm');
  assert.equal(
    interpretWeather(current({ temp_c: 24, cloud: 95, condition: { text: 'Cloudy', code: 1006 } })).id,
    'cloudy'
  );
  assert.equal(interpretWeather(current({ temp_c: 12 })).id, 'layer');
  assert.equal(interpretWeather(current({ temp_c: 22, cloud: 95 })).id, 'steady');
});

test('Perfect Day requires comfortable temperature, humidity and cloud cover', () => {
  const perfect = interpretWeather(current());
  assert.equal(perfect.id, 'perfect');
  assert.equal(perfect.title, 'Perfect Day');
  assert.equal(perfect.score, 100);
  assert.equal(perfect.grade, 'A+');

  assert.equal(interpretWeather(current({ humidity: 90, temp_c: 22 })).id, 'steady');
  assert.equal(interpretWeather(current({ cloud: 80, temp_c: 22 })).id, 'steady');
});

test('overlapping conditions follow the declared priority order', () => {
  assert.equal(
    interpretWeather(current({ temp_c: 40, condition: { text: 'Heavy rain', code: 1195 } })).id,
    'sun'
  );
  assert.equal(
    interpretWeather(current({ temp_c: 2, condition: { text: 'Heavy rain', code: 1195 } })).id,
    'freeze'
  );
  assert.equal(
    interpretWeather(current({ temp_c: 22, wind_kph: 45, condition: { text: 'Light rain', code: 1183 } })).id,
    'rain'
  );
  assert.equal(
    interpretWeather(current({ temp_c: 10, wind_kph: 45, condition: { text: 'Light snow', code: 1213 } })).id,
    'snow'
  );
  assert.equal(PERSONALITY_PRIORITY[0], 'freeze');
  assert.equal(PERSONALITY_PRIORITY.at(-1), 'steady');
});

test('scores stay bounded and grades are consistent', () => {
  const samples = [
    current(),
    current({ temp_c: 48, feelslike_c: 55, uv: 12, wind_kph: 60, condition: { text: 'Heavy rain', code: 1195 } }),
    current({ temp_c: -10, feelslike_c: -18, condition: { text: 'Blizzard', code: 1117 } }),
    current({ temp_c: 25, humidity: 100, vis_km: 0.5, uv: 12, wind_kph: 80 })
  ];

  for (const sample of samples) {
    const result = interpretWeather(sample);
    assert.ok(result.score >= 5 && result.score <= 100);
    assert.ok(['A+', 'A', 'B', 'C', 'D', 'E'].includes(result.grade));
    assert.ok(result.description.length > 0);
    assert.ok(result.title.length > 0);
  }
});

test('sky themes follow condition, temperature and day/night', () => {
  assert.equal(skyTheme(current()), 'clear-day');
  assert.equal(skyTheme(current({ is_day: 0 })), 'clear-night');
  assert.equal(skyTheme(current({ condition: { text: 'Light rain', code: 1183 } })), 'rain');
  assert.equal(skyTheme(current({ condition: { text: 'Thundery outbreaks possible', code: 1087 } })), 'storm');
  assert.equal(skyTheme(current({ condition: { text: 'Light snow', code: 1213 } })), 'snow');
  assert.equal(skyTheme(current({ temp_c: 40 })), 'hot');
  assert.equal(skyTheme(current({ temp_c: 1 })), 'cold');
  assert.equal(skyTheme(current({ condition: { text: 'Fog', code: 1135 } })), 'haze');
  assert.equal(skyTheme(current({ condition: { text: 'Cloudy', code: 1006 } })), 'cloudy');
});
