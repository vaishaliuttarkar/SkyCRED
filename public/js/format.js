export function formatNumber(value, maximumFractionDigits = 1) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';

  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits,
    minimumFractionDigits: 0
  }).format(number);
}

export function formatTemp(value) {
  return formatNumber(value, 1);
}

export function normalizeIconUrl(value) {
  const url = String(value || '').trim();
  if (!url) return '';
  const absolute = url.startsWith('//')
    ? `https:${url}`
    : url.startsWith('http://')
      ? `https://${url.slice(7)}`
      : url;
  // WeatherAPI serves 64x64 and 128x128 variants; request the sharper one.
  return absolute.replace('/64x64/', '/128x128/');
}

function safeDate(epochSeconds) {
  const number = Number(epochSeconds);
  if (!Number.isFinite(number) || number <= 0) return null;
  const date = new Date(number * 1000);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateFormatter(options, timeZone) {
  try {
    return new Intl.DateTimeFormat('en-US', { ...options, timeZone });
  } catch {
    return null;
  }
}

export function formatClock(date, timeZone) {
  const formatter = dateFormatter(
    { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
    timeZone
  );
  if (!formatter) return '--:--';
  return formatter.format(date);
}

export function formatFullLocal(date, timeZone) {
  const formatter = dateFormatter(
    {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    },
    timeZone
  );
  if (!formatter) return '—';
  return formatter.format(date);
}

export function formatRelativeTime(epochSeconds) {
  const date = safeDate(epochSeconds);
  if (!date) return '—';

  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (seconds < 45) return 'just now';
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} min ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} hr ago`;
  return `${Math.round(seconds / 86400)} days ago`;
}

export function formatUpdated(epochSeconds, timeZone) {
  const date = safeDate(epochSeconds);
  if (!date) return { relative: '—', short: '—' };

  const formatter = dateFormatter(
    {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    },
    timeZone
  );

  return {
    relative: formatRelativeTime(epochSeconds),
    short: formatter ? formatter.format(date) : '—'
  };
}

export function humidityLabel(value) {
  const humidity = Number(value);
  if (!Number.isFinite(humidity)) return '—';
  if (humidity < 30) return 'Dry air';
  if (humidity <= 60) return 'Comfortable';
  if (humidity <= 80) return 'Humid';
  return 'Very humid';
}

export function windLabel(value) {
  const wind = Number(value);
  if (!Number.isFinite(wind)) return '—';
  if (wind < 1) return 'Calm';
  if (wind < 12) return 'Light breeze';
  if (wind < 20) return 'Gentle breeze';
  if (wind < 30) return 'Moderate breeze';
  if (wind < 40) return 'Fresh breeze';
  if (wind < 50) return 'Strong breeze';
  return 'Strong wind';
}

export function uvLabel(value) {
  const uv = Number(value);
  if (!Number.isFinite(uv)) return '—';
  if (uv <= 2) return 'Low';
  if (uv <= 5) return 'Moderate';
  if (uv <= 7) return 'High';
  if (uv <= 10) return 'Very high';
  return 'Extreme';
}

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
