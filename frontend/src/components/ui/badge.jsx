import React from 'react';
import { cn } from '../../lib/utils';

const badgeVariants = {
  default: 'bg-surface-inset text-ink-muted border-edge',
  primary: 'bg-accent/10 text-accent border-accent/25',
  indigo: 'bg-accent-secondary/10 text-accent-secondary border-accent-secondary/25',
  success: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  warning: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25',
  danger: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25',
};

export function Badge({ className, variant = 'default', children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium leading-tight',
        badgeVariants[variant] || badgeVariants.default,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
