import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import TaskCard from './TaskCard';

const toggleComplete = vi.fn().mockResolvedValue(undefined);
const deleteTask = vi.fn().mockResolvedValue(undefined);
const toggleSubtask = vi.fn().mockResolvedValue({ success: true });
const startFocus = vi.fn();

vi.mock('../../context/TaskContext', () => ({
    useTasks: () => ({ toggleComplete, deleteTask, toggleSubtask }),
}));

vi.mock('../../context/FocusContext', () => ({
    useFocus: () => ({ start: startFocus }),
}));

const baseTask = {
    _id: 42,
    title: 'Write report',
    dueDate: '2030-01-15',
    time: '09:30',
    priority: 'high',
    status: 'pending',
    category: 'work',
};

describe('TaskCard (compact)', () => {
    beforeEach(() => {
        toggleComplete.mockClear();
    });

    it('renders the task title and time', () => {
        render(<TaskCard task={baseTask} compact />);
        expect(screen.getByText('Write report')).toBeInTheDocument();
        expect(screen.getByText('09:30')).toBeInTheDocument();
    });

    it('calls toggleComplete with the task id', async () => {
        render(<TaskCard task={baseTask} compact />);
        await userEvent.click(screen.getByRole('button', { name: /Mark as complete/ }));
        expect(toggleComplete).toHaveBeenCalledWith(42);
    });

    it('shows the incomplete action for completed tasks', () => {
        render(<TaskCard task={{ ...baseTask, status: 'completed' }} compact />);
        expect(screen.getByRole('button', { name: /Mark as incomplete/ })).toBeInTheDocument();
    });
});

describe('TaskCard (full)', () => {
    const task = {
        ...baseTask,
        tags: ['work', 'urgent'],
        recurrence: { freq: 'weekly', interval: 1, days: [1, 3] },
        subtasks: [
            { id: 1, title: 'Outline', done: true },
            { id: 2, title: 'Draft', done: false },
        ],
    };

    it('shows tags, repeat rule and checklist progress', () => {
        render(<TaskCard task={task} />);
        expect(screen.getByText('#work')).toBeInTheDocument();
        expect(screen.getByText('Every week on Mon, Wed')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /1\/2/ })).toHaveAttribute('aria-expanded', 'false');
    });

    it('expands the checklist and ticks an item', async () => {
        render(<TaskCard task={task} />);
        await userEvent.click(screen.getByRole('button', { name: /1\/2/ }));
        await userEvent.click(screen.getByRole('checkbox', { name: 'Draft' }));
        expect(toggleSubtask).toHaveBeenCalledWith(42, 2, true);
    });

    it('shows the due date without a timezone shift', () => {
        render(<TaskCard task={{ ...task, dueDate: '2030-01-01' }} />);
        expect(screen.getByText('Jan 1, 2030')).toBeInTheDocument();
    });
});
