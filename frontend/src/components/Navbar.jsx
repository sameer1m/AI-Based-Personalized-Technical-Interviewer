import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X, LogOut, ArrowRight } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.jsx';
import { Button } from './ui/button.jsx';
import ThemeSwitcher from './ThemeSwitcher.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = user
    ? [
        { name: 'Dashboard', href: '/dashboard' },
        { name: 'Resume', href: '/resume' },
        { name: 'GitHub', href: '/github' },
        { name: 'Profile', href: '/profile' },
      ]
    : [];

  return (
    <nav className="sticky top-0 z-40 bg-canvas/90 backdrop-blur-md border-b border-edge">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-accent/15 border border-accent/35 flex items-center justify-center">
              <span className="text-xs font-bold text-accent">AI</span>
            </div>
            <span className="font-semibold text-base tracking-tight text-ink">
              AI Interviewer
            </span>
          </Link>

          {navItems.length > 0 && (
            <div className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <NavItem key={item.name} href={item.href}>
                  {item.name}
                </NavItem>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <ThemeSwitcher />

            {user ? (
              <>
                <div className="hidden md:flex items-center gap-2.5">
                  <Link to="/interview/setup">
                    <Button size="sm">Start Interview</Button>
                  </Link>
                  <button
                    type="button"
                    onClick={logout}
                    className="p-2 rounded-lg text-ink-muted hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                    title="Logout"
                    aria-label="Logout"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(!mobileOpen)}
                  className="md:hidden p-2 rounded-lg text-ink-muted hover:bg-surface-inset hover:text-ink"
                  aria-label="Toggle navigation"
                >
                  {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login">
                  <Button variant="ghost" size="sm">Sign In</Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">
                    Get Started
                    <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {mobileOpen && user && (
        <div className="md:hidden border-t border-edge bg-sidebar px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <NavItem key={item.name} href={item.href} onClick={() => setMobileOpen(false)}>
              {item.name}
            </NavItem>
          ))}
          <div className="pt-2 mt-2 border-t border-edge flex items-center justify-between gap-2">
            <span className="text-xs text-ink-muted truncate">{user.email}</span>
            <Button variant="ghost" size="sm" onClick={logout}>Sign Out</Button>
          </div>
        </div>
      )}
    </nav>
  );
}

function NavItem({ children, href, onClick }) {
  return (
    <NavLink
      to={href}
      onClick={onClick}
      className={({ isActive }) =>
        `block px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
          isActive
            ? 'bg-accent/10 text-accent'
            : 'text-ink-muted hover:bg-surface-inset hover:text-ink'
        }`
      }
    >
      {children}
    </NavLink>
  );
}
