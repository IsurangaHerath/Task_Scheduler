import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { Dialog, DialogContent } from './Dialog';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from './DropdownMenu';
import Switch from './Switch';
import EmptyState from './EmptyState';
import Button from './Button';

const DialogHarness = () => {
    const [open, setOpen] = useState(false);
    return (
        <>
            <button onClick={() => setOpen(true)}>Open dialog</button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent title="Edit task" description="Change the details">
                    <input aria-label="Title" />
                </DialogContent>
            </Dialog>
        </>
    );
};

describe('Dialog', () => {
    it('is labelled by its title, traps focus inside and closes with Escape', async () => {
        const user = userEvent.setup();
        render(<DialogHarness />);
        const opener = screen.getByRole('button', { name: 'Open dialog' });
        await user.click(opener);

        const dialog = screen.getByRole('dialog', { name: 'Edit task' });
        expect(dialog).toHaveAccessibleDescription('Change the details');
        expect(dialog).toContainElement(document.activeElement);

        await user.keyboard('{Escape}');
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        await waitFor(() => expect(opener).toHaveFocus());
    });

    it('closes with the close button', async () => {
        const user = userEvent.setup();
        render(<DialogHarness />);
        await user.click(screen.getByRole('button', { name: 'Open dialog' }));
        await user.click(screen.getByRole('button', { name: 'Close' }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});

describe('DropdownMenu', () => {
    it('opens from the keyboard and runs the selected item', async () => {
        const user = userEvent.setup();
        const onEdit = vi.fn();
        render(
            <DropdownMenu>
                <DropdownMenuTrigger>Options</DropdownMenuTrigger>
                <DropdownMenuContent>
                    <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
                    <DropdownMenuItem>Delete</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        );

        screen.getByRole('button', { name: 'Options' }).focus();
        await user.keyboard('{Enter}');
        expect(screen.getByRole('menu')).toBeInTheDocument();
        expect(screen.getAllByRole('menuitem')).toHaveLength(2);

        await user.click(screen.getByRole('menuitem', { name: 'Edit' }));
        expect(onEdit).toHaveBeenCalled();
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });
});

describe('Switch', () => {
    it('exposes switch semantics and toggles', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<Switch aria-label="Dark mode" checked={false} onCheckedChange={onChange} />);
        const sw = screen.getByRole('switch', { name: 'Dark mode' });
        expect(sw).toHaveAttribute('aria-checked', 'false');
        await user.click(sw);
        expect(onChange).toHaveBeenCalledWith(true);
    });
});

describe('EmptyState and Button', () => {
    it('renders title, description and action', () => {
        render(<EmptyState title="Nothing here" description="Add something" action={<Button>Add</Button>} />);
        expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeInTheDocument();
        expect(screen.getByText('Add something')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
    });

    it('disables the button while loading', () => {
        render(<Button loading>Save</Button>);
        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-busy', 'true');
    });
});
