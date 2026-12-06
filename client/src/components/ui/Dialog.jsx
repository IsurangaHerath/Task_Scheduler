import { useRef } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from './cn';

/*
 * Accessible modal dialog (Radix): focus trap, Esc to close, focus returns to the
 * trigger, background scroll lock, and aria-labelledby/-describedby wiring.
 *
 * <Dialog open={open} onOpenChange={setOpen}>
 *   <DialogContent title="Edit task" description="...">...</DialogContent>
 * </Dialog>
 */
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export const DialogContent = ({ title, description, hideDescription = false, className, children, onOpenAutoFocus, onCloseAutoFocus, ...props }) => {
    // Radix only returns focus to a <DialogTrigger>. Our dialogs are usually opened from
    // ordinary buttons, so remember whatever had focus when the dialog opened and restore it.
    // Captured when the dialog opens (this component stays mounted while closed).
    const returnFocusTo = useRef(null);

    const handleOpenAutoFocus = (event) => {
        returnFocusTo.current = document.activeElement;
        onOpenAutoFocus?.(event);
    };

    const handleCloseAutoFocus = (event) => {
        onCloseAutoFocus?.(event);
        if (event.defaultPrevented) return;
        const target = returnFocusTo.current;
        if (target && target !== document.body && document.contains(target)) {
            event.preventDefault();
            target.focus();
        }
    };

    return (
    <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm data-[state=open]:animate-fade-in" />
        <DialogPrimitive.Content
            className={cn(
                'fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg max-h-[90vh] -translate-x-1/2 -translate-y-1/2',
                'flex flex-col bg-background-card border border-border rounded-2xl shadow-hover',
                'focus:outline-none data-[state=open]:animate-scale-in',
                className
            )}
            {...(description ? {} : { 'aria-describedby': undefined })}
            onOpenAutoFocus={handleOpenAutoFocus}
            onCloseAutoFocus={handleCloseAutoFocus}
            {...props}
        >
            <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-border-light">
                <div>
                    <DialogPrimitive.Title className="text-xl font-semibold text-text-primary">{title}</DialogPrimitive.Title>
                    {description && (
                        <DialogPrimitive.Description
                            className={cn('mt-1 text-sm text-text-muted', hideDescription && 'sr-only')}
                        >
                            {description}
                        </DialogPrimitive.Description>
                    )}
                </div>
                <DialogPrimitive.Close
                    className="p-2 -m-2 rounded-lg text-text-muted hover:text-text-primary hover:bg-background-muted transition-colors"
                    aria-label="Close"
                >
                    <X className="w-5 h-5" />
                </DialogPrimitive.Close>
            </div>
            <div className="overflow-y-auto scrollbar-thin px-6 py-5">{children}</div>
        </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
    );
};
