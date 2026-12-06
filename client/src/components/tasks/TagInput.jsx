import { useEffect, useId, useState } from 'react';
import { X, Hash } from 'lucide-react';
import taskService from '../../services/taskService';
import { tagColor } from '../../utils/tags';

const MAX_TAGS = 10;
const clean = (raw) => raw.trim().replace(/^#/, '').toLowerCase().slice(0, 30);

// Cache the user's tags between dialog openings
let cachedTags = null;

/** Chip-style tag editor. Enter or comma adds a tag; Backspace on empty input removes the last. */
const TagInput = ({ value = [], onChange }) => {
    const id = useId();
    const [draft, setDraft] = useState('');
    const [known, setKnown] = useState(cachedTags || []);

    useEffect(() => {
        if (cachedTags) return;
        taskService
            .getTags()
            .then((res) => {
                cachedTags = (res.data?.tags || []).map((t) => t.tag);
                setKnown(cachedTags);
            })
            .catch(() => {});
    }, []);

    const add = (raw) => {
        const tag = clean(raw);
        if (!tag || value.includes(tag) || value.length >= MAX_TAGS) return;
        onChange([...value, tag]);
        if (cachedTags && !cachedTags.includes(tag)) cachedTags = [...cachedTags, tag];
    };

    const onKeyDown = (e) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            add(draft);
            setDraft('');
        } else if (e.key === 'Backspace' && !draft && value.length) {
            onChange(value.slice(0, -1));
        }
    };

    const suggestions = known.filter((t) => !value.includes(t) && (!draft || t.startsWith(clean(draft)))).slice(0, 6);

    return (
        <div>
            <label htmlFor={id} className="label flex items-center gap-2">
                <Hash className="w-4 h-4" aria-hidden="true" />
                Tags
            </label>
            <div className="input flex flex-wrap items-center gap-1.5 py-2 min-h-[2.75rem] focus-within:ring-2 focus-within:ring-primary-dark">
                {value.map((tag) => (
                    <span key={tag} className="badge-neutral gap-1 pr-1">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: tagColor(tag) }} aria-hidden="true" />
                        {tag}
                        <button
                            type="button"
                            onClick={() => onChange(value.filter((t) => t !== tag))}
                            className="rounded-full p-0.5 hover:bg-border"
                            aria-label={`Remove tag ${tag}`}
                        >
                            <X className="w-3 h-3" />
                        </button>
                    </span>
                ))}
                <input
                    id={id}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value.replace(',', ''))}
                    onKeyDown={onKeyDown}
                    onBlur={() => {
                        add(draft);
                        setDraft('');
                    }}
                    placeholder={value.length ? '' : 'e.g. home, work'}
                    disabled={value.length >= MAX_TAGS}
                    className="flex-1 min-w-[6rem] bg-transparent outline-none text-sm text-text-primary placeholder:text-text-muted"
                    aria-describedby={`${id}-help`}
                />
            </div>
            <p id={`${id}-help`} className="sr-only">Press Enter or comma to add a tag</p>
            {suggestions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Suggested tags">
                    {suggestions.map((tag) => (
                        <button
                            key={tag}
                            type="button"
                            onClick={() => add(tag)}
                            className="text-xs px-2 py-0.5 rounded-full border border-border text-text-secondary hover:bg-background-muted"
                        >
                            + {tag}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default TagInput;
