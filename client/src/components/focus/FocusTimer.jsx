import { useId } from 'react';
import { Pause, Play, Square, Timer, X, Coffee } from 'lucide-react';
import { useFocus, formatClock } from '../../context/FocusContext';
import { cn } from '../ui/cn';

const RING = 2 * Math.PI * 52;

/** Floating focus timer (bottom-right). Collapses to a small pill while running. */
const FocusTimer = () => {
    const id = useId();
    const { timer, remainingMs, progress, settings, setSettings, start, pause, resume, stop, panelOpen, setPanelOpen } = useFocus();
    const isBreak = timer.mode === 'break';
    const active = timer.status !== 'idle';

    if (!panelOpen && !active) return null;

    // Collapsed pill while a session runs
    if (!panelOpen) {
        return (
            <button
                type="button"
                onClick={() => setPanelOpen(true)}
                className={cn(
                    'fixed right-4 bottom-24 lg:bottom-6 z-40 flex items-center gap-2 rounded-full px-4 py-2 shadow-hover font-semibold tabular-nums',
                    isBreak ? 'bg-status-info text-primary-foreground' : 'bg-primary-dark text-primary-foreground'
                )}
                aria-label={`${isBreak ? 'Break' : 'Focus'} timer, ${formatClock(remainingMs)} left. Open timer`}
            >
                {isBreak ? <Coffee className="w-4 h-4" aria-hidden="true" /> : <Timer className="w-4 h-4" aria-hidden="true" />}
                {formatClock(remainingMs)}
                {timer.status === 'paused' && <span className="text-xs font-normal">(paused)</span>}
            </button>
        );
    }

    const ringColor = isBreak ? 'rgb(var(--info))' : 'rgb(var(--primary-solid))';

    return (
        <section
            aria-labelledby={`${id}-title`}
            className="fixed right-4 bottom-24 lg:bottom-6 z-40 w-72 rounded-2xl border border-border bg-background-card p-5 shadow-hover"
        >
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <h2 id={`${id}-title`} className="font-semibold text-text-primary flex items-center gap-2">
                        {isBreak ? <Coffee className="w-4 h-4" aria-hidden="true" /> : <Timer className="w-4 h-4" aria-hidden="true" />}
                        {isBreak ? 'Break' : 'Focus'}
                    </h2>
                    <p className="text-sm text-text-muted truncate" title={timer.task?.title}>
                        {timer.task ? timer.task.title : 'No task selected'}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setPanelOpen(false)}
                    className="p-1.5 -m-1 rounded-lg text-text-muted hover:text-text-primary hover:bg-background-muted"
                    aria-label={active ? 'Minimise timer' : 'Close timer'}
                >
                    <X className="w-4 h-4" />
                </button>
            </div>

            {/* Progress ring */}
            <div className="relative mx-auto my-4 w-36 h-36">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
                    <circle cx="60" cy="60" r="52" fill="none" stroke="rgb(var(--border))" strokeWidth="8" />
                    <circle
                        cx="60"
                        cy="60"
                        r="52"
                        fill="none"
                        stroke={ringColor}
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={RING}
                        strokeDashoffset={RING * (1 - Math.min(1, Math.max(0, active ? progress : 0)))}
                        className="transition-[stroke-dashoffset] duration-1000 ease-linear"
                    />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-bold tabular-nums text-text-primary" role="timer" aria-live="off">
                        {formatClock(remainingMs)}
                    </span>
                    <span className="text-xs text-text-muted">
                        {timer.status === 'paused' ? 'Paused' : active ? 'remaining' : `${settings.focusMinutes} min focus`}
                    </span>
                </div>
            </div>

            {/* Announce state changes (not every second) to screen readers */}
            <p className="sr-only" aria-live="polite">
                {timer.status === 'running' ? `${isBreak ? 'Break' : 'Focus'} running` : timer.status === 'paused' ? 'Timer paused' : 'Timer stopped'}
            </p>

            <div className="flex items-center justify-center gap-2">
                {!active && (
                    <button type="button" className="btn-primary flex-1" onClick={() => start(timer.task ? { id: timer.task.id, title: timer.task.title } : null)}>
                        <Play className="w-4 h-4" aria-hidden="true" /> Start focus
                    </button>
                )}
                {timer.status === 'running' && (
                    <button type="button" className="btn-secondary flex-1" onClick={pause}>
                        <Pause className="w-4 h-4" aria-hidden="true" /> Pause
                    </button>
                )}
                {timer.status === 'paused' && (
                    <button type="button" className="btn-primary flex-1" onClick={resume}>
                        <Play className="w-4 h-4" aria-hidden="true" /> Resume
                    </button>
                )}
                {active && (
                    <button type="button" className="btn-ghost" onClick={stop} aria-label={isBreak ? 'Skip break' : 'Stop and save'}>
                        <Square className="w-4 h-4" aria-hidden="true" /> {isBreak ? 'Skip' : 'Stop'}
                    </button>
                )}
            </div>

            {!active && (
                <div className="mt-4 grid grid-cols-2 gap-3">
                    <div>
                        <label htmlFor={`${id}-focus`} className="label text-xs">Focus (min)</label>
                        <input
                            id={`${id}-focus`}
                            type="number"
                            min={1}
                            max={120}
                            value={settings.focusMinutes}
                            onChange={(e) => setSettings({ focusMinutes: e.target.value })}
                            className="input py-1.5"
                        />
                    </div>
                    <div>
                        <label htmlFor={`${id}-break`} className="label text-xs">Break (min)</label>
                        <input
                            id={`${id}-break`}
                            type="number"
                            min={1}
                            max={60}
                            value={settings.breakMinutes}
                            onChange={(e) => setSettings({ breakMinutes: e.target.value })}
                            className="input py-1.5"
                        />
                    </div>
                </div>
            )}
        </section>
    );
};

export default FocusTimer;
