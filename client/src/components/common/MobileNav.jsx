import { NavLink } from 'react-router-dom';
import { LayoutDashboard, CheckSquare, Calendar, Menu, Plus } from 'lucide-react';
import { cn } from '../ui/cn';

const ITEMS = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Home' },
    { to: '/today', icon: CheckSquare, label: 'Today' },
    null, // slot for the "new task" button
    { to: '/calendar', icon: Calendar, label: 'Calendar' },
];

const itemClass = ({ isActive }) =>
    cn(
        'flex flex-col items-center justify-center gap-0.5 min-w-[3.5rem] py-1 text-[11px] font-medium rounded-lg transition-colors',
        isActive ? 'text-primary-dark' : 'text-text-muted hover:text-text-primary'
    );

/**
 * Bottom navigation for small screens, with a central "new task" button.
 * Hidden on large screens, where the sidebar is always visible.
 */
const MobileNav = ({ onNewTask, onMenuClick }) => (
    <nav
        aria-label="Primary"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-background-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
        <div className="flex items-center justify-around h-16 px-2">
            {ITEMS.map((item) =>
                item ? (
                    <NavLink key={item.to} to={item.to} className={itemClass}>
                        <item.icon className="w-5 h-5" aria-hidden="true" />
                        {item.label}
                    </NavLink>
                ) : (
                    <button
                        key="new-task"
                        type="button"
                        onClick={onNewTask}
                        aria-label="New task"
                        className="-mt-8 w-14 h-14 rounded-full bg-primary-dark text-primary-foreground shadow-hover flex items-center justify-center ring-4 ring-background-main hover:bg-primary-hover transition-colors"
                    >
                        <Plus className="w-6 h-6" aria-hidden="true" />
                    </button>
                )
            )}
            <button type="button" onClick={onMenuClick} className={itemClass({ isActive: false })} aria-label="Open menu">
                <Menu className="w-5 h-5" aria-hidden="true" />
                More
            </button>
        </div>
    </nav>
);

export default MobileNav;
