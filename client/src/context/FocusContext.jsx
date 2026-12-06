import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import focusService from '../services/focusService';
import { useAuth } from './AuthContext';

/*
 * Pomodoro-style focus timer shared across the app.
 * The timer is stored as an end timestamp, so it stays accurate across page changes,
 * background tabs and reloads (state is persisted in localStorage).
 */

const FocusContext = createContext(null);

const STORAGE_KEY = 'focusTimer';
const SETTINGS_KEY = 'focusSettings';
const DEFAULT_SETTINGS = { focusMinutes: 25, breakMinutes: 5 };
const IDLE = { status: 'idle', mode: 'focus', task: null, durationMinutes: 25, endsAt: null, remainingMs: null, startedAt: null };

const load = (key, fallback) => {
    try {
        const raw = localStorage.getItem(key);
        return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
    } catch {
        return fallback;
    }
};

export const useFocus = () => {
    const ctx = useContext(FocusContext);
    if (!ctx) throw new Error('useFocus must be used within a FocusProvider');
    return ctx;
};

export const formatClock = (ms) => {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const FocusProvider = ({ children }) => {
    const { isAuthenticated } = useAuth();
    const [settings, setSettingsState] = useState(() => load(SETTINGS_KEY, DEFAULT_SETTINGS));
    const [timer, setTimer] = useState(() => load(STORAGE_KEY, IDLE));
    const [now, setNow] = useState(() => Date.now());
    const [panelOpen, setPanelOpen] = useState(false);
    const [stats, setStats] = useState(null);
    const finishing = useRef(false);

    // Persist timer + settings
    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(timer));
    }, [timer]);
    useEffect(() => {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    }, [settings]);

    // Tick once a second while running
    useEffect(() => {
        if (timer.status !== 'running') return undefined;
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, [timer.status]);

    const remainingMs =
        timer.status === 'running' ? Math.max(0, timer.endsAt - now)
            : timer.status === 'paused' ? timer.remainingMs
                : timer.durationMinutes * 60000;

    const fetchStats = useCallback(async () => {
        if (!isAuthenticated) return;
        try {
            const res = await focusService.getStats();
            setStats(res.data.stats);
        } catch {
            // Stats are optional UI
        }
    }, [isAuthenticated]);

    useEffect(() => {
        if (isAuthenticated) fetchStats();
        else {
            setStats(null);
            setTimer(IDLE);
        }
    }, [isAuthenticated, fetchStats]);

    // Save the focused minutes of the current session (if at least 1 minute)
    const recordFocus = useCallback(
        async (t, elapsedMs) => {
            const minutes = Math.min(240, Math.round(elapsedMs / 60000));
            if (t.mode !== 'focus' || minutes < 1 || !t.startedAt) return;
            try {
                await focusService.recordSession({ taskId: t.task?.id ?? null, startedAt: t.startedAt, durationMinutes: minutes });
                fetchStats();
            } catch {
                toast.error('Could not save the focus session');
            }
        },
        [fetchStats]
    );

    const start = useCallback(
        (task = null, mode = 'focus') => {
            const minutes = mode === 'focus' ? settings.focusMinutes : settings.breakMinutes;
            setTimer({
                status: 'running',
                mode,
                task: task ? { id: task._id ?? task.id, title: task.title } : null,
                durationMinutes: minutes,
                endsAt: Date.now() + minutes * 60000,
                remainingMs: null,
                startedAt: new Date().toISOString(),
            });
            setNow(Date.now());
            setPanelOpen(true);
        },
        [settings]
    );

    const pause = () =>
        setTimer((t) => (t.status === 'running' ? { ...t, status: 'paused', remainingMs: Math.max(0, t.endsAt - Date.now()), endsAt: null } : t));

    const resume = () => {
        setTimer((t) => (t.status === 'paused' ? { ...t, status: 'running', endsAt: Date.now() + t.remainingMs, remainingMs: null } : t));
        setNow(Date.now());
    };

    // Stop early: a focus session of at least a minute still counts
    const stop = () => {
        const elapsed = timer.durationMinutes * 60000 - remainingMs;
        recordFocus(timer, elapsed);
        setTimer({ ...IDLE, durationMinutes: settings.focusMinutes, task: timer.task });
    };

    // Session finished
    useEffect(() => {
        if (timer.status !== 'running' || remainingMs > 0 || finishing.current) return;
        finishing.current = true;
        const finished = timer;
        (async () => {
            if (finished.mode === 'focus') {
                await recordFocus(finished, finished.durationMinutes * 60000);
                toast.success(`Focus session done${finished.task ? `: ${finished.task.title}` : ''}. Time for a ${settings.breakMinutes}-minute break ☕`, { duration: 6000 });
                const minutes = settings.breakMinutes;
                setTimer({ ...finished, mode: 'break', status: 'running', durationMinutes: minutes, endsAt: Date.now() + minutes * 60000, startedAt: new Date().toISOString() });
            } else {
                toast('Break over. Ready for another round?', { icon: '⏰', duration: 6000 });
                setTimer({ ...IDLE, durationMinutes: settings.focusMinutes, task: finished.task });
            }
            setNow(Date.now());
            finishing.current = false;
        })();
    }, [timer, remainingMs, recordFocus, settings]);

    // Show the countdown in the tab title while running
    useEffect(() => {
        const base = 'TaskFlow';
        if (timer.status === 'idle') {
            document.title = base;
            return;
        }
        document.title = `${formatClock(remainingMs)} · ${timer.mode === 'focus' ? 'Focus' : 'Break'} — ${base}`;
    }, [remainingMs, timer.status, timer.mode]);

    const setSettings = (patch) => {
        setSettingsState((s) => {
            const next = { ...s, ...patch };
            next.focusMinutes = Math.min(120, Math.max(1, Number(next.focusMinutes) || 25));
            next.breakMinutes = Math.min(60, Math.max(1, Number(next.breakMinutes) || 5));
            return next;
        });
        setTimer((t) => (t.status === 'idle' ? { ...t, durationMinutes: patch.focusMinutes ?? t.durationMinutes } : t));
    };

    const value = useMemo(
        () => ({
            timer,
            remainingMs,
            progress: 1 - remainingMs / (timer.durationMinutes * 60000),
            settings,
            setSettings,
            start,
            pause,
            resume,
            stop,
            panelOpen,
            setPanelOpen,
            stats,
            fetchStats,
        }),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- pause/resume/stop/setSettings only use setters + current state
        [timer, remainingMs, settings, start, panelOpen, stats, fetchStats]
    );

    return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>;
};
