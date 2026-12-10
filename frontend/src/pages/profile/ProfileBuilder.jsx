import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/Navbar.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { Check, RefreshCw, User, Code, Folder, Star, GitBranch, AlertTriangle, Save, Loader2, ArrowRight } from 'lucide-react';
import axios from 'axios';

export default function ProfileBuilder() {
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [hasResume, setHasResume] = useState(false);
  const [hasGithub, setHasGithub] = useState(false);
  const [profile, setProfile] = useState(null);

  // Editable fields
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
        await handleGenerate();
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load candidate profile');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    setMessage('');
    try {
      const response = await axios.post('/api/profile/generate');
      syncFormState(response.data.profile);
      setMessage('Combined candidate profile generated from your resume and GitHub data.');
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
      const splitComma = (txt) => txt.split(',').map(s => s.trim()).filter(Boolean);
      const splitLines = (txt) => txt.split('\n').map(s => s.trim()).filter(Boolean);

      const updatedCombined = {
        ...(profile.combinedData || {}),
        personal: {
          name: name.trim() || null,
          email: email.trim() || null,
          phone: phone.trim() || null
        },
        skills: splitComma(skillsText),
        languages: splitComma(languagesText),
        frameworksAndTools: splitComma(frameworksText)
      };

      const response = await axios.post('/api/profile', {
        combinedData: updatedCombined,
        strengths: splitLines(strengthsText),
        skillGaps: splitLines(skillGapsText),
        interviewTopics: splitLines(topicsText)
      });

      syncFormState(response.data.profile);
      setMessage('Candidate profile saved! Your personalized interviews will use this profile.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const projects = profile?.combinedData?.projects || [];
  const experience = profile?.combinedData?.experience || [];
  const githubRepos = profile?.combinedData?.github?.repos || [];

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <section className="py-12 px-4">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                Candidate Profile
              </h1>
              <p className="text-lg text-gray-600">
                Combined insights from your resume and GitHub repositories
              </p>
            </div>
            {(hasResume || hasGithub) && (
              <Button variant="outline" onClick={handleGenerate} disabled={generating}>
                <RefreshCw className={`w-4 h-4 mr-2 ${generating ? 'animate-spin' : ''}`} />
                {generating ? 'Generating...' : 'Regenerate from Sources'}
              </Button>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className={`p-4 rounded-lg border ${hasResume ? 'bg-green-50 border-green-200' : 'bg-yellow-50 border-yellow-200'}`}>
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm">
                  Resume: {hasResume ? 'Uploaded & Extracted' : 'Not uploaded yet'}
                </span>
                <Link to="/resume" className="text-xs underline text-primary-700">
                  {hasResume ? 'Review / Update' : 'Upload Resume'}
                </Link>
              </div>
            </div>
            <div className={`p-4 rounded-lg border ${hasGithub ? 'bg-green-50 border-green-200' : 'bg-yellow-50 border-yellow-200'}`}>
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm">
                  GitHub: {hasGithub ? `@${profile?.combinedData?.github?.username || 'Connected'}` : 'Not connected yet'}
                </span>
                <Link to="/github" className="text-xs underline text-primary-700">
                  {hasGithub ? 'Re-analyze' : 'Connect GitHub'}
                </Link>
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded text-sm">
              {error}
            </div>
          )}

          {message && (
            <div className="bg-green-50 border border-green-200 text-green-700 p-3 rounded text-sm flex items-center">
              <Check className="w-4 h-4 mr-2 shrink-0" />
              {message}
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
            </div>
          ) : !hasResume && !hasGithub ? (
            <Card>
              <CardHeader>
                <CardTitle>No Source Data Available</CardTitle>
                <CardDescription>
                  Upload your resume and/or connect your GitHub profile first to generate a personalized candidate profile.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex gap-3">
                <Link to="/resume"><Button>Upload Resume</Button></Link>
                <Link to="/github"><Button variant="outline">Connect GitHub</Button></Link>
              </CardContent>
            </Card>
          ) : profile && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <User className="w-5 h-5" /> Personal & Technical Context
                  </CardTitle>
                  <CardDescription>Review and edit your combined profile before starting an interview</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid md:grid-cols-3 gap-4">
                    <div>
                      <Label htmlFor="prof-name">Name</Label>
                      <Input id="prof-name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="prof-email">Email</Label>
                      <Input id="prof-email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="prof-phone">Phone</Label>
                      <Input id="prof-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1" />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="prof-skills">Combined Technical Skills (comma-separated)</Label>
                    <textarea
                      id="prof-skills"
                      value={skillsText}
                      onChange={(e) => setSkillsText(e.target.value)}
                      className="mt-1 w-full h-20 px-3 py-2 border rounded-md text-sm"
                    />
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="prof-langs">Programming Languages (comma-separated)</Label>
                      <Input
                        id="prof-langs"
                        value={languagesText}
                        onChange={(e) => setLanguagesText(e.target.value)}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="prof-frameworks">Frameworks & Tools (comma-separated)</Label>
                      <Input
                        id="prof-frameworks"
                        value={frameworksText}
                        onChange={(e) => setFrameworksText(e.target.value)}
                        className="mt-1"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Folder className="w-5 h-5" /> Resume Projects & Experience
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {projects.length === 0 && experience.length === 0 ? (
                      <p className="text-gray-500">No resume projects or experience extracted.</p>
                    ) : (
                      <>
                        {projects.map((p, idx) => (
                          <div key={`p-${idx}`} className="border rounded p-2.5">
                            <p className="font-medium text-gray-900">{p.name}</p>
                            {p.description && <p className="text-gray-600 text-xs mt-1">{p.description}</p>}
                            {p.technologies?.length > 0 && (
                              <p className="text-xs text-primary-700 mt-1">{p.technologies.join(', ')}</p>
                            )}
                          </div>
                        ))}
                        {experience.map((e, idx) => (
                          <div key={`e-${idx}`} className="border rounded p-2.5 bg-gray-50">
                            <p className="font-medium text-gray-900">{e.title}{e.company ? ` @ ${e.company}` : ''}</p>
                            {e.duration && <p className="text-xs text-gray-500">{e.duration}</p>}
                            {e.description && <p className="text-gray-600 text-xs mt-1">{e.description}</p>}
                          </div>
                        ))}
                      </>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <GitBranch className="w-5 h-5" /> GitHub Repositories ({githubRepos.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {githubRepos.length === 0 ? (
                      <p className="text-gray-500">No GitHub repositories analyzed.</p>
                    ) : (
                      githubRepos.map((repo, idx) => (
                        <div key={`g-${idx}`} className="border rounded p-2.5">
                          <div className="flex justify-between items-center">
                            <span className="font-medium text-gray-900">{repo.name}</span>
                            <span className="text-xs text-gray-500">
                              {(repo.languages?.length ? repo.languages.slice(0, 2).join(', ') : repo.language) || 'Code'}
                            </span>
                          </div>
                          {repo.description && <p className="text-xs text-gray-600 mt-1">{repo.description}</p>}
                          {repo.dependencies?.length > 0 && (
                            <p className="text-xs text-blue-700 mt-1">Packages: {repo.dependencies.slice(0, 6).join(', ')}</p>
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
                    <Star className="w-5 h-5" /> Strengths, Skill Gaps & Interview Topics
                  </CardTitle>
                  <CardDescription>One item per line. Edit to tailor your upcoming interview focus.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="prof-strengths">Identified Strengths</Label>
                    <textarea
                      id="prof-strengths"
                      value={strengthsText}
                      onChange={(e) => setStrengthsText(e.target.value)}
                      className="mt-1 w-full h-24 px-3 py-2 border rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="prof-gaps" className="flex items-center gap-1">
                      <AlertTriangle className="w-4 h-4 text-amber-600" /> Potential Skill Gaps
                    </Label>
                    <textarea
                      id="prof-gaps"
                      value={skillGapsText}
                      onChange={(e) => setSkillGapsText(e.target.value)}
                      className="mt-1 w-full h-24 px-3 py-2 border rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="prof-topics" className="flex items-center gap-1">
                      <Code className="w-4 h-4 text-primary-600" /> Interview Topics
                    </Label>
                    <textarea
                      id="prof-topics"
                      value={topicsText}
                      onChange={(e) => setTopicsText(e.target.value)}
                      className="mt-1 w-full h-28 px-3 py-2 border rounded-md text-sm"
                    />
                  </div>
                </CardContent>
              </Card>

              <div className="flex flex-wrap gap-3 justify-between">
                <Button onClick={handleSave} disabled={saving}>
                  <Save className="w-4 h-4 mr-2" />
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
          )}
        </div>
      </section>
    </div>
  );
}
