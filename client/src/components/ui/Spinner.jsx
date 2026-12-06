import { cn } from './cn';

/** Accessible loading spinner. */
export const Spinner = ({ size = 'md', label = 'Loading', className }) => (
    <div role="status" className={cn('inline-flex', className)}>
        <div className={cn('spinner', size === 'lg' && 'spinner-lg')} aria-hidden="true" />
        <span className="sr-only">{label}</span>
    </div>
);

/** Centered spinner covering the viewport (route guards, initial load). */
export const FullPageLoader = ({ label = 'Loading' }) => (
    <div className="min-h-screen flex items-center justify-center bg-background-main">
        <Spinner size="lg" label={label} />
    </div>
);

export default Spinner;
