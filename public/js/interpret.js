/**
 * Weather interpretation engine.
 *
 * The sky score and personality are application-generated interpretations,
 * not a real credit score. The order in PERSONALITY_PRIORITY is the documented
 * priority order used when several conditions overlap.
 */

export const PERSONALITY_PRIORITY = Object.freeze([
  'freeze',
  'sun',
  'snow',
  'rain',
  'breezy',
  'haze',
  'muggy',
  'perfect',
  'warm',
  'cloudy',
  'layer',
  'steady'
]);

const PERSONALITIES = Object.freeze({
  freeze: {
    title: 'Freeze Frame',
    description: 'Bone-chilling cold. Bundle up tight.',
    tone: 'cold'
  },
  sun: {
    title: 'Sun Alert',
    description: 'Stay hydrated and avoid excessive sun exposure.',
    tone: 'hot'
  },
  snow: {
    title: 'Snow Day',
    description: 'Snow is falling. Wear warm, waterproof layers and watch your step.',
    tone: 'snow'
  },
  rain: {
    title: 'Rain Check',
    description: 'Carry an umbrella before stepping out.',
    tone: 'rain'
  },
  breezy: {
    title: 'Breezy Mode',
    description: 'Expect strong winds. Dress accordingly.',
    tone: 'wind'
  },
  haze: {
    title: 'Hazy Haze',
    description: 'Low visibility and hazy air. Take it slow and limit time outdoors.',
    tone: 'haze'
  },
  muggy: {
    title: 'Muggy Mode',
    description: 'Sticky, heavy air. Light clothes and plenty of water.',
    tone: 'muggy'
  },
  perfect: {
    title: 'Perfect Day',
    description: 'Great weather to step outside.',
    tone: 'perfect'
  },
  warm: {
    title: 'Warm Front',
    description: 'Warm out there. Keep water handy and seek shade.',
    tone: 'warm'
  },
  cloudy: {
    title: 'Cloudy Calm',
    description: 'Soft, overcast skies. A light layer will do.',
    tone: 'cloudy'
  },
  layer: {
    title: 'Layer Up',
    description: 'Crisp air. A jacket is a good call.',
    tone: 'layer'
  },
  steady: {
    title: 'Steady Skies',
    description: 'Nothing extreme. A good day to head out.',
    tone: 'steady'
  }
});

const THUNDER_CODES = new Set([1087, 1273, 1276, 1279, 1282]);
const SNOW_CODES = new Set([
  1015, 1018, 1066, 1069, 1072, 1114, 1117, 1204, 1207, 1210, 1213, 1216, 1219,
  1222, 1225, 1237, 1249, 1252, 1255, 1258, 1261, 1264
]);
const RAIN_CODES = new Set([
  1012, 1033, 1039, 1063, 1150, 1153, 1168, 1171, 1180, 1183, 1186, 1189, 1192,
  1195, 1198, 1201, 1240, 1243, 1246
]);
const HAZE_CODES = new Set([1030, 1036, 1135, 1147]);
const CLOUDY_CODES = new Set([1003, 1006, 1009]);
const CLEAR_CODES = new Set([1000]);

