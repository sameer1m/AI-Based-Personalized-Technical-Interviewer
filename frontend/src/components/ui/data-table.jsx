import React from 'react';
import { cn } from '../../lib/utils';

export function DataTable({ columns = [], rows = [], rowKey = 'id', className }) {
  return (
    <div className={cn('w-full overflow-x-auto rounded-xl border border-edge bg-surface', className)}>
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-edge bg-surface-inset/70">
            {columns.map((col) => (
              <th
                key={col.key}
                className={cn(
                  'px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted whitespace-nowrap',
                  col.headerClassName
                )}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-edge">
          {rows.map((row, idx) => (
            <tr
              key={typeof rowKey === 'function' ? rowKey(row, idx) : row[rowKey] ?? idx}
              className="hover:bg-surface-inset/50 transition-colors"
            >
              {columns.map((col) => (
                <td key={col.key} className={cn('px-4 py-3.5 text-sm text-ink', col.cellClassName)}>
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
