import React from 'react';
import { cn } from '../../lib/utils';

export function Label({ className, ...props }) {
  return (
    <label
      className={cn(
        'text-xs font-medium tracking-wide text-ink-muted leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
        className
      )}
      {...props}
    />
  );
}
