import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { cn } from '../../lib/utils';

const styles = {
  error: {
    wrap: 'bg-rose-500/10 border-rose-500/25 text-rose-800 dark:text-rose-200',
    icon: AlertCircle,
    iconColor: 'text-rose-600 dark:text-rose-400',
  },
  success: {
    wrap: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-200',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
  warning: {
    wrap: 'bg-amber-500/10 border-amber-500/25 text-amber-900 dark:text-amber-200',
    icon: AlertTriangle,
    iconColor: 'text-amber-600 dark:text-amber-400',
  },
  info: {
    wrap: 'bg-accent/10 border-accent/25 text-ink',
    icon: Info,
    iconColor: 'text-accent',
  },
};

export function AlertBanner({ variant = 'info', children, className }) {
  const cfg = styles[variant] || styles.info;
  const Icon = cfg.icon;
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm',
        cfg.wrap,
        className
      )}
    >
      <Icon className={cn('h-4 w-4 mt-0.5 shrink-0', cfg.iconColor)} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
