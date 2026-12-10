import React from 'react';
import { cn } from '../../lib/utils';

export function Label({ className, ...props }) {
  return (
    <label
      className={cn(
        'text-sm font-medium text-gray-700 dark:text-gray-200 leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
        className
      )}
      {...props}
    />
  );
}