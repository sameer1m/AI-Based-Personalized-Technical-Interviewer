import React from 'react';
import { cn } from '../../lib/utils';

export function Skeleton({ className, ...props }) {
  return (
    <div
      className={cn('animate-pulse rounded-lg bg-edge/60', className)}
      {...props}
    />
  );
}

export function CardSkeleton({ lines = 3, className }) {
  return (
    <div className={cn('rounded-xl border border-edge bg-surface p-6 space-y-3 shadow-card', className)}>
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-3 w-2/3" />
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton key={idx} className="h-10 w-full" />
      ))}
    </div>
  );
}
