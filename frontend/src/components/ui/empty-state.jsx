import React from 'react';
import { cn } from '../../lib/utils';

export function EmptyState({ icon: Icon, title, description, action = null, className }) {
  return (
    <div
      className={cn(
        'rounded-xl border border-dashed border-edge bg-surface-inset p-8 text-center flex flex-col items-center justify-center',
        className
      )}
    >
      {Icon && (
        <div className="h-10 w-10 rounded-lg border border-edge bg-surface flex items-center justify-center mb-3 text-ink-muted">
          <Icon className="h-5 w-5" />
        </div>
      )}
      {title && <p className="text-sm font-medium text-ink">{title}</p>}
      {description && <p className="text-xs text-ink-muted mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
