import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { AlertBanner } from '../../components/ui/alert.jsx';
import ThemeSwitcher from '../../components/ThemeSwitcher.jsx';

export default function Register() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    setLoading(true);
    setError('');

    try {
      await register(email, password, name);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed. Please try again.');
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
            Build your personalized interview workspace in minutes
          </h2>
          <p className="text-sm text-ink-muted leading-relaxed">
            Upload your PDF or DOCX resume, analyze your public GitHub projects, and practice adaptive technical &amp; HR rounds.
          </p>
          <ul className="space-y-3 text-xs text-ink-muted">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>9 interview tracks across HR, Technical &amp; Complete</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Editable extracted profile with zero fabricated skills</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Instant PDF performance scorecard after completion</span>
            </li>
          </ul>
        </div>

        <p className="flex items-center gap-2 text-xs text-ink-subtle">
          <ShieldCheck className="w-4 h-4" />
          Resumes and interviews stay strictly private to your account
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
              Create your account
            </h1>
            <p className="mt-1.5 text-sm text-ink-muted">
              Start practicing interviews tailored to your engineering profile
            </p>
          </div>

          <div className="rounded-xl border border-edge bg-surface p-6 sm:p-7 shadow-card space-y-5">
            {error && <AlertBanner variant="error">{error}</AlertBanner>}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-1.5">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Samir Patel"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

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
                    autoComplete="new-password"
                    placeholder="Minimum 6 characters"
                    required
                    minLength={6}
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
                <p className="text-xs text-ink-subtle">At least 6 characters</p>
              </div>

              <Button type="submit" className="w-full mt-2" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Creating account...
                  </>
                ) : (
                  <>
                    Create account
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </Button>
            </form>

            <div className="pt-4 border-t border-edge text-center text-xs text-ink-muted">
              Already have an account?{' '}
              <Link to="/login" className="text-accent hover:text-accent-hover font-medium hover:underline">
                Sign in
              </Link>
            </div>
          </div>
        </div>

        <div className="text-center text-xs text-ink-subtle lg:hidden">
          Private &amp; isolated user workspace
        </div>
      </div>
    </div>
  );
}
