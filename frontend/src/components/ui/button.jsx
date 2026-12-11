import React from 'react';
import { cn } from '../../lib/utils';

const buttonVariants = {
  default:
    'bg-accent text-white border border-accent hover:bg-accent-hover shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:opacity-50 disabled:pointer-events-none',
  destructive:
    'bg-rose-600 text-white border border-rose-600 hover:bg-rose-500 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:opacity-50 disabled:pointer-events-none',
  outline:
    'border border-edge bg-surface text-ink hover:bg-surface-elevated hover:border-edge-strong shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:opacity-50 disabled:pointer-events-none',
  secondary:
    'bg-surface-inset text-ink border border-edge hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:opacity-50 disabled:pointer-events-none',
  ghost:
    'border border-transparent text-ink-muted hover:bg-surface-inset hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:opacity-50 disabled:pointer-events-none',
  link:
    'border border-transparent underline-offset-4 hover:underline text-accent hover:text-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50',
};

export const Button = React.forwardRef(function Button(
  { className, variant = 'default', size = 'default', ...props },
  ref
) {
  const baseStyles =
    'inline-flex items-center justify-center rounded-lg text-sm font-medium transition-all duration-150 select-none cursor-pointer';
  const sizeStyles = {
    default: 'h-10 px-4 py-2',
    sm: 'h-8 rounded-lg px-3 text-xs',
    lg: 'h-11 rounded-lg px-6 text-sm',
    icon: 'h-9 w-9',
  };

  return (
    <button
      ref={ref}
      className={cn(
        baseStyles,
        sizeStyles[size] || sizeStyles.default,
        buttonVariants[variant] || buttonVariants.default,
        className
      )}
      {...props}
    />
  );
});
