import { useState, useMemo, useRef, useId } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    Menu,
    Search,
    Bell,
    Sun,
    Moon,
    User,
    Settings,
    LogOut,
    Timer
} from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useTasks } from '../../context/TaskContext';
import { useFocus } from '../../context/FocusContext';
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from '../ui/DropdownMenu';
import TaskModal from '../tasks/TaskModal';

// Route-to-title mapping for the page heading
const PAGE_TITLES = {
    '/dashboard': 'Dashboard',
    '/today': "Today's Tasks",
    '/upcoming': 'Upcoming Tasks',
    '/completed': 'Completed Tasks',
    '/calendar': 'Calendar',
    '/board': 'Board',
    '/settings': 'Settings',
    '/weekly-tracker': 'Weekly Tracker',
    '/admin': 'Admin Panel',
    '/admin/users': 'User Management',
    '/admin/sessions': 'Active Sessions'
};

const PRIORITY_DOT = {
    high: 'bg-priority-high',
    medium: 'bg-priority-medium',
    low: 'bg-priority-low'
};

const iconButton =
    'p-2 rounded-lg text-text-secondary hover:bg-background-muted hover:text-text-primary transition-colors';

/**
 * Task search box: filters the loaded tasks by title and lets the user open one
 * for editing. Keyboard: Up/Down to move, Enter to open, Esc to close.
 */
const TaskSearch = ({ tasks, onSelect }) => {
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const listId = useId();
    const inputRef = useRef(null);

    const results = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return [];
        return tasks.filter((t) => t.title.toLowerCase().includes(q)).slice(0, 8);
    }, [tasks, query]);

    const choose = (task) => {
        onSelect(task);
        setQuery('');
        setOpen(false);
        inputRef.current?.blur();
    };

    const onKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((i) => Math.min(i + 1, results.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
        } else if (e.key === 'Enter' && results[active]) {
            e.preventDefault();
            choose(results[active]);
        } else if (e.key === 'Escape') {
            setOpen(false);
        }
    };

    const showList = open && query.trim().length > 0;

    return (
        <div className="relative hidden md:block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" aria-hidden="true" />
            <input
                ref={inputRef}
                type="search"
                role="combobox"
                aria-label="Search tasks"
                aria-expanded={showList}
                aria-controls={listId}
                aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
                placeholder="Search tasks..."
                value={query}
                onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onBlur={() => setTimeout(() => setOpen(false), 150)}
                onKeyDown={onKeyDown}
                className="w-48 lg:w-64 pl-10 pr-4 py-2 bg-background-card border border-border rounded-lg text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary-dark focus:border-transparent transition-all"
            />
            {showList && (
                <ul
                    id={listId}
                    role="listbox"
                    aria-label="Matching tasks"
                    className="absolute right-0 mt-2 w-80 max-h-80 overflow-y-auto scrollbar-thin z-50 rounded-xl border border-border bg-background-card p-1 shadow-hover"
                >
                    {results.length === 0 ? (
                        <li className="px-3 py-6 text-center text-sm text-text-muted">No tasks match “{query}”</li>
                    ) : (
                        results.map((task, i) => (
                            <li
                                key={task._id}
                                id={`${listId}-${i}`}
                                role="option"
                                aria-selected={i === active}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => choose(task)}
                                onMouseEnter={() => setActive(i)}
                                className={`flex items-center gap-3 rounded-lg px-3 py-2 cursor-pointer ${
                                    i === active ? 'bg-background-muted' : ''
                                }`}
                            >
                                <span className={`w-2 h-2 rounded-full shrink-0 ${PRIORITY_DOT[task.priority] || PRIORITY_DOT.low}`} aria-hidden="true" />
                                <span className="flex-1 min-w-0">
                                    <span className={`block truncate text-sm ${task.status === 'completed' ? 'line-through text-text-muted' : 'text-text-primary'}`}>
                                        {task.title}
                                    </span>
                                    <span className="block text-xs text-text-muted">
                                        {format(new Date(task.dueDate), 'MMM d')} · {task.time}
                                    </span>
                                </span>
                            </li>
                        ))
                    )}
                </ul>
            )}
        </div>
    );
};

/**
 * Header Component
 *
 * Top bar with page title, task search, theme toggle, notifications and user menu.
 *
 * @param {function} onMenuClick - Callback to open mobile sidebar
 */
