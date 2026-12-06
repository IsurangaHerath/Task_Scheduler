import { useId } from 'react';
import { Repeat } from 'lucide-react';
import { cn } from '../ui/cn';
import { WEEKDAY_LETTER, WEEKDAY_SHORT, describeRecurrence, presetOf, ruleForPreset } from '../../utils/recurrence';

const PRESETS = [
    { value: 'none', label: 'Does not repeat' },
    { value: 'daily', label: 'Every day' },
    { value: 'weekdays', label: 'Every weekday (Mon–Fri)' },
    { value: 'weekly', label: 'Every week' },
    { value: 'monthly', label: 'Every month' },
    { value: 'custom', label: 'Custom…' },
];

/**
 * Repeat rule editor. `value` is a rule object or null; `dueDate` anchors presets.
 */
const RecurrencePicker = ({ value, onChange, dueDate }) => {
    const id = useId();
    const preset = presetOf(value);
    const rule = value || {};
    const showDays = rule.freq === 'weekly' && (preset === 'custom' || preset === 'weekly');

    const update = (patch) => onChange({ ...rule, ...patch });

    const toggleDay = (day) => {
        const days = new Set(rule.days || []);
        if (days.has(day)) {
            if (days.size === 1) return; // keep at least one day
            days.delete(day);
        } else {
            days.add(day);
        }
        update({ days: [...days].sort((a, b) => a - b) });
    };

    return (
        <fieldset className="space-y-3">
            <legend className="label flex items-center gap-2">
                <Repeat className="w-4 h-4" aria-hidden="true" />
                Repeat
            </legend>

            <select
                id={`${id}-preset`}
                aria-label="Repeat"
                value={preset}
                onChange={(e) => onChange(ruleForPreset(e.target.value, dueDate, value))}
                className="input"
            >
                {PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                ))}
            </select>

            {preset === 'custom' && (
                <div className="flex items-center gap-2">
                    <label htmlFor={`${id}-interval`} className="text-sm text-text-secondary">Every</label>
                    <input
                        id={`${id}-interval`}
                        type="number"
                        min={1}
                        max={365}
                        value={rule.interval || 1}
                        onChange={(e) => update({ interval: Math.max(1, Math.min(365, parseInt(e.target.value, 10) || 1)) })}
                        className="input w-20"
                    />
                    <label htmlFor={`${id}-freq`} className="sr-only">Unit</label>
                    <select
                        id={`${id}-freq`}
                        value={rule.freq}
                        onChange={(e) => {
                            const freq = e.target.value;
                            update({ freq, days: freq === 'weekly' ? rule.days || [new Date(`${dueDate}T00:00:00`).getDay()] : undefined });
                        }}
                        className="input w-32"
                    >
                        <option value="daily">days</option>
                        <option value="weekly">weeks</option>
                        <option value="monthly">months</option>
                    </select>
                </div>
            )}

            {showDays && (
                <div role="group" aria-label="Repeat on" className="flex gap-1.5">
                    {WEEKDAY_LETTER.map((letter, day) => {
                        const selected = rule.days?.includes(day);
                        return (
                            <button
                                key={day}
                                type="button"
                                aria-pressed={!!selected}
                                aria-label={WEEKDAY_SHORT[day]}
                                onClick={() => toggleDay(day)}
                                className={cn(
                                    'w-9 h-9 rounded-full text-sm font-medium transition-colors',
                                    selected
                                        ? 'bg-primary-dark text-primary-foreground'
                                        : 'bg-background-muted text-text-secondary hover:text-text-primary'
                                )}
                            >
                                {letter}
                            </button>
                        );
                    })}
                </div>
            )}

            {value && (
                <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor={`${id}-until`} className="text-sm text-text-secondary">Ends</label>
                    <input
                        id={`${id}-until`}
                        type="date"
                        value={rule.until || ''}
                        min={dueDate}
                        onChange={(e) => update({ until: e.target.value || undefined })}
                        className="input w-auto"
                    />
                    <span className="text-xs text-text-muted">{rule.until ? '' : '(never)'}</span>
                </div>
            )}

            {value && <p className="text-xs text-text-muted" aria-live="polite">{describeRecurrence(value)}</p>}
        </fieldset>
    );
};

export default RecurrencePicker;
