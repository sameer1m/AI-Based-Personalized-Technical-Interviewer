import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { Button } from '../components/ui/button.jsx';
import { Badge } from '../components/ui/badge.jsx';
import { Card, CardContent } from '../components/ui/card.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import {
  ArrowRight,
  FileText,
  GitBranch,
  Mic,
  BarChart3,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Briefcase,
  Code2,
  Layers,
} from 'lucide-react';

export default function Home() {
  const { user } = useAuth();

  const capabilities = [
    {
      icon: FileText,
      title: 'Resume & Skill Extraction',
      desc: 'Parses PDF and DOCX resumes to extract verified skills, education, work history, and academic or personal projects with full review editing.',
    },
    {
      icon: GitBranch,
      title: 'GitHub Repository Intelligence',
      desc: 'Analyzes public repositories, languages, topics, dependencies, and README architecture—strictly grounded in actual repo evidence.',
    },
    {
      icon: Mic,
      title: 'Interactive Voice & Video Room',
      desc: 'Three-panel interview screen with animated AI avatar Alex, webcam preview, adaptive pause detection, and reliable text fallback.',
    },
    {
      icon: BarChart3,
      title: 'Dual-Axis Analytics & PDF',
      desc: 'Evaluates technical and HR answers separately from Speaking Confidence telemetry (WPM, fillers, pauses) and exports PDF scorecards.',
    },
  ];

  const steps = [
    {
      num: '01',
      title: 'Connect Resume & GitHub',
      desc: 'Upload your resume (PDF/DOCX) and link your public GitHub username to generate an editable Candidate Skill Map.',
      icon: Layers,
    },
    {
      num: '02',
      title: 'Choose Format & Difficulty',
      desc: 'Select from 9 structured modes across HR, Technical, and Complete tracks in Beginner, Intermediate, or Advanced difficulty.',
      icon: Briefcase,
    },
    {
      num: '03',
      title: 'Interview & Review Insights',
      desc: 'Speak naturally or type responses while the AI probes with contextual follow-ups and delivers detailed evaluation reports.',
      icon: Code2,
    },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <Navbar />

      {/* Hero Split Section */}
      <section className="relative overflow-hidden border-b border-edge">
        <div
          className="pointer-events-none absolute inset-x-0 -top-28 h-80 opacity-45"
          style={{
            background:
              'radial-gradient(60% 100% at 50% 0%, rgb(var(--c-primary) / 0.16) 0%, transparent 100%)',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <Badge variant="primary" className="px-3 py-1">
              <Sparkles className="w-3.5 h-3.5" />
              Evidence-Grounded AI Technical Interviewer
            </Badge>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-ink leading-[1.12]">
              Practice interviews tailored to your actual resume and GitHub code
            </h1>

            <p className="text-base sm:text-lg text-ink-muted max-w-xl mx-auto lg:mx-0 leading-relaxed">
              Move beyond generic question banks. AI Interviewer builds a live technical or HR
              session around your projects, dependencies, and experience—with hands-free voice
              turn-taking and objective reporting.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-1">
              {user ? (
                <>
                  <Link to="/dashboard" className="w-full sm:w-auto">
                    <Button size="lg" className="w-full sm:w-auto">
                      Open Dashboard
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                  <Link to="/interview/setup" className="w-full sm:w-auto">
                    <Button variant="outline" size="lg" className="w-full sm:w-auto">
                      Start New Interview
                    </Button>
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/register" className="w-full sm:w-auto">
                    <Button size="lg" className="w-full sm:w-auto">
                      Get Started
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                  <Link to="/login" className="w-full sm:w-auto">
                    <Button variant="outline" size="lg" className="w-full sm:w-auto">
                      Sign In
                    </Button>
                  </Link>
                </>
              )}
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-2 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                HR, Technical &amp; Complete Tracks
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Voice + Text Fallback
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-accent" />
                Zero Raw Audio/Video Stored
              </span>
            </div>
          </div>

          {/* Right Product Preview (Architectural Mock Workspace using Real UI Components) */}
          <div className="lg:col-span-6">
            <Card className="overflow-hidden border-edge-strong/60 shadow-popover">
              <div className="px-4 py-3 border-b border-edge bg-surface-inset flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
                  <span className="ml-2 text-xs font-mono text-ink-muted">interview-session-preview</span>
                </div>
                <Badge variant="indigo">Technical • Intermediate</Badge>
              </div>
              <CardContent className="p-5 space-y-4">
                {/* Context Sources Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-lg border border-edge bg-surface-inset p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Context Grounding
                    </p>
                    <p className="text-xs font-medium text-ink mt-1">
                      Resume PDF + Public GitHub Repos
                    </p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      <Badge variant="primary">React</Badge>
                      <Badge variant="primary">Node.js</Badge>
                      <Badge variant="default">PostgreSQL</Badge>
                    </div>
                  </div>
                  <div className="rounded-lg border border-edge bg-surface-inset p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Dual-Axis Output
                    </p>
                    <p className="text-xs font-medium text-ink mt-1">
                      Technical Rubric + Speech Telemetry
                    </p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      <Badge variant="success">WPM &amp; Pauses</Badge>
                      <Badge variant="indigo">PDF Export</Badge>
                    </div>
                  </div>
                </div>

                {/* Live Prompt Preview */}
                <div className="rounded-lg border border-edge border-l-2 border-l-accent bg-surface-inset p-4 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-ink-muted font-mono">
                    <span className="text-accent font-semibold">ALEX • AI INTERVIEWER</span>
                    <span>ADAPTIVE FOLLOW-UP</span>
                  </div>
                  <p className="text-sm font-medium text-ink leading-relaxed">
                    &ldquo;In your repository architecture, how do you prevent duplicate question loops
                    while adapting follow-up depth to the candidate&apos;s previous explanation?&rdquo;
                  </p>
                </div>

                {/* Bottom Capability Chips */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-ink-muted">
                  <span>Hands-free Web Speech VAD • ~3s silence buffer</span>
                  <span className="font-mono text-accent">Clarify • Repeat • Skip</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="border-b border-edge bg-surface/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              How It Works
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink mt-1.5">
              Three steps from profile ingestion to structured evaluation
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <Card key={step.num}>
                  <CardContent className="p-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="h-9 w-9 rounded-lg bg-accent/10 border border-accent/25 flex items-center justify-center text-accent">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-mono font-semibold text-ink-subtle">
                        {step.num}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-ink">{step.title}</h3>
                    <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">{step.desc}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-secondary">
              Platform Capabilities
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink mt-1">
              Built for realistic preparation, not generic trivia
            </h2>
          </div>
          <p className="text-sm text-ink-muted max-w-md">
            Supports HR behavioral interviews, technical skill deep dives, and combined tracks with fair, transparent scoring.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {capabilities.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="hover:border-edge-strong transition-colors">
                <CardContent className="p-5 space-y-3">
                  <div className="h-9 w-9 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center text-accent">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
                  <p className="text-xs text-ink-muted leading-relaxed">{item.desc}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-edge bg-sidebar py-6 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-ink-muted">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ink">AI Interviewer</span>
            <span>•</span>
            <span>Personalized Technical &amp; HR Interview Platform</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-ink transition-colors">Sign In</Link>
            <Link to="/register" className="hover:text-ink transition-colors">Create Account</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
