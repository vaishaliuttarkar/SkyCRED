export const POPULAR_CITIES = Object.freeze([
  'Mumbai',
  'Delhi',
  'Bengaluru',
  'Hyderabad',
  'Chennai',
  'Kolkata',
  'Pune',
  'Ahmedabad',
  'New York',
  'London'
]);

const CITY_ALIASES = Object.freeze({
  Mumbai: ['mumbai', 'bombay'],
  Delhi: ['delhi', 'new delhi', 'nct of delhi'],
  Bengaluru: ['bengaluru', 'bangalore'],
  Hyderabad: ['hyderabad'],
  Chennai: ['chennai', 'madras'],
  Kolkata: ['kolkata', 'calcutta'],
  Pune: ['pune', 'poona'],
  Ahmedabad: ['ahmedabad', 'amdavad'],
  'New York': ['new york', 'new york city', 'nyc'],
  London: ['london']
});

export function normalizeCity(value) {
  return String(value || '')
    .split(',')[0]
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findPopularCity(value) {
  const normalized = normalizeCity(value);
  if (!normalized) return null;

  for (const city of POPULAR_CITIES) {
    if ((CITY_ALIASES[city] || []).includes(normalized)) return city;
  }

  return null;
}
