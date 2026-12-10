import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/Navbar.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { GitBranch, Check, X, Code, Star, ExternalLink, Loader2, FileText } from 'lucide-react';
import axios from 'axios';

export default function GitHubConnect() {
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
    } catch (err) {
      // 404 is expected if user has not connected GitHub yet
    } finally {
      setInitialLoading(false);
    }
  };

  const handleConnect = async () => {
    if (!username.trim()) return;

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const response = await axios.post('/api/github/connect', { username: username.trim() });
      setProfile(response.data.profile);
      setRepositories(response.data.repositories || []);
      setMessage(`Analyzed ${response.data.repositories?.length || 0} repositories for @${response.data.profile.username}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to connect GitHub');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <section className="py-12 px-4">
        <div className="max-w-3xl mx-auto space-y-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Connect Your GitHub
            </h1>
            <p className="text-lg text-gray-600">
              Analyze your public repositories, languages, READMEs, and project files
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>GitHub Username</CardTitle>
              <CardDescription>Enter your public GitHub username to analyze your repositories</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="username">Username</Label>
                  <Input
                    id="username"
                    placeholder="octocat"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="mt-1"
                  />
                </div>

                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded text-sm">
                    {error}
                  </div>
                )}

                {message && (
                  <div className="bg-green-50 border border-green-200 text-green-700 p-3 rounded text-sm flex items-center">
                    <Check className="w-5 h-5 mr-2 shrink-0" />
                    {message}
                  </div>
                )}

                <div className="flex gap-3 justify-end">
                  <Button variant="outline" onClick={() => window.history.back()}>
                    <X className="w-4 h-4 mr-2" />
                    Back
                  </Button>
                  <Button onClick={handleConnect} disabled={loading || !username.trim()}>
                    {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <GitBranch className="w-4 h-4 mr-2" />}
                    {loading ? 'Analyzing...' : (profile ? 'Re-analyze GitHub' : 'Connect GitHub')}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {initialLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary-600" />
            </div>
          ) : profile && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {profile.avatarUrl && (
                      <img src={profile.avatarUrl} alt={profile.username} className="w-12 h-12 rounded-full border" />
                    )}
                    <div>
                      <CardTitle>@{profile.username}</CardTitle>
                      {profile.bio && <CardDescription>{profile.bio}</CardDescription>}
                    </div>
                  </div>
                  <Link to="/profile">
                    <Button variant="outline">Next: Build Profile</Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                <h3 className="font-medium text-gray-900 mb-3">
                  Analyzed Repositories ({repositories.length})
                </h3>
                {repositories.length === 0 ? (
                  <p className="text-sm text-gray-600">No public repositories found.</p>
                ) : (
                  <div className="space-y-4">
                    {repositories.map((repo) => (
                      <div key={repo.name} className="border rounded-lg p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <a
                              href={repo.url}
                              target="_blank"
                              rel="noreferrer"
                              className="font-semibold text-primary-700 hover:underline inline-flex items-center gap-1"
                            >
                              {repo.name}
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                            {repo.description && (
                              <p className="text-sm text-gray-600 mt-0.5">{repo.description}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-xs text-gray-500 shrink-0">
                            <span className="inline-flex items-center gap-1">
                              <Star className="w-3.5 h-3.5" /> {repo.stars ?? 0}
                            </span>
                            <span>Forks: {repo.forks ?? 0}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {(repo.languages?.length ? repo.languages : (repo.language ? [repo.language] : [])).map((lang) => (
                            <span key={lang} className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs rounded inline-flex items-center gap-1">
                              <Code className="w-3 h-3" /> {lang}
                            </span>
                          ))}
                          {(repo.topics || []).map((topic) => (
                            <span key={topic} className="px-2 py-0.5 bg-gray-100 text-gray-700 text-xs rounded">
                              #{topic}
                            </span>
                          ))}
                        </div>

                        {repo.dependencies?.length > 0 && (
                          <p className="text-xs text-gray-600">
                            <span className="font-medium">Detected packages:</span> {repo.dependencies.join(', ')}
                          </p>
                        )}

                        {repo.files?.length > 0 && (
                          <p className="text-xs text-gray-500">
                            <span className="font-medium">Files:</span> {repo.files.slice(0, 10).join(', ')}
                            {repo.files.length > 10 ? ` (+${repo.files.length - 10} more)` : ''}
                          </p>
                        )}

                        {repo.readme && (
                          <details className="text-xs text-gray-600">
                            <summary className="cursor-pointer font-medium inline-flex items-center gap-1 text-gray-700">
                              <FileText className="w-3.5 h-3.5" /> README excerpt
                            </summary>
                            <pre className="mt-2 p-2 bg-gray-50 rounded whitespace-pre-wrap max-h-40 overflow-y-auto">
                              {repo.readme}
                            </pre>
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </section>
    </div>
  );
}
