import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  RefreshCw,
  User,
  Code,
  Folder,
  Star,
  GitBranch,
  AlertTriangle,
  Save,
  Loader2,
  ArrowRight,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import AppShell from '../../components/layout/AppShell.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { Textarea } from '../../components/ui/textarea.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import { AlertBanner } from '../../components/ui/alert.jsx';
import { CardSkeleton } from '../../components/ui/skeleton.jsx';
import { EmptyState } from '../../components/ui/empty-state.jsx';
import { useToast } from '../../components/ui/toast.jsx';

export default function ProfileBuilder() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [hasResume, setHasResume] = useState(false);
  const [hasGithub, setHasGithub] = useState(false);
  const [profile, setProfile] = useState(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [languagesText, setLanguagesText] = useState('');
  const [frameworksText, setFrameworksText] = useState('');
  const [strengthsText, setStrengthsText] = useState('');
  const [skillGapsText, setSkillGapsText] = useState('');
  const [topicsText, setTopicsText] = useState('');

  useEffect(() => {
    loadProfile();
  }, []);

  const syncFormState = (prof) => {
    setProfile(prof);
    const cd = prof?.combinedData || {};
    setName(cd.personal?.name || '');
    setEmail(cd.personal?.email || '');
    setPhone(cd.personal?.phone || '');
    setSkillsText((cd.skills || []).join(', '));
    setLanguagesText((cd.languages || []).join(', '));
    setFrameworksText((cd.frameworksAndTools || []).join(', '));
    setStrengthsText((prof?.strengths || []).join('\n'));
    setSkillGapsText((prof?.skillGaps || []).join('\n'));
    setTopicsText((prof?.interviewTopics || []).join('\n'));
  };

  const loadProfile = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await axios.get('/api/profile');
      const { resume, github, profile: existingProfile } = response.data;
      setHasResume(Boolean(resume));
      setHasGithub(Boolean(github));

      if (existingProfile) {
        syncFormState(existingProfile);
      } else if (resume || github) {
        await handleGenerate({ silent: true });
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load candidate profile');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async ({ silent = false } = {}) => {
    setGenerating(true);
    setError('');
    setMessage('');
    try {
      const response = await axios.post('/api/profile/generate');
      syncFormState(response.data.profile);
      setMessage('Combined candidate profile generated from your resume and GitHub data.');
      if (!silent) {
        toast({ title: 'Profile generated', description: 'Combined resume and GitHub insights.', variant: 'success' });
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to generate profile');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    setError('');
    setMessage('');

    try {
      const splitComma = (txt) => txt.split(',').map((s) => s.trim()).filter(Boolean);
      const splitLines = (txt) => txt.split('\n').map((s) => s.trim()).filter(Boolean);

      const updatedCombined = {
        ...(profile.combinedData || {}),
        personal: {
          name: name.trim() || null,
          email: email.trim() || null,
          phone: phone.trim() || null,
        },
        skills: splitComma(skillsText),
        languages: splitComma(languagesText),
        frameworksAndTools: splitComma(frameworksText),
      };

      const response = await axios.post('/api/profile', {
        combinedData: updatedCombined,
        strengths: splitLines(strengthsText),
        skillGaps: splitLines(skillGapsText),
        interviewTopics: splitLines(topicsText),
      });

      syncFormState(response.data.profile);
      setMessage('Candidate profile saved! Your personalized interviews will use this profile.');
      toast({ title: 'Profile approved & saved', description: 'Ready for interview setup.', variant: 'success' });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const projects = profile?.combinedData?.projects || [];
  const experience = profile?.combinedData?.experience || [];
  const githubRepos = profile?.combinedData?.github?.repos || [];

  const parsedLanguages = languagesText.split(',').map((s) => s.trim()).filter(Boolean);
  const parsedFrameworks = frameworksText.split(',').map((s) => s.trim()).filter(Boolean);
  const parsedSkills = skillsText.split(',').map((s) => s.trim()).filter(Boolean);

  return (
    <AppShell
      title="Candidate Profile"
      subtitle="Unified evidence from your resume and GitHub repositories"
      maxWidth="max-w-5xl"
      actions={
        (hasResume || hasGithub) && (
          <Button variant="outline" size="sm" onClick={() => handleGenerate()} disabled={generating}>
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Generating...' : 'Regenerate'}
          </Button>
        )
      }
    >
      <div className="space-y-6">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-edge bg-surface p-4 flex items-center justify-between gap-3 shadow-card">
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${hasResume ? 'text-emerald-500' : 'text-amber-500'}`}
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink">Resume Source</p>
                <p className="text-xs text-ink-muted truncate">
                  {hasResume ? 'Uploaded & extracted' : 'Not uploaded yet'}
                </p>
              </div>
            </div>
            <Link to="/resume">
              <Button size="sm" variant="outline">
                {hasResume ? 'Review' : 'Upload'}
              </Button>
            </Link>
          </div>

          <div className="rounded-xl border border-edge bg-surface p-4 flex items-center justify-between gap-3 shadow-card">
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${hasGithub ? 'text-emerald-500' : 'text-amber-500'}`}
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink">GitHub Source</p>
                <p className="text-xs text-ink-muted truncate">
                  {hasGithub
                    ? `@${profile?.combinedData?.github?.username || 'Connected'}`
                    : 'Not connected yet'}
                </p>
              </div>
            </div>
            <Link to="/github">
              <Button size="sm" variant="outline">
                {hasGithub ? 'Re-analyze' : 'Connect'}
              </Button>
            </Link>
          </div>
        </div>

        {error && <AlertBanner variant="error">{error}</AlertBanner>}
        {message && <AlertBanner variant="success">{message}</AlertBanner>}

        {loading ? (
          <CardSkeleton lines={6} />
        ) : !hasResume && !hasGithub ? (
          <EmptyState
            icon={User}
            title="No Source Data Available"
            description="Upload your resume and/or connect your GitHub profile first to generate a personalized candidate profile."
            action={
              <div className="flex flex-wrap gap-2.5 justify-center">
                <Link to="/resume">
                  <Button size="sm">Upload Resume</Button>
                </Link>
                <Link to="/github">
                  <Button size="sm" variant="outline">Connect GitHub</Button>
                </Link>
              </div>
            }
          />
        ) : (
          profile && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-accent" /> Skill Map Summary
                  </CardTitle>
                  <CardDescription>
                    Grouped overview used to enforce strict skill-grounded interview questions
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="rounded-lg border border-edge bg-surface-inset p-3.5 space-y-2">
                      <p className="text-xs font-medium text-ink">Programming Languages</p>
                      <div className="flex flex-wrap gap-1.5">
                        {parsedLanguages.length > 0 ? (
                          parsedLanguages.map((l) => (
                            <Badge key={l} variant="primary">{l}</Badge>
                          ))
                        ) : (
                          <span className="text-xs text-ink-subtle">None listed</span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border border-edge bg-surface-inset p-3.5 space-y-2">
                      <p className="text-xs font-medium text-ink">Frameworks &amp; Tools</p>
                      <div className="flex flex-wrap gap-1.5">
                        {parsedFrameworks.length > 0 ? (
                          parsedFrameworks.map((f) => (
                            <Badge key={f} variant="indigo">{f}</Badge>
                          ))
                        ) : (
                          <span className="text-xs text-ink-subtle">None listed</span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border border-edge bg-surface-inset p-3.5 space-y-2">
                      <p className="text-xs font-medium text-ink">Core Skills &amp; Domains</p>
                      <div className="flex flex-wrap gap-1.5">
                        {parsedSkills.length > 0 ? (
                          parsedSkills.slice(0, 12).map((s) => (
                            <Badge key={s} variant="default">{s}</Badge>
                          ))
                        ) : (
                          <span className="text-xs text-ink-subtle">None listed</span>
                        )}
                        {parsedSkills.length > 12 && (
                          <Badge variant="default">+{parsedSkills.length - 12} more</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <User className="w-4 h-4 text-accent" /> Personal &amp; Technical Context
                  </CardTitle>
                  <CardDescription>
                    Edit fields directly before launching your interview session
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-name">Name</Label>
                      <Input id="prof-name" value={name} onChange={(e) => setName(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-email">Email</Label>
                      <Input id="prof-email" value={email} onChange={(e) => setEmail(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-phone">Phone</Label>
                      <Input id="prof-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="prof-skills">Combined Technical Skills (comma-separated)</Label>
                    <Textarea
                      id="prof-skills"
                      value={skillsText}
                      onChange={(e) => setSkillsText(e.target.value)}
                      className="h-20"
                    />
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-langs">Programming Languages (comma-separated)</Label>
                      <Input
                        id="prof-langs"
                        value={languagesText}
                        onChange={(e) => setLanguagesText(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-frameworks">Frameworks &amp; Tools (comma-separated)</Label>
                      <Input
                        id="prof-frameworks"
                        value={frameworksText}
                        onChange={(e) => setFrameworksText(e.target.value)}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Folder className="w-4 h-4 text-accent" /> Resume Projects &amp; Experience
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {projects.length === 0 && experience.length === 0 ? (
                      <p className="text-xs text-ink-subtle">
                        No resume projects or experience extracted.
                      </p>
                    ) : (
                      <>
                        {projects.map((p, idx) => (
                          <div
                            key={`p-${idx}`}
                            className="rounded-lg border border-edge bg-surface-inset p-3"
                          >
                            <p className="font-medium text-ink">{p.name}</p>
                            {p.description && (
                              <p className="text-ink-muted text-xs mt-1 leading-relaxed">
                                {p.description}
                              </p>
                            )}
                            {p.technologies?.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-2">
                                {p.technologies.map((t) => (
                                  <Badge key={t} variant="primary">{t}</Badge>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                        {experience.map((e, idx) => (
                          <div
                            key={`e-${idx}`}
                            className="rounded-lg border border-edge bg-surface-inset p-3"
                          >
                            <p className="font-medium text-ink">
                              {e.title}
                              {e.company ? ` @ ${e.company}` : ''}
                            </p>
                            {e.duration && <p className="text-xs text-ink-subtle mt-0.5">{e.duration}</p>}
                            {e.description && (
                              <p className="text-ink-muted text-xs mt-1 leading-relaxed">
                                {e.description}
                              </p>
                            )}
                          </div>
                        ))}
                      </>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <GitBranch className="w-4 h-4 text-accent-secondary" /> GitHub Repositories ({githubRepos.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {githubRepos.length === 0 ? (
                      <p className="text-xs text-ink-subtle">No GitHub repositories analyzed.</p>
                    ) : (
                      githubRepos.map((repo, idx) => (
                        <div
                          key={`g-${idx}`}
                          className="rounded-lg border border-edge bg-surface-inset p-3"
                        >
                          <div className="flex justify-between items-center gap-2">
                            <span className="font-medium text-ink truncate">{repo.name}</span>
                            <Badge variant="default">
                              {(repo.languages?.length
                                ? repo.languages.slice(0, 2).join(', ')
                                : repo.language) || 'Code'}
                            </Badge>
                          </div>
                          {repo.description && (
                            <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                              {repo.description}
                            </p>
                          )}
                          {repo.dependencies?.length > 0 && (
                            <p className="text-[11px] font-mono text-accent mt-1.5">
                              Packages: {repo.dependencies.slice(0, 6).join(', ')}
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Star className="w-4 h-4 text-amber-500" /> Strengths, Skill Gaps &amp; Interview Topics
                  </CardTitle>
                  <CardDescription>
                    One item per line. Edit to tailor your upcoming interview focus.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-strengths">Identified Strengths</Label>
                    <Textarea
                      id="prof-strengths"
                      value={strengthsText}
                      onChange={(e) => setStrengthsText(e.target.value)}
                      className="h-24"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-gaps" className="inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Potential Skill Gaps
                    </Label>
                    <Textarea
                      id="prof-gaps"
                      value={skillGapsText}
                      onChange={(e) => setSkillGapsText(e.target.value)}
                      className="h-24"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-topics" className="inline-flex items-center gap-1.5">
                      <Code className="w-3.5 h-3.5 text-accent" /> Interview Topics
                    </Label>
                    <Textarea
                      id="prof-topics"
                      value={topicsText}
                      onChange={(e) => setTopicsText(e.target.value)}
                      className="h-28"
                    />
                  </div>
                </CardContent>
              </Card>

              <div className="flex flex-wrap gap-3 justify-between pt-1">
                <Button onClick={handleSave} disabled={saving}>
                  {saving ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  {saving ? 'Saving...' : 'Save & Approve Profile'}
                </Button>
                <Link to="/interview/setup">
                  <Button variant="outline">
                    Proceed to Interview Setup
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </div>
            </>
          )
        )}
      </div>
    </AppShell>
  );
}
