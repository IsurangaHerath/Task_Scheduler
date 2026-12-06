// Client-side helpers for repeat rules. Rule shape matches the server
// (server/utils/recurrence.js): { freq, interval, days?, monthDay?, until? }

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const describeRecurrence = (rule) => {
    if (!rule) return '';
    const isWeekdays = rule.freq === 'weekly' && rule.interval === 1 && rule.days?.join() === '1,2,3,4,5';
    if (isWeekdays) return rule.until ? `Every weekday until ${rule.until}` : 'Every weekday';
    const unit = { daily: 'day', weekly: 'week', monthly: 'month' }[rule.freq];
    let text = rule.interval > 1 ? `Every ${rule.interval} ${unit}s` : `Every ${unit}`;
    if (rule.freq === 'weekly' && rule.days?.length) text += ` on ${rule.days.map((d) => WEEKDAY_SHORT[d]).join(', ')}`;
    if (rule.freq === 'monthly' && rule.monthDay) text += ` on day ${rule.monthDay}`;
    if (rule.until) text += ` until ${rule.until}`;
    return text;
};

// Simple presets offered in the repeat picker
export const presetOf = (rule) => {
    if (!rule) return 'none';
    const interval = rule.interval || 1;
    if (interval === 1 && rule.freq === 'daily') return 'daily';
    if (interval === 1 && rule.freq === 'weekly' && rule.days?.join() === '1,2,3,4,5') return 'weekdays';
    if (interval === 1 && rule.freq === 'weekly' && (rule.days?.length ?? 0) <= 1) return 'weekly';
    if (interval === 1 && rule.freq === 'monthly') return 'monthly';
    return 'custom';
};

// Rule for a preset, anchored on the task's due date ('YYYY-MM-DD')
export const ruleForPreset = (preset, dueDate, previous = null) => {
    const weekdayOfDue = dueDate ? new Date(`${dueDate}T00:00:00`).getDay() : 1;
    const until = previous?.until ? { until: previous.until } : {};
    switch (preset) {
        case 'daily':
            return { freq: 'daily', interval: 1, ...until };
        case 'weekdays':
            return { freq: 'weekly', interval: 1, days: [1, 2, 3, 4, 5], ...until };
        case 'weekly':
            return { freq: 'weekly', interval: 1, days: [weekdayOfDue], ...until };
        case 'monthly':
            return { freq: 'monthly', interval: 1, ...until };
        case 'custom':
            return previous && presetOf(previous) === 'custom'
                ? previous
                : { freq: 'weekly', interval: 2, days: [weekdayOfDue], ...until };
        default:
            return null;
    }
};
