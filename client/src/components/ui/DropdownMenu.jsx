import * as Menu from '@radix-ui/react-dropdown-menu';
import { cn } from './cn';

/*
 * Accessible dropdown menu (Radix): arrow-key navigation, typeahead, Esc to close,
 * click-outside, focus return, and correct menu/menuitem roles.
 */
export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;
export const DropdownMenuGroup = Menu.Group;

export const DropdownMenuContent = ({ className, align = 'end', sideOffset = 8, children, ...props }) => (
    <Menu.Portal>
        <Menu.Content
            align={align}
            sideOffset={sideOffset}
            className={cn(
                'z-50 min-w-[12rem] overflow-hidden rounded-xl border border-border bg-background-card p-1 shadow-hover',
                'data-[state=open]:animate-scale-in focus:outline-none',
                className
            )}
            {...props}
        >
            {children}
        </Menu.Content>
    </Menu.Portal>
);

export const DropdownMenuItem = ({ className, destructive = false, ...props }) => (
    <Menu.Item
        className={cn(
            'flex w-full cursor-pointer select-none items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none transition-colors',
            'text-text-primary data-[highlighted]:bg-background-muted data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
            // Highlight already shows the active item; skip the global focus ring
            'focus-visible:ring-0 focus-visible:ring-offset-0',
            destructive && 'text-status-error data-[highlighted]:bg-status-error/10',
            className
        )}
        {...props}
    />
);

export const DropdownMenuLabel = ({ className, ...props }) => (
    <Menu.Label className={cn('px-3 py-2 text-sm font-semibold text-text-primary', className)} {...props} />
);

export const DropdownMenuSeparator = ({ className, ...props }) => (
    <Menu.Separator className={cn('my-1 h-px bg-border-light', className)} {...props} />
);
