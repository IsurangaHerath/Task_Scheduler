import { cn } from './cn';

const VARIANTS = {
    low: 'badge-low',
    medium: 'badge-medium',
    high: 'badge-high',
    pending: 'badge-pending',
    completed: 'badge-completed',
    success: 'badge-completed',
    warning: 'badge-medium',
    danger: 'badge-high',
    info: 'badge-pending',
    neutral: 'badge-neutral',
};

/** Small status/label pill. <Badge variant="high">high</Badge> */
const Badge = ({ variant = 'neutral', className, children, ...props }) => (
    <span className={cn(VARIANTS[variant] || VARIANTS.neutral, className)} {...props}>
        {children}
    </span>
);

export default Badge;
