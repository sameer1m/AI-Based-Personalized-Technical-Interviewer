import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  GitBranch,
  Code,
  Star,
  ExternalLink,
  Loader2,
  FileText,
  ArrowRight,
  GitFork,
  FolderOpen,
} from 'lucide-react';
import AppShell from '../../components/layout/AppShell.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import { AlertBanner } from '../../components/ui/alert.jsx';
import { EmptyState } from '../../components/ui/empty-state.jsx';
import { CardSkeleton } from '../../components/ui/skeleton.jsx';
import { useToast } from '../../components/ui/toast.jsx';

export default function GitHubConnect() {
  const { toast } = useToast();
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [repositories, setRepositories] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchExisting();
  }, []);

  const fetchExisting = async () => {
    try {
      const response = await axios.get('/api/github/analysis');
      if (response.data?.profile) {
        setProfile(response.data.profile);
        setUsername(response.data.profile.username || '');
        setRepositories(response.data.repositories || []);
      }
    } catch {
      // 404 expected when user has not connected GitHub yet
    } finally {
      setInitialLoading(false);
    }
  };

  const handleConnect = async (e) => {
    e?.preventDefault();
    if (!username.trim()) return;

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const response = await axios.post('/api/github/connect', { username: username.trim() });
      setProfile(response.data.profile);
      setRepositories(response.data.repositories || []);
      const msg = `Analyzed ${response.data.repositories?.length || 0} repositories for @${response.data.profile.username}`;
      setMessage(msg);
      toast({ title: 'GitHub synced', description: msg, variant: 'success' });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to connect GitHub');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      title="GitHub Integration"
      subtitle="Analyze public repositories, languages, READMEs, and dependencies"
      maxWidth="max-w-5xl"
      actions={
        profile && (
          <Link to="/profile">
            <Button size="sm" variant="outline">
              Next: Build Profile
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </Link>
        )
      }
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Connect Public GitHub Profile</CardTitle>
            <CardDescription>
              Extracts repository languages, topics, detected dependencies, root files, and README excerpts via GitHub REST API
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleConnect} className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="username">GitHub Username</Label>
                  <Input
                    id="username"
                    placeholder="octocat"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={loading || !username.trim()} className="sm:w-auto">
                  {loading ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <GitBranch className="w-4 h-4 mr-2" />
                  )}
                  {loading ? 'Analyzing...' : profile ? 'Re-analyze GitHub' : 'Connect GitHub'}
                </Button>
              </div>

              {error && <AlertBanner variant="error">{error}</AlertBanner>}
              {message && <AlertBanner variant="success">{message}</AlertBanner>}
            </form>
          </CardContent>
        </Card>

        {initialLoading ? (
          <CardSkeleton lines={4} />
        ) : profile ? (
          <div className="space-y-5">
            <Card>
              <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.username}
                      className="w-12 h-12 rounded-full border border-edge shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-surface-inset border border-edge flex items-center justify-center shrink-0">
                      <GitBranch className="w-5 h-5 text-accent" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-ink truncate">
                        @{profile.username}
                      </h2>
                      <Badge variant="primary">{repositories.length} repos analyzed</Badge>
                    </div>
                    {profile.bio && (
                      <p className="text-xs text-ink-muted mt-0.5 line-clamp-2">{profile.bio}</p>
                    )}
                  </div>
                </div>

                <Link to="/profile">
                  <Button variant="outline" size="sm">
                    Next: Build Profile
                    <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {repositories.length === 0 ? (
              <EmptyState
                icon={GitBranch}
                title="No public repositories found"
                description="Ensure the GitHub username has public repositories available to inspect."
              />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {repositories.map((repo) => {
                  const langs = repo.languages?.length
                    ? repo.languages
                    : repo.language
                      ? [repo.language]
                      : [];
                  return (
                    <Card key={repo.name} className="flex flex-col justify-between">
                      <CardContent className="p-5 space-y-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <a
                              href={repo.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-sm font-semibold text-accent hover:text-accent-hover hover:underline inline-flex items-center gap-1.5 truncate max-w-full"
                            >
                              <span className="truncate">{repo.name}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                            {repo.description && (
                              <p className="text-xs text-ink-muted mt-1 line-clamp-2 leading-relaxed">
                                {repo.description}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2.5 text-xs text-ink-muted shrink-0 font-mono tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Star className="w-3.5 h-3.5 text-amber-500" /> {repo.stars ?? 0}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <GitFork className="w-3.5 h-3.5 text-ink-subtle" /> {repo.forks ?? 0}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {langs.map((lang) => (
                            <Badge key={lang} variant="primary">
                              <Code className="w-3 h-3" /> {lang}
                            </Badge>
                          ))}
                          {(repo.topics || []).slice(0, 5).map((topic) => (
                            <Badge key={topic} variant="default">
                              #{topic}
                            </Badge>
                          ))}
                        </div>

                        {repo.dependencies?.length > 0 && (
                          <div className="text-xs text-ink-muted">
                            <span className="font-medium text-ink">Packages: </span>
                            <span className="font-mono text-[11px] text-ink-muted">
                              {repo.dependencies.slice(0, 8).join(', ')}
                              {repo.dependencies.length > 8 ? ` (+${repo.dependencies.length - 8})` : ''}
                            </span>
                          </div>
                        )}

                        {repo.files?.length > 0 && (
                          <div className="text-xs text-ink-subtle flex items-start gap-1.5">
                            <FolderOpen className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span className="truncate">
                              {repo.files.slice(0, 8).join(', ')}
                              {repo.files.length > 8 ? ` (+${repo.files.length - 8} more)` : ''}
                            </span>
                          </div>
                        )}

                        {repo.readme && (
                          <details className="text-xs text-ink-muted pt-1">
                            <summary className="cursor-pointer font-medium inline-flex items-center gap-1.5 text-ink hover:text-accent">
                              <FileText className="w-3.5 h-3.5 text-accent" /> README excerpt
                            </summary>
                            <pre className="mt-2 p-3 bg-surface-inset border border-edge rounded-lg font-mono text-[11px] text-ink whitespace-pre-wrap max-h-40 overflow-y-auto">
                              {repo.readme}
                            </pre>
                          </details>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <EmptyState
            icon={GitBranch}
            title="No GitHub profile connected yet"
            description="Enter your public GitHub username above to analyze repositories for personalized interview questions."
          />
        )}
      </div>
    </AppShell>
  );
}
