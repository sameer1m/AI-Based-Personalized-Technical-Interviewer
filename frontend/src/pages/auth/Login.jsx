import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { AlertBanner } from '../../components/ui/alert.jsx';
import ThemeSwitcher from '../../components/ThemeSwitcher.jsx';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Showcase Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-sidebar border-r border-edge flex-col justify-between p-10">
        <Link to="/" className="inline-flex items-center gap-2.5 w-fit">
          <div className="w-9 h-9 rounded-lg bg-accent/15 border border-accent/35 flex items-center justify-center">
            <span className="text-xs font-bold text-accent">AI</span>
          </div>
          <span className="font-semibold text-base tracking-tight text-ink">
            AI Interviewer
          </span>
        </Link>

        <div className="space-y-6 max-w-sm">
          <h2 className="text-2xl font-semibold tracking-tight text-ink leading-snug">
            Resume &amp; GitHub powered technical interview practice
          </h2>
          <p className="text-sm text-ink-muted leading-relaxed">
            Pick up in-progress interview sessions, inspect past question evaluations, or export structured PDF reports.
          </p>
          <ul className="space-y-3 text-xs text-ink-muted">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Evidence-grounded questions from your actual repositories</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Conversational voice mode with text fallback anytime</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Separate Speaking Confidence telemetry &amp; technical scoring</span>
            </li>
          </ul>
        </div>

        <p className="flex items-center gap-2 text-xs text-ink-subtle">
          <ShieldCheck className="w-4 h-4" />
          Protected by JWT authentication &amp; per-user data isolation
        </p>
      </div>

      {/* Right Auth Form Column */}
      <div className="lg:col-span-7 flex flex-col justify-between px-4 sm:px-8 py-8">
        <div className="flex items-center justify-between">
          <Link to="/" className="lg:hidden inline-flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-accent/15 border border-accent/35 flex items-center justify-center">
              <span className="text-xs font-bold text-accent">AI</span>
            </div>
            <span className="font-semibold text-sm text-ink">AI Interviewer</span>
          </Link>
          <div className="ml-auto">
            <ThemeSwitcher />
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8 space-y-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Welcome back
            </h1>
            <p className="mt-1.5 text-sm text-ink-muted">
              Sign in to access your personalized interview workspace
            </p>
          </div>

          <div className="rounded-xl border border-edge bg-surface p-6 sm:p-7 shadow-card space-y-5">
            {error && <AlertBanner variant="error">{error}</AlertBanner>}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-ink-muted hover:text-ink"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" className="w-full mt-2" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </Button>
            </form>

            <div className="pt-4 border-t border-edge text-center text-xs text-ink-muted">
              Don&apos;t have an account?{' '}
              <Link to="/register" className="text-accent hover:text-accent-hover font-medium hover:underline">
                Create one
              </Link>
            </div>
          </div>
        </div>

        <div className="text-center text-xs text-ink-subtle lg:hidden">
          Secured with isolated user sessions
        </div>
      </div>
    </div>
  );
}
