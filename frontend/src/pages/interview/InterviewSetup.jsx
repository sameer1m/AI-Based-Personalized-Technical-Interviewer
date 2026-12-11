import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Check,
  Briefcase,
  Code2,
  Layers,
  Mic,
  MessageSquare,
  Loader2,
  Sparkles,
  Clock,
  Hash,
} from 'lucide-react';
import AppShell from '../../components/layout/AppShell.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { Textarea } from '../../components/ui/textarea.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import { AlertBanner } from '../../components/ui/alert.jsx';

const TYPE_OPTIONS = [
  {
    value: 'HR',
    title: 'HR Interview',
    desc: 'Cultural fit, motivation, teamwork, behavioral scenarios & leadership (no technical questions).',
    icon: Briefcase,
  },
  {
    value: 'TECHNICAL',
    title: 'Technical Interview',
    desc: 'Declared skill fundamentals, problem-solving, debugging & real project architecture.',
    icon: Code2,
  },
  {
    value: 'COMPLETE',
    title: 'Complete Interview',
    desc: 'Balanced combination of HR behavioral judgment and technical deep dives.',
    icon: Layers,
  },
];

const DIFFICULTY_OPTIONS = [
  {
    value: 'BEGINNER',
    title: 'Beginner',
    desc: 'Core fundamentals, clear motivation, basic syntax & introductory walkthroughs.',
    badge: 'Foundational',
  },
  {
    value: 'INTERMEDIATE',
    title: 'Intermediate',
    desc: 'Practical application, STAR behavioral depth, debugging & design choices.',
    badge: 'Balanced',
  },
  {
    value: 'ADVANCED',
    title: 'Advanced',
    desc: 'Deep technical trade-offs, optimization, architecture & leadership scenarios.',
    badge: 'Senior Depth',
  },
];

