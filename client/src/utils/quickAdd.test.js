import { describe, it, expect } from 'vitest';
import { parseQuickAdd } from './quickAdd';

// Sunday 6 Dec 2026, 10:00 local time
const NOW = new Date(2026, 11, 6, 10, 0, 0);

describe('parseQuickAdd', () => {
    it('parses date, time, tag and priority', () => {
        expect(parseQuickAdd('Pay bills tomorrow 5pm #home !high', NOW)).toEqual({
            title: 'Pay bills',
            dueDate: '2026-12-07',
            time: '17:00',
            priority: 'high',
            tags: ['home'],
            recurrence: null,
        });
    });

    it('leaves plain text alone', () => {
        expect(parseQuickAdd('Call mom', NOW)).toMatchObject({ title: 'Call mom', dueDate: null, time: null, priority: null, tags: [] });
    });

    it('reads weekdays and relative dates', () => {
        expect(parseQuickAdd('Dentist next friday at 9:15', NOW)).toMatchObject({ title: 'Dentist', dueDate: '2026-12-11', time: '09:15' });
        expect(parseQuickAdd('Report in 3 days', NOW)).toMatchObject({ title: 'Report', dueDate: '2026-12-09' });
    });

    it('parses repeat phrases', () => {
        expect(parseQuickAdd('Standup every weekday 9:30 #work', NOW)).toMatchObject({
            title: 'Standup',
            time: '09:30',
            tags: ['work'],
            recurrence: { freq: 'weekly', interval: 1, days: [1, 2, 3, 4, 5] },
        });
        expect(parseQuickAdd('Gym every 2 days', NOW).recurrence).toEqual({ freq: 'daily', interval: 2 });
        expect(parseQuickAdd('Rent monthly', NOW)).toMatchObject({ title: 'Rent', recurrence: { freq: 'monthly', interval: 1 } });
    });

    it('starts a specific-days rule on the next matching day', () => {
        const r = parseQuickAdd('Water plants every mon and thu', NOW);
        expect(r).toMatchObject({ title: 'Water plants', dueDate: '2026-12-07', recurrence: { freq: 'weekly', interval: 1, days: [1, 4] } });
    });

    it('does not treat a leading "Weekly"/"Daily" word as a repeat', () => {
        expect(parseQuickAdd('Weekly review every mon and thu 4pm #work !high', NOW)).toMatchObject({
            title: 'Weekly review',
            dueDate: '2026-12-07',
            time: '16:00',
            priority: 'high',
            tags: ['work'],
            recurrence: { freq: 'weekly', interval: 1, days: [1, 4] },
        });
        expect(parseQuickAdd('Daily standup notes', NOW)).toMatchObject({ title: 'Daily standup notes', recurrence: null });
        expect(parseQuickAdd('Team sync weekly', NOW).recurrence).toEqual({ freq: 'weekly', interval: 1 });
    });

    it('supports short priority marks and multiple tags', () => {
        expect(parseQuickAdd('Fix bug !1 #work #urgent #work', NOW)).toMatchObject({ title: 'Fix bug', priority: 'high', tags: ['work', 'urgent'] });
        expect(parseQuickAdd('Read !low', NOW).priority).toBe('low');
    });

    it('keeps exclamation inside words and hashes inside text', () => {
        expect(parseQuickAdd('Wow! great C# talk', NOW)).toMatchObject({ title: 'Wow! great C# talk', priority: null, tags: [] });
    });
});
