// Due dates are calendar dates ('YYYY-MM-DD'). `new Date('2026-12-07')` would parse that
// as UTC midnight and show the previous day west of UTC, so parse it as a local date.
export const parseDateOnly = (value) => {
    if (value instanceof Date) return value;
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
        const [y, m, d] = value.slice(0, 10).split('-').map(Number);
        return new Date(y, m - 1, d);
    }
    return new Date(value);
};

// The browser's IANA time zone, e.g. 'Asia/Colombo'
export const detectTimeZone = () => {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
        return 'UTC';
    }
};

// All IANA zones the browser knows (falls back to a short list on old browsers)
export const listTimeZones = () => {
    if (typeof Intl.supportedValuesOf === 'function') return Intl.supportedValuesOf('timeZone');
    return ['UTC', 'Asia/Colombo', 'Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London',
        'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Australia/Sydney'];
};