const Header = ({ onMenuClick }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const { tasks, todayTasks } = useTasks();
    const [editingTask, setEditingTask] = useState(null);
    const { timer: focusTimer, panelOpen: focusOpen, setPanelOpen: setFocusOpen } = useFocus();

    const pageTitle = PAGE_TITLES[location.pathname] || 'TaskFlow';
    const today = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    const pendingToday = todayTasks.filter((task) => task.status === 'pending').slice(0, 5);

    const userInitial = user?.name?.charAt(0).toUpperCase() || 'U';
    const userFirstName = user?.name?.split(' ')[0] || 'User';
    const themeLabel = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

    return (
        <header className="sticky top-0 z-30 bg-background-main/80 backdrop-blur-md border-b border-border-light">
            <div className="flex items-center justify-between h-16 px-4 md:px-6">
                {/* Menu toggle and page title */}
                <div className="flex items-center gap-4 min-w-0">
                    <button onClick={onMenuClick} className={`lg:hidden ${iconButton}`} aria-label="Open menu">
                        <Menu className="w-5 h-5" />
                    </button>
                    <div className="min-w-0">
                        <h1 className="text-xl font-semibold text-text-primary truncate">{pageTitle}</h1>
                        <p className="text-sm text-text-muted hidden sm:block">{today}</p>
                    </div>
                </div>

                {/* Search, theme, notifications, user menu */}
                <div className="flex items-center gap-1 md:gap-3">
                    <TaskSearch tasks={tasks} onSelect={setEditingTask} />

                    <button
                        onClick={() => setFocusOpen(!focusOpen)}
                        className={`${iconButton} ${focusTimer.status !== 'idle' ? 'text-primary-dark' : ''}`}
                        aria-label="Focus timer"
                        aria-pressed={focusOpen}
                        title="Focus timer"
                    >
                        <Timer className="w-5 h-5" />
                    </button>

                    <button onClick={toggleTheme} className={iconButton} title={themeLabel} aria-label={themeLabel}>
                        {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                    </button>

                    <DropdownMenu>
                        <DropdownMenuTrigger
                            className={`relative ${iconButton}`}
                            aria-label={
                                pendingToday.length > 0
                                    ? `Notifications: ${pendingToday.length} pending today`
                                    : 'Notifications'
                            }
                        >
                            <Bell className="w-5 h-5" />
                            {pendingToday.length > 0 && (
                                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-priority-high rounded-full ring-2 ring-background-main" aria-hidden="true" />
                            )}
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="w-80 p-0">
                            <DropdownMenuLabel className="px-4 py-3 border-b border-border-light">
                                Due today
                            </DropdownMenuLabel>
                            <div className="max-h-80 overflow-y-auto scrollbar-thin p-1">
                                {pendingToday.length > 0 ? (
                                    pendingToday.map((task) => (
                                        <DropdownMenuItem key={task._id} onSelect={() => setEditingTask(task)} className="items-start py-3">
                                            <span className={`w-2 h-2 mt-1.5 rounded-full shrink-0 ${PRIORITY_DOT[task.priority] || PRIORITY_DOT.low}`} aria-hidden="true" />
                                            <span className="flex-1 min-w-0">
                                                <span className="block text-sm font-medium truncate">{task.title}</span>
                                                <span className="block text-xs text-text-muted">Due at {task.time}</span>
                                            </span>
                                        </DropdownMenuItem>
                                    ))
                                ) : (
                                    <div className="px-4 py-8 text-center">
                                        <Bell className="w-8 h-8 text-text-muted mx-auto mb-2" aria-hidden="true" />
                                        <p className="text-sm text-text-muted">Nothing left for today 🎉</p>
                                    </div>
                                )}
                            </div>
                            {pendingToday.length > 0 && (
                                <>
                                    <DropdownMenuSeparator className="my-0" />
                                    <div className="p-1">
                                        <DropdownMenuItem onSelect={() => navigate('/today')} className="justify-center text-primary-dark font-medium">
                                            View all of today's tasks
                                        </DropdownMenuItem>
                                    </div>
                                </>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                        <DropdownMenuTrigger
                            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-background-muted transition-colors"
                            aria-label="Open user menu"
                        >
                            <span className="w-8 h-8 bg-primary-dark rounded-full flex items-center justify-center text-primary-foreground text-sm font-semibold" aria-hidden="true">
                                {userInitial}
                            </span>
                            <span className="hidden md:block text-sm font-medium text-text-primary">{userFirstName}</span>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="w-60">
                            <DropdownMenuLabel className="font-normal">
                                <span className="block font-medium text-text-primary">{user?.name || 'User'}</span>
                                <span className="block text-sm text-text-muted truncate">{user?.email || ''}</span>
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => navigate('/settings')}>
                                <User className="w-4 h-4" aria-hidden="true" /> Profile
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => navigate('/settings')}>
                                <Settings className="w-4 h-4" aria-hidden="true" /> Settings
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem destructive onSelect={logout}>
                                <LogOut className="w-4 h-4" aria-hidden="true" /> Log out
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>

            {editingTask && (
                <TaskModal isOpen task={editingTask} onClose={() => setEditingTask(null)} />
            )}
        </header>
    );
};

export default Header;
