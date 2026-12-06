import { useId, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Zap, Calendar, Clock, Flag, Repeat, SlidersHorizontal } from 'lucide-react';
import { useTasks } from '../../context/TaskContext';
import { parseQuickAdd } from '../../utils/quickAdd';
import { describeRecurrence } from '../../utils/recurrence';
import { parseDateOnly } from '../../utils/dates';
import { tagColor } from '../../utils/tags';
import TaskModal from './TaskModal';

const PRIORITY_BADGE = { high: 'badge-high', medium: 'badge-medium', low: 'badge-low' };

/**
 * One-line task entry that understands dates, times, #tags, !priority and "every ..." repeats.
 * Enter creates the task; "More options" opens the full form pre-filled.
 */
const QuickAdd = ({ defaultDate = null, className = '' }) => {
    const id = useId();
    const { createTask } = useTasks();
    const [text, setText] = useState('');
    const [saving, setSaving] = useState(false);
    const [modalDefaults, setModalDefaults] = useState(null);

    const parsed = useMemo(() => (text.trim() ? parseQuickAdd(text) : null), [text]);
    const fallbackDate = format(defaultDate || new Date(), 'yyyy-MM-dd');

    const submit = async (e) => {
        e.preventDefault();
        if (!parsed?.title || saving) return;
        setSaving(true);
        const result = await createTask({
            title: parsed.title,
            dueDate: parsed.dueDate || fallbackDate,
            ...(parsed.time ? { time: parsed.time } : {}),
            ...(parsed.priority ? { priority: parsed.priority } : {}),
            tags: parsed.tags,
            recurrence: parsed.recurrence,
        });
        setSaving(false);
        if (result?.success) setText('');
    };

    const openFullForm = () => {
        setModalDefaults({
            title: parsed?.title || text.trim(),
            date: parseDateOnly(parsed?.dueDate || fallbackDate),
            time: parsed?.time,
            priority: parsed?.priority,
            tags: parsed?.tags || [],
            recurrence: parsed?.recurrence || null,
        });
    };

    return (
        <div className={className}>
            <form onSubmit={submit} className="card p-3">
                <div className="flex items-center gap-2">
                    <Zap className="w-5 h-5 text-primary-dark shrink-0 ml-1" aria-hidden="true" />
                    <label htmlFor={id} className="sr-only">Quick add a task</label>
                    <input
                        id={id}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder='Quick add: "Pay bills tomorrow 5pm #home !high"'
                        className="flex-1 min-w-0 bg-transparent py-2 text-text-primary placeholder:text-text-muted outline-none"
                        aria-describedby={`${id}-preview`}
                        autoComplete="off"
                    />
                    <button
                        type="button"
                        onClick={openFullForm}
                        className="p-2 rounded-lg text-text-muted hover:text-text-primary hover:bg-background-muted"
                        aria-label="More options"
                        title="More options"
                    >
                        <SlidersHorizontal className="w-4 h-4" />
                    </button>
                    <button type="submit" className="btn-primary btn-sm" disabled={!parsed?.title || saving}>
                        {saving ? 'Adding…' : 'Add'}
                    </button>
                </div>

                {/* Live preview of what was understood */}
                <div id={`${id}-preview`} aria-live="polite" className="flex flex-wrap items-center gap-2 px-1">
                    {parsed?.title && (
                        <>
                            <span className="sr-only">Will create:</span>
                            <span className="flex items-center gap-1 text-xs text-text-secondary mt-2">
                                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                                {format(parseDateOnly(parsed.dueDate || fallbackDate), 'EEE, MMM d')}
                            </span>
                            {parsed.time && (
                                <span className="flex items-center gap-1 text-xs text-text-secondary mt-2">
                                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                    {parsed.time}
                                </span>
                            )}
                            {parsed.priority && (
                                <span className={`${PRIORITY_BADGE[parsed.priority]} mt-2 gap-1`}>
                                    <Flag className="w-3 h-3" aria-hidden="true" />
                                    {parsed.priority}
                                </span>
                            )}
                            {parsed.tags.map((tag) => (
                                <span key={tag} className="badge-neutral gap-1.5 mt-2">
                                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: tagColor(tag) }} aria-hidden="true" />
                                    #{tag}
                                </span>
                            ))}
                            {parsed.recurrence && (
                                <span className="flex items-center gap-1 text-xs text-text-secondary mt-2">
                                    <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                                    {describeRecurrence(parsed.recurrence)}
                                </span>
                            )}
                        </>
                    )}
                </div>
            </form>

            {modalDefaults && (
                <TaskModal
                    isOpen
                    defaultDate={modalDefaults.date}
                    defaults={modalDefaults}
                    onClose={() => {
                        setModalDefaults(null);
                        setText('');
                    }}
                />
            )}
        </div>
    );
};

export default QuickAdd;
