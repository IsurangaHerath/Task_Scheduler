// Time-zone helpers built on Intl (no extra dependencies).
// Dates are handled as 'YYYY-MM-DD' strings; instants as JS Dates (UTC).

const DEFAULT_TZ = 'UTC';

const isValidTimeZone = (tz) => {
  if (typeof tz !== 'string' || !tz) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const safeTimeZone = (tz) => (isValidTimeZone(tz) ? tz : DEFAULT_TZ);

// Wall-clock parts of an instant in a time zone
const partsInZone = (date, tz) => {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTimeZone(tz),
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const p = Object.fromEntries(fmt.formatToParts(date).map(({ type, value }) => [type, value]));
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    hour: Number(p.hour),
    minute: Number(p.minute),
    second: Number(p.second),
  };
};

const pad = (n) => String(n).padStart(2, '0');

// Calendar date ('YYYY-MM-DD') of an instant in a time zone
const dateInZone = (tz, now = new Date()) => {
  const p = partsInZone(now, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
};

// Add whole days to a 'YYYY-MM-DD' date
const addDays = (dateStr, days) => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// Day of week (0 = Sunday) of a 'YYYY-MM-DD' date
const weekday = (dateStr) => new Date(`${dateStr}T00:00:00Z`).getUTCDay();

// Offset (ms) between the zone's wall clock and UTC at a given instant
const zoneOffsetMs = (instant, tz) => {
  const p = partsInZone(instant, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
};

// The UTC instant of a local date + time ('HH:MM') in a time zone (DST-aware)
const zonedDateTimeToUtc = (dateStr, timeStr, tz) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = (timeStr || '00:00').split(':').map(Number);
  const wallAsUtc = Date.UTC(y, m - 1, d, hh || 0, mm || 0);
  // Two passes handle offsets that change around DST transitions
  let guess = wallAsUtc - zoneOffsetMs(new Date(wallAsUtc), tz);
  guess = wallAsUtc - zoneOffsetMs(new Date(guess), tz);
  return new Date(guess);
};

module.exports = {
  DEFAULT_TZ,
  isValidTimeZone,
  safeTimeZone,
  dateInZone,
  addDays,
  weekday,
  zonedDateTimeToUtc,
};
