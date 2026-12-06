import { useId, useState } from 'react';
import { ListChecks, Plus, X } from 'lucide-react';

const MAX_SUBTASKS = 50;

/** Editable checklist. `value` is [{ id?, title, done }]. */
const SubtaskEditor = ({ value = [], onChange }) => {
    const id = useId();
    const [draft, setDraft] = useState('');

    const add = () => {
        const title = draft.trim();
        if (!title || value.length >= MAX_SUBTASKS) return;
        onChange([...value, { title, done: false }]);
        setDraft('');
    };

    const update = (index, patch) => onChange(value.map((s, i) => (i === index ? { ...s, ...patch } : s)));
    const remove = (index) => onChange(value.filter((_, i) => i !== index));
    const doneCount = value.filter((s) => s.done).length;

    return (
        <div>
            <div className="flex items-center justify-between">
                <label htmlFor={`${id}-new`} className="label flex items-center gap-2">
                    <ListChecks className="w-4 h-4" aria-hidden="true" />
                    Checklist
                </label>
                {value.length > 0 && (
                    <span className="text-xs text-text-muted">{doneCount}/{value.length} done</span>
                )}
            </div>

            {value.length > 0 && (
                <ul className="mb-2 space-y-1.5">
                    {value.map((s, index) => (
                        <li key={s.id ?? `new-${index}`} className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={s.done}
                                onChange={(e) => update(index, { done: e.target.checked })}
                                className="checkbox-custom shrink-0"
                                aria-label={`Done: ${s.title}`}
                            />
                            <input
                                value={s.title}
                                onChange={(e) => update(index, { title: e.target.value })}
                                className={`input py-1.5 text-sm ${s.done ? 'line-through text-text-muted' : ''}`}
                                aria-label={`Checklist item ${index + 1}`}
                                maxLength={200}
                            />
                            <button
                                type="button"
                                onClick={() => remove(index)}
                                className="p-1.5 rounded-lg text-text-muted hover:text-status-error hover:bg-status-error/10"
                                aria-label={`Remove ${s.title || 'item'}`}
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <div className="flex gap-2">
                <input
                    id={`${id}-new`}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            add();
                        }
                    }}
                    placeholder="Add a step"
                    className="input py-1.5 text-sm"
                    maxLength={200}
                    disabled={value.length >= MAX_SUBTASKS}
                />
                <button type="button" onClick={add} className="btn-secondary btn-sm shrink-0" disabled={!draft.trim()}>
                    <Plus className="w-4 h-4" aria-hidden="true" /> Add
                </button>
            </div>
        </div>
    );
};

export default SubtaskEditor;