export default function InterviewSetup() {
  const [type, setType] = useState('COMPLETE');
  const [difficulty, setDifficulty] = useState('INTERMEDIATE');
  const [duration, setDuration] = useState('30');
  const [numQuestions, setNumQuestions] = useState('6');
  const [jobDescription, setJobDescription] = useState('');
  const [interactionMode, setInteractionMode] = useState('voice');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleStart = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await axios.post('/api/interview', {
        type,
        difficulty,
        duration: parseInt(duration, 10) || 30,
        numQuestions: parseInt(numQuestions, 10) || 6,
        jobDescription,
      });

      navigate(`/interview/${response.data.interviewId}?mode=${interactionMode}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to start interview');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      title="Interview Setup"
      subtitle="Configure format, difficulty, question count, and interaction mode"
      maxWidth="max-w-4xl"
    >
      <div className="space-y-6">
        {/* Step 1: Interview Type */}
        <Card>
          <CardHeader>
            <CardTitle>Interview Type</CardTitle>
            <CardDescription>Choose how the AI interviewer structures this session</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {TYPE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = type === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setType(opt.value)}
                    aria-pressed={selected}
                    className={`text-left rounded-xl border p-4 transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                      selected
                        ? 'border-accent bg-accent/10 ring-1 ring-accent/40'
                        : 'border-edge bg-surface-inset hover:border-edge-strong hover:bg-surface-elevated'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div
                        className={`h-8 w-8 rounded-lg border flex items-center justify-center ${
                          selected
                            ? 'bg-accent/15 border-accent/40 text-accent'
                            : 'bg-surface border-edge text-ink-muted'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      {selected && (
                        <span className="h-5 w-5 rounded-full bg-accent flex items-center justify-center">
                          <Check className="w-3 h-3 text-white" />
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink">{opt.title}</p>
                      <p className="text-xs text-ink-muted mt-1 leading-relaxed">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Step 2: Difficulty Level */}
        <Card>
          <CardHeader>
            <CardTitle>Difficulty Level</CardTitle>
            <CardDescription>Sets question depth, evaluation rubric, and follow-up complexity</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {DIFFICULTY_OPTIONS.map((opt) => {
                const selected = difficulty === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDifficulty(opt.value)}
                    aria-pressed={selected}
                    className={`text-left rounded-xl border p-4 transition-all space-y-2.5 cursor-pointer ${
                      selected
                        ? 'border-accent bg-accent/10 ring-1 ring-accent/40'
                        : 'border-edge bg-surface-inset hover:border-edge-strong hover:bg-surface-elevated'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">{opt.title}</span>
                      <Badge variant={selected ? 'primary' : 'default'}>{opt.badge}</Badge>
                    </div>
                    <p className="text-xs text-ink-muted leading-relaxed">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Step 3: Session Parameters & Mode */}
        <Card>
          <CardHeader>
            <CardTitle>Session Configuration</CardTitle>
            <CardDescription>Customize pacing, target job description, and voice preferences</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="duration" className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-ink-muted" /> Duration (minutes)
                </Label>
                <Input
                  id="duration"
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  min="10"
                  max="120"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="num-questions" className="inline-flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-ink-muted" /> Number of Core Questions
                </Label>
                <Input
                  id="num-questions"
                  type="number"
                  value={numQuestions}
                  onChange={(e) => setNumQuestions(e.target.value)}
                  min="1"
                  max="12"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="job-desc">Target Job Description (optional)</Label>
              <Textarea
                id="job-desc"
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                className="h-28"
                placeholder="Paste a role description to align questions with role requirements..."
              />
            </div>

            <div className="space-y-2">
              <Label>Interaction Mode</Label>
              <div className="grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setInteractionMode('voice')}
                  aria-pressed={interactionMode === 'voice'}
                  className={`text-left rounded-xl border p-4 transition-all flex items-start gap-3 cursor-pointer ${
                    interactionMode === 'voice'
                      ? 'border-emerald-500/70 bg-emerald-500/10 ring-1 ring-emerald-500/30'
                      : 'border-edge bg-surface-inset hover:border-edge-strong'
                  }`}
                >
                  <div
                    className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${
                      interactionMode === 'voice'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                        : 'bg-surface border-edge text-ink-muted'
                    }`}
                  >
                    <Mic className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-ink">Interactive Voice Conversation</p>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Hands-free AI speech, webcam preview, Speaking Confidence analysis &amp; text fallback
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setInteractionMode('text')}
                  aria-pressed={interactionMode === 'text'}
                  className={`text-left rounded-xl border p-4 transition-all flex items-start gap-3 cursor-pointer ${
                    interactionMode === 'text'
                      ? 'border-accent bg-accent/10 ring-1 ring-accent/40'
                      : 'border-edge bg-surface-inset hover:border-edge-strong'
                  }`}
                >
                  <div
                    className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${
                      interactionMode === 'text'
                        ? 'bg-accent/15 border-accent/40 text-accent'
                        : 'bg-surface border-edge text-ink-muted'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-ink">Text Interview Mode</p>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Type structured answers manually; voice confidence marked Not Assessed
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </CardContent>
        </Card>

        {error && <AlertBanner variant="error">{error}</AlertBanner>}

        {/* Configuration Summary & Start Action */}
        <div className="rounded-xl border border-edge bg-surface p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-card">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="primary">{type}</Badge>
            <Badge variant="indigo">{difficulty}</Badge>
            <Badge variant="default">{numQuestions || 6} Questions</Badge>
            <Badge variant="default">{duration || 30} min</Badge>
            <Badge variant={interactionMode === 'voice' ? 'success' : 'default'}>
              {interactionMode === 'voice' ? 'Voice + Video' : 'Text Mode'}
            </Badge>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <Button variant="outline" onClick={() => navigate(-1)} disabled={loading}>
              Cancel
            </Button>
            <Button onClick={handleStart} disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Preparing Session...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Start Interview
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