function numberOr(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export function getConditionCategory(code, text = '') {
  const description = String(text || '').toLowerCase();
  const conditionCode = Number(code);

  if (/thunder|storm/.test(description)) return 'thunder';
  if (/snow|sleet|blizzard|ice pellet|ice pellets/.test(description)) return 'snow';
  if (/rain|drizzle|shower/.test(description)) return 'rain';
  if (/fog|mist|haze|smoke/.test(description)) return 'haze';
  if (/cloud|overcast/.test(description)) return 'cloudy';
  if (/clear|sunny/.test(description)) return 'clear';

  if (THUNDER_CODES.has(conditionCode)) return 'thunder';
  if (SNOW_CODES.has(conditionCode)) return 'snow';
  if (RAIN_CODES.has(conditionCode)) return 'rain';
  if (HAZE_CODES.has(conditionCode)) return 'haze';
  if (CLOUDY_CODES.has(conditionCode)) return 'cloudy';
  if (CLEAR_CODES.has(conditionCode)) return 'clear';

  return 'clear';
}

function gradeFor(score) {
  if (score >= 90) return { grade: 'A+', gradeLabel: 'Excellent', color: '#34d399' };
  if (score >= 80) return { grade: 'A', gradeLabel: 'Great', color: '#4ade80' };
  if (score >= 70) return { grade: 'B', gradeLabel: 'Good', color: '#a3e635' };
  if (score >= 60) return { grade: 'C', gradeLabel: 'Fair', color: '#fbbf24' };
  if (score >= 50) return { grade: 'D', gradeLabel: 'Poor', color: '#fb923c' };
  return { grade: 'E', gradeLabel: 'Rough', color: '#fb7185' };
}

function computeScore({ temp, feels, wind, humidity, uv, cloud, visibility, category, text }) {
  let score = 100;

  // Temperature comfort: 21–27 °C is neutral, extremes lose points quickly.
  score -= Math.min(42, Math.max(0, Math.abs(temp - 24) - 3) * 2.2);

  // A feels-like temperature far from the measured temperature is uncomfortable.
  score -= Math.min(10, Math.max(0, Math.abs(feels - temp) - 3) * 1.5);

  const categoryPenalties = {
    clear: 0,
    cloudy: 2,
    haze: 12,
    rain: 26,
    thunder: 38,
    snow: 32
  };

  let precipitationPenalty = categoryPenalties[category] ?? 0;
  if (/heavy|torrential|blizzard/.test(text)) precipitationPenalty += 8;
  if (/light|patchy|drizzle/.test(text)) {
    precipitationPenalty = Math.max(0, precipitationPenalty - 8);
  }
  score -= precipitationPenalty;

  if (cloud > 65) score -= Math.min(8, (cloud - 65) * 0.22);
  if (wind > 20) score -= Math.min(24, (wind - 20) * 0.9);

  if (humidity > 70) score -= Math.min(10, (humidity - 70) * 0.33);
  else if (humidity < 25) score -= Math.min(6, (25 - humidity) * 0.3);

  if (uv > 7) score -= Math.min(12, (uv - 7) * 2.2);
  if (visibility < 6) score -= Math.min(12, (6 - visibility) * 2.2);

  return Math.max(5, Math.min(100, Math.round(score)));
}

export function interpretWeather(current = {}) {
  const temp = numberOr(current.temp_c, 20);
  const feels = numberOr(current.feelslike_c, temp);
  const wind = numberOr(current.wind_kph, 0);
  const humidity = numberOr(current.humidity, 50);
  const uv = numberOr(current.uv, 0);
  const cloud = numberOr(current.cloud, 0);
  const visibility = numberOr(current.vis_km, 10);
  const condition = current.condition || {};
  const text = String(condition.text || '').toLowerCase();
  const category = getConditionCategory(condition.code, condition.text);

  let id;

  if (temp <= 5 || feels <= 3) {
    id = 'freeze';
  } else if (temp >= 38 || feels >= 40) {
    id = 'sun';
  } else if (category === 'snow') {
    id = 'snow';
  } else if (category === 'rain' || category === 'thunder') {
    id = 'rain';
  } else if (wind >= 30) {
    id = 'breezy';
  } else if (category === 'haze') {
    id = 'haze';
  } else if (temp >= 24 && humidity >= 80) {
    id = 'muggy';
  } else if (temp >= 18 && temp <= 30 && humidity <= 80 && cloud <= 60) {
    id = 'perfect';
  } else if (temp >= 30) {
    id = 'warm';
  } else if (category === 'cloudy') {
    id = 'cloudy';
  } else if (temp < 18) {
    id = 'layer';
  } else {
    id = 'steady';
  }

  const score = computeScore({
    temp,
    feels,
    wind,
    humidity,
    uv,
    cloud,
    visibility,
    category,
    text
  });
  const grade = gradeFor(score);
  const personality = PERSONALITIES[id];

  return {
    id,
    ...personality,
    score,
    ...grade,
    category,
    priority: PERSONALITY_PRIORITY.indexOf(id) + 1
  };
}

export function skyTheme(current = {}) {
  const condition = current.condition || {};
  const category = getConditionCategory(condition.code, condition.text);
  const temp = numberOr(current.temp_c, 20);

  if (category === 'thunder') return 'storm';
  if (category === 'snow') return 'snow';
  if (category === 'rain') return 'rain';
  if (temp >= 38) return 'hot';
  if (temp <= 5) return 'cold';
  if (category === 'haze') return 'haze';
  if (category === 'cloudy') return 'cloudy';

  return Number(current.is_day) === 0 ? 'clear-night' : 'clear-day';
}
