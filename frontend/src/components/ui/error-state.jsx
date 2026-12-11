import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './button.jsx';
import { cn } from '../../lib/utils';

export function ErrorState({ title = 'Unable to load data', message, onRetry, className }) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 flex flex-wrap items-center justify-between gap-3',
        className
      )}
    >
      <div className="flex items-start gap-3 min-w-0">
        <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-rose-800 dark:text-rose-200">{title}</p>
          {message && (
            <p className="text-xs text-rose-700 dark:text-rose-300/90 mt-0.5 break-words">{message}</p>
          )}
        </div>
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          Retry
        </Button>
      )}
    </div>
  );
}
