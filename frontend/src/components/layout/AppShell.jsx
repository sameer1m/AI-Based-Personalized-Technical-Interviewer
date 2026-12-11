import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  GitBranch,
  UserCheck,
  Sparkles,
  History,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.jsx';
import ThemeSwitcher from '../ThemeSwitcher.jsx';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '../ui/dropdown-menu.jsx';
import { cn } from '../../lib/utils';

const NAV_ITEMS = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, exact: true },
  { name: 'Resume', href: '/resume', icon: FileText },
  { name: 'GitHub', href: '/github', icon: GitBranch },
  { name: 'Candidate Profile', href: '/profile', icon: UserCheck },
  { name: 'Start Interview', href: '/interview/setup', icon: Sparkles },
  { name: 'Interview History', href: '/dashboard#history', icon: History, isHash: true },
];

export default function AppShell({
  title,
  subtitle,
  actions = null,
  maxWidth = 'max-w-6xl',
  children,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sidebar_collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleHistoryNav = (e) => {
    setMobileOpen(false);
    if (location.pathname === '/dashboard') {
      e.preventDefault();
      const el = document.getElementById('history');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const initials = (user?.name || user?.email || 'U')
    .split(/\s+|@/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const SidebarBody = ({ isMobile = false }) => {
    const isMini = !isMobile && collapsed;
    return (
      <div className="flex flex-col h-full bg-sidebar border-r border-edge select-none">
        {/* Brand Header */}
        <div
          className={cn(
            'h-16 flex items-center border-b border-edge px-4',
            isMini ? 'justify-center px-2' : 'justify-between'
          )}
        >
          <Link
            to="/dashboard"
            className="flex items-center gap-2.5 min-w-0"
            onClick={() => setMobileOpen(false)}
          >
            <div className="h-8 w-8 rounded-lg bg-accent/15 border border-accent/35 flex items-center justify-center shrink-0">
              <span className="text-xs font-bold tracking-tight text-accent">AI</span>
            </div>
            {!isMini && (
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink tracking-tight truncate">
                  AI Interviewer
                </p>
                <p className="text-[11px] text-ink-muted truncate">Personalized Mock SaaS</p>
              </div>
            )}
          </Link>

          {!isMobile ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-surface-inset transition-colors"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-surface-inset"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label="Primary sidebar" className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto">
          {!isMini && (
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              Platform
            </p>
          )}
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            if (item.isHash) {
              const isHistoryActive = location.pathname === '/dashboard' && location.hash === '#history';
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={handleHistoryNav}
                  title={isMini ? item.name : undefined}
                  className={cn(
                    'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors border',
                    isMini && 'justify-center px-2',
                    isHistoryActive
                      ? 'bg-accent/10 text-accent border-accent/25'
                      : 'text-ink-muted border-transparent hover:bg-surface-inset hover:text-ink'
                  )}
                >
                  <Icon className={cn('h-4 w-4 shrink-0', isHistoryActive ? 'text-accent' : 'text-ink-muted group-hover:text-ink')} />
                  {!isMini && <span className="truncate">{item.name}</span>}
                </Link>
              );
            }

            return (
              <NavLink
                key={item.href}
                to={item.href}
                end={item.exact}
                onClick={() => setMobileOpen(false)}
                title={isMini ? item.name : undefined}
                className={({ isActive }) => {
                  const active = item.href === '/dashboard'
                    ? isActive && location.hash !== '#history'
                    : isActive;
                  return cn(
                    'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors border',
                    isMini && 'justify-center px-2',
                    active
                      ? 'bg-accent/10 text-accent border-accent/25'
                      : 'text-ink-muted border-transparent hover:bg-surface-inset hover:text-ink'
                  );
                }}
              >
                {({ isActive }) => {
                  const active = item.href === '/dashboard'
                    ? isActive && location.hash !== '#history'
                    : isActive;
                  return (
                    <>
                      <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-accent' : 'text-ink-muted group-hover:text-ink')} />
                      {!isMini && <span className="truncate">{item.name}</span>}
                      {!isMini && active && <ChevronRight className="ml-auto h-3.5 w-3.5 text-accent/70" />}
                    </>
                  );
                }}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom User Profile & Logout */}
        {user && (
          <div className="border-t border-edge p-3">
            <div
              className={cn(
                'flex items-center gap-2.5 rounded-lg bg-surface-inset border border-edge p-2',
                isMini && 'justify-center flex-col gap-2'
              )}
            >
              <div className="h-8 w-8 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center text-xs font-semibold text-accent shrink-0">
                {initials}
              </div>
              {!isMini && (
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-ink truncate">
                    {user.name || 'Candidate'}
                  </p>
                  <p className="text-[11px] text-ink-muted truncate">{user.email}</p>
                </div>
              )}
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="p-1.5 rounded-md text-ink-muted hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/10 transition-colors shrink-0"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-all duration-200 sticky top-0 h-screen',
          collapsed ? 'w-[72px]' : 'w-64'
        )}
      >
        <SidebarBody />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[84vw] h-full">
            <SidebarBody isMobile />
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 min-h-[64px] border-b border-edge bg-canvas/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-ink-muted hover:bg-surface-inset hover:text-ink"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                <span>AI Interviewer</span>
                {title && (
                  <>
                    <span>/</span>
                    <span className="text-ink font-medium truncate">{title}</span>
                  </>
                )}
              </div>
              {title && (
                <h1 className="text-base sm:text-lg font-semibold tracking-tight text-ink truncate">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="text-xs text-ink-muted truncate hidden sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {actions}
            <ThemeSwitcher />
            {user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="User profile menu"
                    className="inline-flex items-center gap-2 rounded-lg border border-edge bg-surface px-2 py-1 text-xs font-medium text-ink hover:bg-surface-elevated transition-colors"
                  >
                    <span className="h-6 w-6 rounded-full bg-accent/15 text-accent flex items-center justify-center text-[11px] font-semibold">
                      {initials}
                    </span>
                    <span className="hidden md:inline max-w-[120px] truncate">
                      {user.name || user.email}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuLabel>
                    <p className="text-xs font-semibold text-ink truncate">{user.name || 'Candidate'}</p>
                    <p className="text-[11px] text-ink-muted truncate font-normal">{user.email}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate('/profile')}>
                    <UserCheck className="h-3.5 w-3.5 text-accent" />
                    Candidate Profile
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/interview/setup')}>
                    <Sparkles className="h-3.5 w-3.5 text-accent-secondary" />
                    Start Interview
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-rose-600 dark:text-rose-300">
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className={cn('mx-auto w-full', maxWidth)}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
