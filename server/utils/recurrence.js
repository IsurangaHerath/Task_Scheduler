// Recurrence rules for repeating tasks.
//
// Stored on a task as JSON:
//   { freq: 'daily' | 'weekly' | 'monthly', interval: 1..365,
//     days?: [0..6]   (weekly only; 0 = Sunday; empty/omitted = same weekday as the task),
//     monthDay?: 1..31 (monthly only; day of month to repeat on),
//     until?: 'YYYY-MM-DD' (last allowed date, inclusive) }
//
// When a recurring task is completed, the next occurrence is created with
// nextOccurrence(currentDueDate, rule).

const { addDays, weekday } = require('./time');

const FREQS = ['daily', 'weekly', 'monthly'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

class RecurrenceError extends Error {}

// Validate and normalise user input. Returns a clean rule, or null for "does not repeat".
// Throws RecurrenceError for invalid input.
const normalizeRecurrence = (input, dueDate) => {
  if (input === null || input === undefined || input === '' || input === false) return null;
  if (typeof input !== 'object' || Array.isArray(input)) throw new RecurrenceError('Invalid recurrence');

  const freq = input.freq;
  if (!FREQS.includes(freq)) throw new RecurrenceError('Recurrence must be daily, weekly or monthly');

  const interval = input.interval === undefined ? 1 : Number(input.interval);
  if (!Number.isInteger(interval) || interval < 1 || interval > 365) {
    throw new RecurrenceError('Repeat interval must be a whole number from 1 to 365');
  }

  const rule = { freq, interval };

  if (freq === 'weekly' && input.days !== undefined) {
    if (!Array.isArray(input.days) || input.days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
      throw new RecurrenceError('Weekly days must be numbers 0 (Sunday) to 6 (Saturday)');
    }
    const days = [...new Set(input.days)].sort((a, b) => a - b);
    if (days.length) rule.days = days;
  }

  if (freq === 'monthly') {
    const fromDue = typeof dueDate === 'string' && DATE_RE.test(dueDate.slice(0, 10)) ? Number(dueDate.slice(8, 10)) : undefined;
    const monthDay = input.monthDay === undefined ? fromDue : Number(input.monthDay);
    if (monthDay !== undefined) {
      if (!Number.isInteger(monthDay) || monthDay < 1 || monthDay > 31) {
        throw new RecurrenceError('Monthly day must be 1 to 31');
      }
      rule.monthDay = monthDay;
    }
  }

  if (input.until !== undefined && input.until !== null && input.until !== '') {
    if (typeof input.until !== 'string' || !DATE_RE.test(input.until)) {
      throw new RecurrenceError('Repeat end date must be YYYY-MM-DD');
    }
    rule.until = input.until;
  }

  return rule;
};

const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate(); // month 1-12

// Sunday that starts the week containing dateStr
const weekStartOf = (dateStr) => addDays(dateStr, -weekday(dateStr));

const diffDays = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

// Next due date strictly after `fromDate` ('YYYY-MM-DD'), or null if the series has ended.
const nextOccurrence = (fromDate, rule) => {
  if (!rule) return null;
  const from = fromDate.slice(0, 10);
  let next = null;

  if (rule.freq === 'daily') {
    next = addDays(from, rule.interval);
  } else if (rule.freq === 'weekly') {
    if (!rule.days || rule.days.length === 0) {
      next = addDays(from, 7 * rule.interval);
    } else {
      const anchorWeek = weekStartOf(from);
      for (let i = 1; i <= 7 * rule.interval + 7; i++) {
        const candidate = addDays(from, i);
        const weekOffset = diffDays(anchorWeek, weekStartOf(candidate)) / 7;
        if (weekOffset % rule.interval === 0 && rule.days.includes(weekday(candidate))) {
          next = candidate;
          break;
        }
      }
    }
  } else if (rule.freq === 'monthly') {
    const [y, m, d] = from.split('-').map(Number);
    const targetDay = rule.monthDay || d;
    const monthIndex = m - 1 + rule.interval;
    const year = y + Math.floor(monthIndex / 12);
    const month = (monthIndex % 12) + 1;
    const day = Math.min(targetDay, daysInMonth(year, month)); // e.g. 31st -> 28th/29th/30th
    next = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  if (next && rule.until && next > rule.until) return null;
  return next;
};

// Short human description, e.g. "Every 2 weeks on Mon, Wed"
const describeRecurrence = (rule) => {
  if (!rule) return '';
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const unit = { daily: 'day', weekly: 'week', monthly: 'month' }[rule.freq];
  let text = rule.interval === 1 ? `Every ${unit}` : `Every ${rule.interval} ${unit}s`;
  if (rule.freq === 'weekly' && rule.days?.length) text += ` on ${rule.days.map((d) => names[d]).join(', ')}`;
  if (rule.freq === 'monthly' && rule.monthDay) text += ` on day ${rule.monthDay}`;
  if (rule.until) text += ` until ${rule.until}`;
  return text;
};

module.exports = { normalizeRecurrence, nextOccurrence, describeRecurrence, RecurrenceError };
