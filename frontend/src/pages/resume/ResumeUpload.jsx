import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  FileText,
  Upload,
  Save,
  Plus,
  Trash2,
  Loader2,
  ArrowRight,
  Eye,
  EyeOff,
  X,
  FileCheck2,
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
import { useToast } from '../../components/ui/toast.jsx';

const MAX_RESUME_SIZE_MB = 4;
const MAX_RESUME_SIZE_BYTES = MAX_RESUME_SIZE_MB * 1024 * 1024;

export default function ResumeUpload() {
  const { toast } = useToast();
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [resume, setResume] = useState(null);
  const [skillsText, setSkillsText] = useState('');
  const [certificationsText, setCertificationsText] = useState('');
  const [achievementsText, setAchievementsText] = useState('');
  const [showRawText, setShowRawText] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchResume();
  }, []);

  const populateForm = (data) => {
    setResume(data);
    setSkillsText((data?.skills || []).join(', '));
    setCertificationsText((data?.certifications || []).join('\n'));
    setAchievementsText((data?.achievements || []).join('\n'));
  };

  const fetchResume = async () => {
    try {
      const response = await axios.get('/api/resume');
      if (response.data?.resume) {
        populateForm(response.data.resume);
      }
    } catch (err) {
      console.error('Failed to fetch resume:', err);
    } finally {
      setLoading(false);
    }
  };

  const validateAndSelectFile = (selectedFile) => {
    if (!selectedFile) return;

    const lowerName = selectedFile.name.toLowerCase();
    const isValid =
      selectedFile.type === 'application/pdf' ||
      selectedFile.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      lowerName.endsWith('.pdf') ||
      lowerName.endsWith('.docx');

    if (!isValid) {
      setError('Only PDF and DOCX files are allowed');
      setFile(null);
      return;
    }

    if (selectedFile.size > MAX_RESUME_SIZE_BYTES) {
      setError(`Resume file must be ${MAX_RESUME_SIZE_MB}MB or smaller.`);
      setFile(null);
      return;
    }

    setFile(selectedFile);
    setError('');
    setMessage('');
  };

  const handleFileChange = (e) => {
    validateAndSelectFile(e.target.files?.[0]);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragging) setDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    validateAndSelectFile(e.dataTransfer?.files?.[0]);
  };

  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);
    setUploadProgress(0);
    setError('');
    setMessage('');

    try {
      const formData = new FormData();
      formData.append('resume', file);

      const response = await axios.post('/api/resume/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            setUploadProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
          }
        },
      });

      populateForm(response.data.resume);
      setFile(null);
      setMessage('Resume uploaded and analyzed! Review and edit the extracted information below.');
      toast({ title: 'Resume parsed', description: 'Extracted fields are ready for review.', variant: 'success' });
    } catch (err) {
      const errMsg =
        err.response?.status === 413
          ? `Resume file must be ${MAX_RESUME_SIZE_MB}MB or smaller.`
          : err.response?.data?.error || 'Upload failed';
      setError(errMsg);
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleSaveEdits = async () => {
    if (!resume) return;
    setSaving(true);
    setError('');
    setMessage('');

    try {
      const payload = {
        name: resume.name || '',
        email: resume.email || '',
        phone: resume.phone || '',
        skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        experience: resume.experience || [],
        education: resume.education || [],
        projects: resume.projects || [],
        certifications: certificationsText.split('\n').map((s) => s.trim()).filter(Boolean),
        achievements: achievementsText.split('\n').map((s) => s.trim()).filter(Boolean),
      };

      const response = await axios.put('/api/resume', payload);
      populateForm(response.data.resume);
      setMessage('Resume information saved.');
      toast({ title: 'Resume updated', description: 'Reviewed details saved to your profile.', variant: 'success' });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const updateArrayItem = (field, index, key, value) => {
    setResume((prev) => ({
      ...prev,
      [field]: prev[field].map((item, idx) => (idx === index ? { ...item, [key]: value } : item)),
    }));
  };

  const addArrayItem = (field, template) => {
    setResume((prev) => ({
      ...prev,
      [field]: [...(prev[field] || []), template],
    }));
  };

  const removeArrayItem = (field, index) => {
    setResume((prev) => ({
      ...prev,
      [field]: prev[field].filter((_, idx) => idx !== index),
    }));
  };

  return (
    <AppShell
      title="Resume Management"
      subtitle="Upload PDF or DOCX resumes and review extracted details"
      maxWidth="max-w-4xl"
      actions={
        resume && (
          <Link to="/github">
            <Button size="sm" variant="outline">
              Next: GitHub
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </Link>
        )
      }
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Upload Resume</CardTitle>
                <CardDescription>
                  PDF or DOCX format (max 4MB). Re-uploading updates your existing resume.
                </CardDescription>
              </div>
              <div className="flex items-center gap-1.5">
                <Badge variant="default">PDF</Badge>
                <Badge variant="default">DOCX</Badge>
                <Badge variant="primary">Max {MAX_RESUME_SIZE_MB}MB</Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                dragging
                  ? 'border-accent bg-accent/10'
                  : 'border-edge bg-surface-inset hover:border-edge-strong hover:bg-surface-elevated'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx"
                onChange={handleFileChange}
                className="hidden"
                id="resume-upload"
              />
              <div className="w-11 h-11 rounded-xl bg-accent/10 border border-accent/25 flex items-center justify-center mx-auto mb-3">
                {file ? (
                  <FileCheck2 className="w-5 h-5 text-emerald-500" />
                ) : (
                  <Upload className="w-5 h-5 text-accent" />
                )}
              </div>

              {file ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-ink">{file.name}</p>
                  <p className="text-xs text-ink-muted font-mono">
                    {(file.size / 1024).toFixed(1)} KB • Ready to extract
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-ink">
                    Drag and drop your resume here, or click to browse
                  </p>
                  <p className="text-xs text-ink-muted">
                    Preserves raw extracted text while structuring skills, education, experience &amp; projects
                  </p>
                </div>
              )}
            </div>

            {file && (
              <div className="flex items-center justify-between rounded-lg border border-edge bg-surface-inset px-3.5 py-2 text-xs">
                <span className="text-ink truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="text-ink-muted hover:text-rose-500 p-1"
                  aria-label="Clear selected file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {uploading && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-ink-muted">
                  <span>Uploading &amp; extracting resume...</span>
                  <span className="font-mono tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-edge overflow-hidden">
                  <div
                    className="h-full bg-accent transition-all duration-200"
                    style={{ width: `${Math.max(10, uploadProgress)}%` }}
                  />
                </div>
              </div>
            )}

            {error && <AlertBanner variant="error">{error}</AlertBanner>}
            {message && <AlertBanner variant="success">{message}</AlertBanner>}

            <div className="flex flex-wrap gap-2.5 justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                <FileText className="w-4 h-4 mr-2" />
                Choose File
              </Button>
              <Button onClick={handleUpload} disabled={!file || uploading}>
                {uploading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4 mr-2" />
                )}
                {uploading ? 'Analyzing...' : resume ? 'Upload & Replace Resume' : 'Upload Resume'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <CardSkeleton lines={5} />
        ) : (
          resume && (
            <Card>
              <CardHeader className="border-b border-edge">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>Extracted Resume Details</CardTitle>
                    <CardDescription>
                      Verify and edit extracted data before generating your candidate profile
                    </CardDescription>
                  </div>
                  <Badge variant="success">Extracted &amp; Stored</Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-6 space-y-6">
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="res-name">Full Name</Label>
                    <Input
                      id="res-name"
                      value={resume.name || ''}
                      onChange={(e) => setResume((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="Not detected"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="res-email">Email</Label>
                    <Input
                      id="res-email"
                      value={resume.email || ''}
                      onChange={(e) => setResume((prev) => ({ ...prev, email: e.target.value }))}
                      placeholder="Not detected"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="res-phone">Phone</Label>
                    <Input
                      id="res-phone"
                      value={resume.phone || ''}
                      onChange={(e) => setResume((prev) => ({ ...prev, phone: e.target.value }))}
                      placeholder="Not detected"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="res-skills">Technical &amp; Programming Skills (comma-separated)</Label>
                  <Textarea
                    id="res-skills"
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    className="h-20"
                    placeholder="JavaScript, Python, React, Node.js..."
                  />
                </div>

                {/* Experience */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Internships &amp; Work Experience</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        addArrayItem('experience', {
                          title: '',
                          company: '',
                          duration: '',
                          description: '',
                        })
                      }
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> Add Experience
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {(resume.experience || []).map((exp, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-edge bg-surface-inset p-3.5 space-y-2.5"
                      >
                        <div className="grid md:grid-cols-3 gap-2.5">
                          <Input
                            placeholder="Title"
                            value={exp.title || ''}
                            onChange={(e) => updateArrayItem('experience', idx, 'title', e.target.value)}
                          />
                          <Input
                            placeholder="Company"
                            value={exp.company || ''}
                            onChange={(e) => updateArrayItem('experience', idx, 'company', e.target.value)}
                          />
                          <div className="flex gap-1.5">
                            <Input
                              placeholder="Duration"
                              value={exp.duration || ''}
                              onChange={(e) =>
                                updateArrayItem('experience', idx, 'duration', e.target.value)
                              }
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeArrayItem('experience', idx)}
                              aria-label="Remove experience"
                            >
                              <Trash2 className="w-4 h-4 text-rose-500" />
                            </Button>
                          </div>
                        </div>
                        <Textarea
                          placeholder="Description"
                          value={exp.description || ''}
                          onChange={(e) =>
                            updateArrayItem('experience', idx, 'description', e.target.value)
                          }
                          className="min-h-[64px]"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Education */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Education</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        addArrayItem('education', {
                          institution: '',
                          degree: '',
                          field: '',
                          graduationYear: '',
                        })
                      }
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> Add Education
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {(resume.education || []).map((edu, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-edge bg-surface-inset p-3.5 grid md:grid-cols-4 gap-2.5 items-center"
                      >
                        <Input
                          placeholder="Degree"
                          value={edu.degree || ''}
                          onChange={(e) => updateArrayItem('education', idx, 'degree', e.target.value)}
                        />
                        <Input
                          placeholder="Institution"
                          value={edu.institution || ''}
                          onChange={(e) =>
                            updateArrayItem('education', idx, 'institution', e.target.value)
                          }
                        />
                        <Input
                          placeholder="Field"
                          value={edu.field || ''}
                          onChange={(e) => updateArrayItem('education', idx, 'field', e.target.value)}
                        />
                        <div className="flex gap-1.5">
                          <Input
                            placeholder="Year"
                            value={edu.graduationYear || ''}
                            onChange={(e) =>
                              updateArrayItem('education', idx, 'graduationYear', e.target.value)
                            }
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeArrayItem('education', idx)}
                            aria-label="Remove education"
                          >
                            <Trash2 className="w-4 h-4 text-rose-500" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Projects */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Projects</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        addArrayItem('projects', {
                          name: '',
                          description: '',
                          technologies: [],
                          duration: '',
                        })
                      }
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> Add Project
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {(resume.projects || []).map((proj, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-edge bg-surface-inset p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-col sm:flex-row gap-2">
                          <Input
                            placeholder="Project Name"
                            value={proj.name || ''}
                            onChange={(e) => updateArrayItem('projects', idx, 'name', e.target.value)}
                          />
                          <Input
                            placeholder="Technologies (comma-separated)"
                            value={Array.isArray(proj.technologies) ? proj.technologies.join(', ') : ''}
                            onChange={(e) =>
                              updateArrayItem(
                                'projects',
                                idx,
                                'technologies',
                                e.target.value
                                  .split(',')
                                  .map((t) => t.trim())
                                  .filter(Boolean)
                              )
                            }
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeArrayItem('projects', idx)}
                            aria-label="Remove project"
                            className="shrink-0"
                          >
                            <Trash2 className="w-4 h-4 text-rose-500" />
                          </Button>
                        </div>
                        <Textarea
                          placeholder="Project description"
                          value={proj.description || ''}
                          onChange={(e) =>
                            updateArrayItem('projects', idx, 'description', e.target.value)
                          }
                          className="min-h-[64px]"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="res-certs">Certifications (one per line)</Label>
                    <Textarea
                      id="res-certs"
                      value={certificationsText}
                      onChange={(e) => setCertificationsText(e.target.value)}
                      className="h-24"
                      placeholder="AWS Certified Developer..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="res-ach">Achievements (one per line)</Label>
                    <Textarea
                      id="res-ach"
                      value={achievementsText}
                      onChange={(e) => setAchievementsText(e.target.value)}
                      className="h-24"
                      placeholder="Hackathon winner..."
                    />
                  </div>
                </div>

                {resume.extractedText && (
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowRawText(!showRawText)}
                    >
                      {showRawText ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5 mr-1.5" />
                          Hide Original Extracted Text
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 mr-1.5" />
                          View Original Extracted Text
                        </>
                      )}
                    </Button>
                    {showRawText && (
                      <pre className="mt-2 p-3.5 bg-surface-inset border border-edge rounded-lg text-xs text-ink font-mono whitespace-pre-wrap max-h-60 overflow-y-auto">
                        {resume.extractedText}
                      </pre>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-3 justify-between pt-4 border-t border-edge">
                  <Button onClick={handleSaveEdits} disabled={saving}>
                    {saving ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4 mr-2" />
                    )}
                    {saving ? 'Saving...' : 'Save Reviewed Details'}
                  </Button>
                  <Link to="/github">
                    <Button variant="outline">
                      Next: Connect GitHub
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )
        )}
      </div>
    </AppShell>
  );
}
