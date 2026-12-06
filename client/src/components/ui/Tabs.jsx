import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from './cn';

/* Accessible tabs (Radix): tablist/tab/tabpanel roles and arrow-key navigation. */
export const Tabs = TabsPrimitive.Root;

export const TabsList = ({ className, ...props }) => (
    <TabsPrimitive.List className={cn('flex flex-wrap gap-2', className)} {...props} />
);

export const TabsTrigger = ({ className, ...props }) => (
    <TabsPrimitive.Trigger
        className={cn(
            'inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
            'text-text-secondary hover:bg-background-muted hover:text-text-primary',
            'data-[state=active]:bg-primary-dark data-[state=active]:text-primary-foreground',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:ring-offset-2 focus-visible:ring-offset-background-main',
            className
        )}
        {...props}
    />
);

export const TabsContent = ({ className, ...props }) => (
    <TabsPrimitive.Content className={cn('focus:outline-none', className)} {...props} />
);
