import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import TaskModal from './TaskModal';

const createTask = vi.fn().mockResolvedValue({ success: true });
const updateTask = vi.fn().mockResolvedValue({ success: true });

vi.mock('../../context/TaskContext', () => ({
    useTasks: () => ({ createTask, updateTask }),
}));

describe('TaskModal', () => {
    beforeEach(() => {
        createTask.mockClear();
        updateTask.mockClear();
    });

    it('pre-fills the due date from defaultDate', () => {
        render(<TaskModal isOpen onClose={() => {}} defaultDate={new Date(2031, 4, 10)} />);
        expect(screen.getByRole('dialog', { name: 'Create New Task' })).toBeInTheDocument();
        expect(screen.getByLabelText(/Due Date/)).toHaveValue('2031-05-10');
    });

    it('shows date-only due dates without timezone shifts when editing', () => {
        const task = { _id: 1, title: 'Edit me', dueDate: '2031-01-01', time: '08:00', priority: 'low', reminderEnabled: false };
        render(<TaskModal isOpen onClose={() => {}} task={task} />);
        expect(screen.getByLabelText(/Due Date/)).toHaveValue('2031-01-01');
        expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
    });

    it('flags a missing title accessibly and does not submit', async () => {
        const user = userEvent.setup();
        render(<TaskModal isOpen onClose={() => {}} />);
        await user.click(screen.getByRole('button', { name: /Create Task/ }));
        const title = screen.getByLabelText(/Task Title/);
        expect(title).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(createTask).not.toHaveBeenCalled();
    });

    it('creates a task and closes', async () => {
        const user = userEvent.setup();
        const onClose = vi.fn();
        render(<TaskModal isOpen onClose={onClose} />);
        await user.type(screen.getByLabelText(/Task Title/), 'Write tests');
        await user.click(screen.getByRole('button', { name: /Create Task/ }));
        expect(createTask).toHaveBeenCalledWith(expect.objectContaining({ title: 'Write tests' }));
        expect(onClose).toHaveBeenCalled();
    });
});
