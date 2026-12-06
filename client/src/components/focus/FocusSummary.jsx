import { Timer, Play } from 'lucide-react';
import { useFocus } from '../../context/FocusContext';

const formatMinutes = (m = 0) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

/** Dashboard card: focus time today / this week, with a start button. */
const FocusSummary = () => {
    const { stats, start, timer, setPanelOpen } = useFocus();
    const running = timer.status !== 'idle';

    return (
        <div className="card">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                    <Timer className="w-5 h-5 text-primary-dark" aria-hidden="true" />
                    Focus
                </h3>
                <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => (running ? setPanelOpen(true) : start())}
                >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    {running ? 'Open timer' : 'Start'}
                </button>
            </div>
            <dl className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg bg-background-muted p-3">
                    <dt className="text-xs text-text-muted">Today</dt>
                    <dd className="text-xl font-bold text-text-primary tabular-nums">{formatMinutes(stats?.todayMinutes)}</dd>
                </div>
                <div className="rounded-lg bg-background-muted p-3">
                    <dt className="text-xs text-text-muted">Sessions</dt>
                    <dd className="text-xl font-bold text-text-primary tabular-nums">{stats?.todaySessions ?? 0}</dd>
                </div>
                <div className="rounded-lg bg-background-muted p-3">
                    <dt className="text-xs text-text-muted">7 days</dt>
                    <dd className="text-xl font-bold text-text-primary tabular-nums">{formatMinutes(stats?.weekMinutes)}</dd>
                </div>
            </dl>
            {stats?.topTasks?.length > 0 && (
                <p className="mt-3 text-sm text-text-muted truncate">
                    Most focus this week: <span className="text-text-secondary">{stats.topTasks[0].title}</span>
                </p>
            )}
        </div>
    );
};

export default FocusSummary;
