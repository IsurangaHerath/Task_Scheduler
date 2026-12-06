import { cn } from './cn';

/** Placeholder block shown while content loads. */
export const Skeleton = ({ className }) => (
    <div className={cn('animate-pulse rounded-lg bg-background-muted', className)} aria-hidden="true" />
);

/** Skeleton shaped like a list of task cards. */
export const TaskListSkeleton = ({ count = 3 }) => (
    <div className="space-y-3" role="status" aria-label="Loading tasks">
        {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="card flex items-start gap-4">
                <Skeleton className="w-5 h-5 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-2/5" />
                    <Skeleton className="h-3 w-3/5" />
                    <div className="flex gap-2 pt-1">
                        <Skeleton className="h-5 w-16 rounded-full" />
                        <Skeleton className="h-5 w-14 rounded-full" />
                    </div>
                </div>
            </div>
        ))}
        <span className="sr-only">Loading tasks</span>
    </div>
);

export default Skeleton;
