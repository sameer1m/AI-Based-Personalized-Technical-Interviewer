import React from 'react';
import { Sun, Moon, Monitor, Check } from 'lucide-react';
import { useTheme } from '../hooks/useTheme.jsx';
import { Button } from './ui/button.jsx';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
} from './ui/dropdown-menu.jsx';

export default function ThemeSwitcher({ variant = 'dropdown' }) {
  const { theme, resolvedTheme, setTheme } = useTheme();

  if (variant === 'segmented') {
    const opts = [
      { id: 'light', label: 'Light', icon: Sun },
      { id: 'dark', label: 'Dark', icon: Moon },
      { id: 'system', label: 'System', icon: Monitor },
    ];
    return (
      <div
        role="group"
        aria-label="Theme selector"
        className="inline-flex items-center rounded-lg border border-edge bg-surface-inset p-0.5"
      >
        {opts.map((opt) => {
          const Icon = opt.icon;
          const active = theme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id)}
              aria-pressed={active}
              title={`${opt.label} theme`}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-surface text-ink shadow-card border border-edge'
                  : 'text-ink-muted hover:text-ink border border-transparent'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Switch color theme"
          className="h-8 px-2.5 gap-1.5"
          data-testid="theme-switcher"
        >
          {resolvedTheme === 'dark' ? (
            <Moon className="h-3.5 w-3.5 text-accent" />
          ) : (
            <Sun className="h-3.5 w-3.5 text-amber-500" />
          )}
          <span className="hidden sm:inline capitalize">{theme}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        <DropdownMenuItem onClick={() => setTheme('light')}>
          <Sun className="h-3.5 w-3.5 text-amber-500" />
          <span className="flex-1">Light</span>
          {theme === 'light' && <Check className="h-3.5 w-3.5 text-accent" />}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme('dark')}>
          <Moon className="h-3.5 w-3.5 text-accent" />
          <span className="flex-1">Dark</span>
          {theme === 'dark' && <Check className="h-3.5 w-3.5 text-accent" />}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme('system')}>
          <Monitor className="h-3.5 w-3.5 text-ink-muted" />
          <span className="flex-1">System</span>
          {theme === 'system' && <Check className="h-3.5 w-3.5 text-accent" />}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
