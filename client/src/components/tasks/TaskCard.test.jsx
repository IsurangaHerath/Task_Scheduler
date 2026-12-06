import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import TaskCard from './TaskCard';

const toggleComplete = vi.fn().mockResolvedValue(undefined);
const deleteTask = vi.fn().mockResolvedValue(undefined);

vi.mock('../../context/TaskContext', () => ({
    useTasks: () => ({ toggleComplete, deleteTask }),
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
