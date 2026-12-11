import React, { useState, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import {
  FileText,
  GitBranch,
  UserCheck,
  Sparkles,
  BarChart3,
  ExternalLink,
  Play,
  Mic,
  CheckCircle2,
  Clock,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import AppShell from '../components/layout/AppShell.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card.jsx';
import { Button } from '../components/ui/button.jsx';
import { Badge } from '../components/ui/badge.jsx';
import { Skeleton } from '../components/ui/skeleton.jsx';
import { EmptyState } from '../components/ui/empty-state.jsx';
import { ErrorState } from '../components/ui/error-state.jsx';
import { DataTable } from '../components/ui/data-table.jsx';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs.jsx';
import { ScoreProgressChart } from '../components/ui/charts.jsx';
import { useAuth } from '../hooks/useAuth.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const location = useLocation();
  const [interviews, setInterviews] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [readiness, setReadiness] = useState({
    hasResume: false,
    githubUsername: null,
    hasProfile: false,
  });
  const [latestConfidence, setLatestConfidence] = useState(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  useEffect(() => {
    if (location.hash === '#history') {
      const el = document.getElementById('history');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.hash]);

  const fetchDashboardData = async () => {
    setLoadingHistory(true);
    setHistoryError('');
    try {
      const [historyRes, resumeRes, githubRes, profileRes] = await Promise.allSettled([
        axios.get('/api/interview'),
        axios.get('/api/resume'),
        axios.get('/api/github/analysis'),
        axios.get('/api/profile'),
      ]);

      if (historyRes.status === 'fulfilled') {
        const list = historyRes.value.data?.interviews || [];
        setInterviews(list);

        const latestCompleted = list.find((i) => i.status === 'completed');
        if (latestCompleted) {
          try {
            const detailRes = await axios.get(`/api/interview/${latestCompleted.id}`);
            const conf = detailRes.data?.interview?.report?.speakingConfidence || null;
            setLatestConfidence(conf);
          } catch {
            setLatestConfidence(null);
          }
        } else {
          setLatestConfidence(null);
        }
      } else {
        setHistoryError(
          historyRes.reason?.response?.data?.error || 'Failed to load interview history'
        );
      }

      const hasResume =
        resumeRes.status === 'fulfilled' && Boolean(resumeRes.value.data?.resume);
      const githubUsername =
        githubRes.status === 'fulfilled' ? githubRes.value.data?.profile?.username || null : null;
      const hasProfile =
        profileRes.status === 'fulfilled' && Boolean(profileRes.value.data?.profile);

      setReadiness({ hasResume, githubUsername, hasProfile });
    } finally {
      setLoadingHistory(false);
    }
  };

  const stats = useMemo(() => {
    const total = interviews.length;
    const completedList = interviews.filter((i) => i.status === 'completed');
    const inProgressCount = total - completedList.length;
    const scored = completedList.filter(
      (i) => i.overallScore != null && !Number.isNaN(Number(i.overallScore))
    );
    const avgScore =
      scored.length > 0
        ? Math.round((scored.reduce((acc, i) => acc + Number(i.overallScore), 0) / scored.length) * 10) / 10
        : null;

    const trend = [...interviews]
      .filter((i) => i.overallScore != null && !Number.isNaN(Number(i.overallScore)))
      .slice(0, 8)
      .reverse();

    return {
      total,
      completedCount: completedList.length,
      inProgressCount,
      avgScore,
      trend,
    };
  }, [interviews]);

  const filteredInterviews = useMemo(() => {
    if (statusFilter === 'completed') {
      return interviews.filter((i) => i.status === 'completed');
    }
    if (statusFilter === 'in_progress') {
      return interviews.filter((i) => i.status !== 'completed');
    }
    return interviews;
  }, [interviews, statusFilter]);

  const progressSteps = [
    {
      id: 'resume',
      title: 'Resume Upload',
      href: '/resume',
      desc: readiness.hasResume ? 'Parsed & ready for review' : 'Upload PDF or DOCX',
      done: readiness.hasResume,
      icon: FileText,
    },
    {
      id: 'github',
      title: 'GitHub Integration',
      href: '/github',
      desc: readiness.githubUsername ? `@${readiness.githubUsername} analyzed` : 'Connect public repos',
      done: Boolean(readiness.githubUsername),
      icon: GitBranch,
    },
    {
      id: 'profile',
      title: 'Candidate Profile',
      href: '/profile',
      desc: readiness.hasProfile ? 'Unified profile approved' : 'Generate & review skills',
      done: readiness.hasProfile,
      icon: UserCheck,
    },
    {
      id: 'interview',
      title: 'Start Interview',
      href: '/interview/setup',
      desc: 'Configure HR, Tech or Complete',
      done: stats.completedCount > 0,
      icon: Sparkles,
    },
  ];

  const renderConfidenceValue = () => {
    if (!latestConfidence) return 'Not available';
    if (latestConfidence.status === 'Assessed' && latestConfidence.overallScore != null) {
      return `${latestConfidence.overallScore}/10`;
    }
    return latestConfidence.status || 'Not Assessed';
  };

  const renderConfidenceSub = () => {
    if (!latestConfidence) {
      return stats.completedCount > 0
        ? 'Latest report has no voice assessment'
        : 'Complete a voice interview to measure';
    }
    if (latestConfidence.status === 'Assessed') {
      const wpm = latestConfidence.metrics?.averageWpm;
      return wpm ? `Latest session • ${wpm} WPM` : 'Latest voice session assessed';
    }
    if (latestConfidence.status === 'Not Assessed') {
      return 'Latest session used text mode';
    }
    return 'Speak longer turns for voice telemetry';
  };

  const historyColumns = [
    {
      key: 'session',
      label: 'Interview',
      render: (item) => (
        <div className="space-y-0.5">
          <p className="font-semibold text-ink">{item.type} Interview</p>
          <p className="text-xs text-ink-muted">{new Date(item.createdAt).toLocaleString()}</p>
        </div>
      ),
    },
    {
      key: 'difficulty',
      label: 'Difficulty',
      render: (item) => <Badge variant="default">{item.difficulty}</Badge>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (item) => (
        <Badge variant={item.status === 'completed' ? 'success' : 'warning'}>
          {item.status === 'completed' ? 'Completed' : 'In Progress'}
        </Badge>
      ),
    },
    {
      key: 'progress',
      label: 'Answered',
      render: (item) => (
        <span className="text-xs text-ink-muted font-mono tabular-nums">
          {item.answeredCount}/{item.totalQuestions}
          {item.skippedCount > 0 ? ` (${item.skippedCount} skip)` : ''}
        </span>
      ),
    },
    {
      key: 'score',
      label: 'Score',
      render: (item) =>
        item.overallScore != null ? (
          <Badge variant="primary" className="font-mono tabular-nums">
            {item.overallScore}/10
          </Badge>
        ) : (
          <span className="text-xs text-ink-subtle">—</span>
        ),
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (item) => (
        <div className="inline-flex items-center justify-end gap-2">
          {item.status !== 'completed' && (
            <Link to={`/interview/${item.id}`}>
              <Button size="sm" variant="outline">
                <Play className="w-3.5 h-3.5 mr-1" />
                Resume
              </Button>
            </Link>
          )}
          <Link to={`/report/${item.id}`}>
            <Button size="sm" variant={item.status === 'completed' ? 'default' : 'secondary'}>
              <ExternalLink className="w-3.5 h-3.5 mr-1" />
              Report
            </Button>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <AppShell
      title="Dashboard"
      subtitle={`Welcome back, ${user?.name || user?.email}`}
      actions={
        <Link to="/interview/setup">
          <Button size="sm">
            <Sparkles className="w-3.5 h-3.5 mr-1.5" />
            Start New Interview
          </Button>
        </Link>
      }
    >
      <div className="space-y-6">
        {/* KPI Overview Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-ink-muted">Total Interviews</p>
                <BarChart3 className="w-4 h-4 text-ink-subtle" />
              </div>
              {loadingHistory ? (
                <Skeleton className="h-8 w-16 mt-2" />
              ) : (
                <p className="text-2xl font-semibold text-ink mt-2 tabular-nums">
                  {stats.total}
                </p>
              )}
              <p className="text-xs text-ink-muted mt-1">
                {stats.inProgressCount > 0 ? `${stats.inProgressCount} in progress` : 'All sessions synced'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-ink-muted">Completed</p>
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              </div>
              {loadingHistory ? (
                <Skeleton className="h-8 w-16 mt-2" />
              ) : (
                <p className="text-2xl font-semibold text-ink mt-2 tabular-nums">
                  {stats.completedCount}
                </p>
              )}
              <p className="text-xs text-ink-muted mt-1">Evaluated with PDF export</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-ink-muted">Average Score</p>
                <TrendingUp className="w-4 h-4 text-accent" />
              </div>
              {loadingHistory ? (
                <Skeleton className="h-8 w-20 mt-2" />
              ) : (
                <p className="text-2xl font-semibold text-ink mt-2 tabular-nums">
                  {stats.avgScore != null ? `${stats.avgScore}/10` : '—'}
                </p>
              )}
              <p className="text-xs text-ink-muted mt-1">
                {stats.avgScore != null ? 'Across scored completed sessions' : 'No completed scores yet'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-ink-muted">Speaking Confidence</p>
                <Mic className="w-4 h-4 text-accent-secondary" />
              </div>
              {loadingHistory ? (
                <Skeleton className="h-8 w-28 mt-2" />
              ) : (
                <p className="text-xl font-semibold text-ink mt-2 tabular-nums truncate">
                  {renderConfidenceValue()}
                </p>
              )}
              <p className="text-xs text-ink-muted mt-1 truncate">{renderConfidenceSub()}</p>
            </CardContent>
          </Card>
        </div>

        {/* Pipeline & Score Trend Chart */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-6">
            <CardHeader className="pb-4">
              <CardTitle>Personalization Readiness</CardTitle>
              <CardDescription>
                Connect your resume and GitHub repositories to personalize interview prompts
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {progressSteps.map((step, idx) => {
                  const Icon = step.icon;
                  return (
                    <Link
                      key={step.id}
                      to={step.href}
                      className="group rounded-xl border border-edge bg-surface-inset p-4 hover:border-edge-strong hover:bg-surface-elevated transition-colors flex items-start gap-3"
                    >
                      <div
                        className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 ${
                          step.done
                            ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                            : 'bg-accent/10 border-accent/25 text-accent'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium text-ink truncate">
                            {idx + 1}. {step.title}
                          </p>
                          <Badge variant={step.done ? 'success' : 'default'}>
                            {step.done ? 'Ready' : 'Setup'}
                          </Badge>
                        </div>
                        <p className="text-xs text-ink-muted mt-1 truncate">{step.desc}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6 flex flex-col">
            <CardHeader className="pb-3">
              <CardTitle>Interview Score Progression</CardTitle>
              <CardDescription>
                Real overall scores from your recent scored sessions
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col justify-center">
              {loadingHistory ? (
                <Skeleton className="h-40 w-full" />
              ) : stats.trend.length === 0 ? (
                <EmptyState
                  icon={BarChart3}
                  title="No score progression yet"
                  description="Complete an interview session to visualize your scores over time."
                  className="py-6"
                />
              ) : (
                <ScoreProgressChart items={stats.trend} />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Interview History */}
        <Card id="history">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 border-b border-edge pb-4">
            <div>
              <CardTitle>Interview History</CardTitle>
              <CardDescription>
                Completed and in-progress interviews associated with your account
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Tabs value={statusFilter} onValueChange={setStatusFilter} className="space-y-0">
                <TabsList>
                  <TabsTrigger value="all">All ({interviews.length})</TabsTrigger>
                  <TabsTrigger value="completed">Completed ({stats.completedCount})</TabsTrigger>
                  <TabsTrigger value="in_progress">Active ({stats.inProgressCount})</TabsTrigger>
                </TabsList>
              </Tabs>
              <Button variant="outline" size="sm" onClick={fetchDashboardData} disabled={loadingHistory}>
                <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            {loadingHistory ? (
              <div className="space-y-3">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : historyError ? (
              <ErrorState
                title="Failed to load interview history"
                message={historyError}
                onRetry={fetchDashboardData}
              />
            ) : filteredInterviews.length === 0 ? (
              <EmptyState
                icon={Clock}
                title={interviews.length === 0 ? 'No interviews yet' : 'No sessions match this filter'}
                description={
                  interviews.length === 0
                    ? 'Prepare your resume and GitHub profile, then launch your first interview.'
                    : 'Try switching to All to inspect every recorded session.'
                }
                action={
                  interviews.length === 0 && (
                    <Link to="/interview/setup">
                      <Button size="sm">Start Your First Interview</Button>
                    </Link>
                  )
                }
              />
            ) : (
              <>
                <div className="hidden md:block">
                  <DataTable columns={historyColumns} rows={filteredInterviews} />
                </div>

                {/* Mobile Card List */}
                <div className="md:hidden space-y-3">
                  {filteredInterviews.map((item) => {
                    const isCompleted = item.status === 'completed';
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-edge bg-surface-inset p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-ink">
                            {item.type} Interview
                          </span>
                          <Badge variant={isCompleted ? 'success' : 'warning'}>
                            {isCompleted ? 'Completed' : 'In Progress'}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <Badge variant="default">{item.difficulty}</Badge>
                          <span className="text-ink-muted font-mono">
                            {item.answeredCount}/{item.totalQuestions} answered
                          </span>
                          {item.overallScore != null && (
                            <Badge variant="primary" className="font-mono">
                              {item.overallScore}/10
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-ink-muted">
                          {new Date(item.createdAt).toLocaleString()}
                        </p>
                        <div className="flex gap-2">
                          {!isCompleted && (
                            <Link to={`/interview/${item.id}`} className="flex-1">
                              <Button size="sm" variant="outline" className="w-full">
                                <Play className="w-3.5 h-3.5 mr-1" />
                                Resume
                              </Button>
                            </Link>
                          )}
                          <Link to={`/report/${item.id}`} className="flex-1">
                            <Button size="sm" className="w-full">
                              <ExternalLink className="w-3.5 h-3.5 mr-1" />
                              Report
                            </Button>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
