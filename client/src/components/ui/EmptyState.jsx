import { cn } from './cn';

/**
 * Friendly empty state with an optional call to action.
 * <EmptyState icon={CheckCircle2} title="No tasks today" description="..." action={<Button>Add task</Button>} />
 */
const EmptyState = ({ icon: Icon, title, description, action, className }) => (
    <div className={cn('flex flex-col items-center justify-center text-center py-10 px-4', className)}>
        {Icon && (
            <div className="w-16 h-16 mb-4 rounded-2xl bg-primary-light/40 flex items-center justify-center">
                <Icon className="w-8 h-8 text-primary-dark" aria-hidden="true" />
            </div>
        )}
        <h3 className="text-base font-semibold text-text-primary">{title}</h3>
        {description && <p className="mt-1 max-w-sm text-sm text-text-muted">{description}</p>}
        {action && <div className="mt-5">{action}</div>}
    </div>
);

export default EmptyState;
