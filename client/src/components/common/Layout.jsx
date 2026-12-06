import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import MobileNav from './MobileNav';
import TaskModal from '../tasks/TaskModal';
import FocusTimer from '../focus/FocusTimer';

const Layout = () => {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [newTaskOpen, setNewTaskOpen] = useState(false);

    return (
        <div className="min-h-screen bg-background-main">
            {/* Keyboard users can jump straight past the navigation */}
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] btn-primary"
            >
                Skip to content
            </a>

            {/* Mobile sidebar backdrop */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                    aria-hidden="true"
                />
            )}

            <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

            <div className="lg:pl-64">
                <Header onMenuClick={() => setSidebarOpen(true)} />

                {/* Extra bottom padding on mobile so content clears the bottom nav */}
                <main id="main-content" tabIndex={-1} className="p-4 pb-28 md:p-6 md:pb-28 lg:p-8 focus:outline-none">
                    <Outlet />
                </main>
            </div>

            <MobileNav onNewTask={() => setNewTaskOpen(true)} onMenuClick={() => setSidebarOpen(true)} />

            {newTaskOpen && <TaskModal isOpen onClose={() => setNewTaskOpen(false)} />}

            <FocusTimer />
        </div>
    );
};

export default Layout;
