import { forwardRef } from 'react';
import { cn } from './cn';

const VARIANTS = {
    primary: 'btn-primary',
    secondary: 'btn-secondary',
    outline: 'btn-outline',
    ghost: 'btn-ghost',
    danger: 'btn-danger',
};

const SIZES = {
    sm: 'btn-sm',
    md: '',
    lg: 'btn-lg',
    icon: 'p-2',
};

/**
 * Button using the design-system classes from index.css.
 * <Button variant="primary|secondary|outline|ghost|danger" size="sm|md|lg|icon" loading />
 */
const Button = forwardRef(function Button(
    { variant = 'primary', size = 'md', loading = false, disabled, className, children, type = 'button', ...props },
    ref
) {
    return (
        <button
            ref={ref}
            type={type}
            disabled={disabled || loading}
            aria-busy={loading || undefined}
            className={cn(VARIANTS[variant], SIZES[size], className)}
            {...props}
        >
            {loading && (
                <span
                    className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"
                    aria-hidden="true"
                />
            )}
            {children}
        </button>
    );
});

export default Button;
