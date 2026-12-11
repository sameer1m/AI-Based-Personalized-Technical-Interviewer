import React from 'react';
import { cn } from '../../lib/utils';

export function Tooltip({ content, children, className }) {
  if (!content) return children;
  return (
    <span className={cn('group relative inline-flex items-center', className)}>
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 whitespace-nowrap rounded-md border border-edge bg-surface px-2 py-1 text-[11px] font-medium text-ink shadow-popover opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {content}
      </span>
    </span>
  );
}
