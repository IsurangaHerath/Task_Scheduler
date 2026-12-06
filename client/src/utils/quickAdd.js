import * as chrono from 'chrono-node';
import { format } from 'date-fns';

/*
 * Natural-language quick add, e.g.
 *   "Pay bills tomorrow 5pm #home !high"
 *   "Standup every weekday 9:30 #work"
 *   "Water plants every mon and thu"
 *
 * Returns { title, dueDate ('YYYY-MM-DD' | null), time ('HH:MM' | null),
 *           priority ('low'|'medium'|'high'|null), tags: string[], recurrence (rule | null) }
 */

const PRIORITY = [
    { re: /(^|\s)(!high|!h|!1|!!!)(?=\s|$)/i, value: 'high' },
    { re: /(^|\s)(!medium|!med|!m|!2|!!)(?=\s|$)/i, value: 'medium' },
    { re: /(^|\s)(!low|!l|!3|!)(?=\s|$)/i, value: 'low' },
];

const DAY_NAMES = {
    sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3,
    thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6,
};
const DAY_PATTERN = Object.keys(DAY_NAMES).sort((a, b) => b.length - a.length).join('|');

const WEEKDAYS = { freq: 'weekly', interval: 1, days: [1, 2, 3, 4, 5] };

// Most specific patterns first. Bare "daily" / "weekly" / "monthly" only count when
// they aren't the first word, so a title like "Weekly review" is left alone.
const RECURRENCE_PATTERNS = [
    {
        re: new RegExp(String.raw`\bevery\s+((?:${DAY_PATTERN})(?:\s*(?:,|and|&)\s*(?:${DAY_PATTERN}))*)\b`, 'i'),
        rule: (m) => ({
            freq: 'weekly',
            interval: 1,
            days: [...new Set(m[1].toLowerCase().split(/\s*(?:,|and|&)\s*/).map((d) => DAY_NAMES[d]))].sort((a, b) => a - b),
        }),
    },
    {
        re: /\bevery\s+(\d{1,3})\s+(day|week|month)s?\b/i,
        rule: (m) => ({ freq: { day: 'daily', week: 'weekly', month: 'monthly' }[m[2].toLowerCase()], interval: Number(m[1]) }),
    },
    { re: /\bevery\s+week\s*days?\b|\bevery\s+weekday\b/i, rule: () => ({ ...WEEKDAYS }) },
    { re: /(?<=\S\s+)\bweekdays\b/i, rule: () => ({ ...WEEKDAYS }) },
    { re: /\bevery\s*day\b/i, rule: () => ({ freq: 'daily', interval: 1 }) },
    { re: /\bevery\s+week\b/i, rule: () => ({ freq: 'weekly', interval: 1 }) },
    { re: /\bevery\s+month\b/i, rule: () => ({ freq: 'monthly', interval: 1 }) },
    { re: /(?<=\S\s+)\bdaily\b/i, rule: () => ({ freq: 'daily', interval: 1 }) },
    { re: /(?<=\S\s+)\bweekly\b/i, rule: () => ({ freq: 'weekly', interval: 1 }) },
    { re: /(?<=\S\s+)\bmonthly\b/i, rule: () => ({ freq: 'monthly', interval: 1 }) },
];

// "every ..." phrases -> recurrence rule. Returns { rule, match } or null.
const parseRecurrence = (text) => {
    for (const { re, rule } of RECURRENCE_PATTERNS) {
        const m = text.match(re);
        if (m) return { rule: rule(m), match: m[0] };
    }
    return null;
};

const removeOnce = (text, fragment) => {
    const i = text.toLowerCase().indexOf(fragment.toLowerCase());
    return i === -1 ? text : text.slice(0, i) + ' ' + text.slice(i + fragment.length);
};

export const parseQuickAdd = (input, now = new Date()) => {
    let text = ` ${input} `;
    const result = { title: '', dueDate: null, time: null, priority: null, tags: [], recurrence: null };

    // Priority
    for (const { re, value } of PRIORITY) {
        if (re.test(text)) {
            result.priority = value;
            text = text.replace(re, ' ');
            break;
        }
    }

    // Tags
    text = text.replace(/(^|\s)#([\p{L}\p{N}_-]{1,30})/gu, (_, lead, tag) => {
        const t = tag.toLowerCase();
        if (!result.tags.includes(t) && result.tags.length < 10) result.tags.push(t);
        return lead;
    });

    // Recurrence ("every monday" must be handled before chrono reads "monday" as a date)
    const recurrence = parseRecurrence(text);
    if (recurrence) {
        result.recurrence = recurrence.rule;
        text = removeOnce(text, recurrence.match);
    }

    // Date and time
    const [parsed] = chrono.parse(text, now, { forwardDate: true });
    if (parsed) {
        const date = parsed.start.date();
        const hasDay = parsed.start.isCertain('day') || parsed.start.isCertain('weekday');
        const hasTime = parsed.start.isCertain('hour');
        if (hasDay || hasTime) {
            // A bare time that has already passed today means tomorrow (chrono's forwardDate)
            result.dueDate = format(date, 'yyyy-MM-dd');
            if (hasTime) result.time = format(date, 'HH:mm');
            text = removeOnce(text, parsed.text);
        }
    }

    // Weekly rule on specific days: start on the next matching day (keeping any parsed time)
    if (result.recurrence?.days?.length && (!result.dueDate || !parsed?.start.isCertain('day'))) {
        for (let i = 0; i < 7; i++) {
            const d = new Date(now);
            d.setDate(now.getDate() + i);
            if (result.recurrence.days.includes(d.getDay())) {
                result.dueDate = format(d, 'yyyy-MM-dd');
                break;
            }
        }
    }

    result.title = text.replace(/\s+/g, ' ').trim();
    return result;
};
