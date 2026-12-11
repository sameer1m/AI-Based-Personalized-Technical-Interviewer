import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';

export function HorizontalMetricBar({ value, max = 10, colorClass = 'bg-accent', className }) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return <div className={cn('h-1.5 w-full rounded-full bg-edge/70', className)} />;
  }
  const pct = Math.max(0, Math.min(100, (Number(value) / max) * 100));
  return (
    <div className={cn('h-1.5 w-full rounded-full bg-edge/80 overflow-hidden', className)}>
      <div className={cn('h-full rounded-full transition-all duration-300', colorClass)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function CircularScoreGauge({ score, max = 10, size = 112, label = 'Overall' }) {
  const hasScore = score !== null && score !== undefined && !Number.isNaN(Number(score));
  const numeric = hasScore ? Math.max(0, Math.min(max, Number(score))) : 0;
  const radius = (size - 14) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = hasScore ? numeric / max : 0;
  const dashOffset = circumference * (1 - pct);

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgb(var(--c-edge))"
          strokeWidth="8"
        />
        {hasScore && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgb(var(--c-primary))"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xl font-bold text-ink tabular-nums leading-none">
          {hasScore ? `${numeric}` : '—'}
        </span>
        <span className="text-[10px] font-medium text-ink-muted mt-1">
          {hasScore ? `/ ${max}` : label}
        </span>
      </div>
    </div>
  );
}

export function ScoreProgressChart({ items = [] }) {
  if (!items.length) return null;

  const w = 420;
  const h = 152;
  const padX = 28;
  const padY = 18;
  const chartW = w - padX * 2;
  const chartH = h - padY * 2;

  const points = items.map((item, idx) => {
    const val = Math.max(0, Math.min(10, Number(item.overallScore)));
    const x = items.length === 1 ? padX + chartW / 2 : padX + (idx / (items.length - 1)) * chartW;
    const y = padY + chartH - (val / 10) * chartH;
    return { x, y, val, item };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    points.length > 1
      ? `M ${points[0].x.toFixed(1)} ${(padY + chartH).toFixed(1)} L ${points
          .map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' L ')} L ${points[points.length - 1].x.toFixed(1)} ${(padY + chartH).toFixed(1)} Z`
      : null;

  return (
    <div className="space-y-2.5">
      <div className="rounded-lg border border-edge bg-surface-inset p-3">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36 overflow-visible" role="img" aria-label="Interview score progression chart">
          <defs>
            <linearGradient id="scoreAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgb(var(--c-primary))" stopOpacity="0.28" />
              <stop offset="100%" stopColor="rgb(var(--c-primary))" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 5, 10].map((tick) => {
            const gy = padY + chartH - (tick / 10) * chartH;
            return (
              <g key={tick}>
                <line
                  x1={padX}
                  x2={w - padX}
                  y1={gy}
                  y2={gy}
                  stroke="rgb(var(--c-edge))"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={padX - 6}
                  y={gy + 3}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="rgb(var(--c-ink-muted))"
                  fontFamily="Fira Code, monospace"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill="url(#scoreAreaGrad)" />}
          {points.length > 1 && (
            <polyline
              fill="none"
              stroke="rgb(var(--c-primary))"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polyline}
            />
          )}

          {points.map(({ x, y, val, item }) => (
            <g key={item.id}>
              <circle
                cx={x}
                cy={y}
                r="4.5"
                fill="rgb(var(--c-surface))"
                stroke="rgb(var(--c-primary))"
                strokeWidth="2.5"
              />
              <text
                x={x}
                y={y - 9}
                textAnchor="middle"
                fontSize="10"
                fontWeight="600"
                fill="rgb(var(--c-ink))"
                fontFamily="Fira Code, monospace"
              >
                {val}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
        <div className="flex flex-wrap gap-1.5">
          {items.map((it, idx) => (
            <Link
              key={it.id}
              to={`/report/${it.id}`}
              className="px-2 py-0.5 rounded border border-edge bg-surface-inset hover:border-accent/50 hover:text-ink transition-colors font-mono"
            >
              #{idx + 1} {it.type.slice(0, 4)} ({it.overallScore}/10)
            </Link>
          ))}
        </div>
        <span>Scale 0–10</span>
      </div>
    </div>
  );
}
