import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/Navbar.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { FileText, Upload, Check, X, Save, Plus, Trash2, Loader2 } from 'lucide-react';
import axios from 'axios';

const MAX_RESUME_SIZE_MB = 4;
const MAX_RESUME_SIZE_BYTES = MAX_RESUME_SIZE_MB * 1024 * 1024;

export default function ResumeUpload() {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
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

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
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
  };

  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);
    setError('');
    setMessage('');

    try {
      const formData = new FormData();
      formData.append('resume', file);

      const response = await axios.post('/api/resume/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      populateForm(response.data.resume);
      setFile(null);
      setMessage('Resume uploaded and analyzed! Review and edit the extracted information below.');
    } catch (err) {
      if (err.response?.status === 413) {
        setError(`Resume file must be ${MAX_RESUME_SIZE_MB}MB or smaller.`);
      } else {
        setError(err.response?.data?.error || 'Upload failed');
      }
    } finally {
      setUploading(false);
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
        skills: skillsText.split(',').map(s => s.trim()).filter(Boolean),
        experience: resume.experience || [],
        education: resume.education || [],
        projects: resume.projects || [],
        certifications: certificationsText.split('\n').map(s => s.trim()).filter(Boolean),
        achievements: achievementsText.split('\n').map(s => s.trim()).filter(Boolean)
      };

      const response = await axios.put('/api/resume', payload);
      populateForm(response.data.resume);
      setMessage('Resume information saved.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const updateArrayItem = (field, index, key, value) => {
    setResume(prev => ({
      ...prev,
      [field]: prev[field].map((item, idx) => (idx === index ? { ...item, [key]: value } : item))
    }));
  };

  const addArrayItem = (field, template) => {
    setResume(prev => ({
      ...prev,
      [field]: [...(prev[field] || []), template]
    }));
  };

  const removeArrayItem = (field, index) => {
    setResume(prev => ({
      ...prev,
      [field]: prev[field].filter((_, idx) => idx !== index)
    }));
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <section className="py-12 px-4">
        <div className="max-w-3xl mx-auto space-y-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Upload Your Resume
            </h1>
            <p className="text-lg text-gray-600">
              Upload your resume in PDF or DOCX format and review the extracted details
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Resume File</CardTitle>
              <CardDescription>PDF or DOCX format (max 4MB). Re-uploading replaces your previous file.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center mb-4 hover:border-primary-400 transition-colors">
                <FileText className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                <p className="text-gray-600 mb-3">
                  {file ? file.name : 'Choose a PDF or DOCX resume file'}
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx"
                  onChange={handleFileChange}
                  className="hidden"
                  id="resume-upload"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Choose File
                </Button>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded mb-4 text-sm">
                  {error}
                </div>
              )}

              {message && (
                <div className="bg-green-50 border border-green-200 text-green-700 p-3 rounded mb-4 text-sm flex items-center">
                  <Check className="w-4 h-4 mr-2 shrink-0" />
                  {message}
                </div>
              )}

              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => window.history.back()}>
                  <X className="w-4 h-4 mr-2" />
                  Back
                </Button>
                <Button onClick={handleUpload} disabled={!file || uploading}>
                  {uploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  {uploading ? 'Analyzing...' : (resume ? 'Upload & Replace Resume' : 'Upload Resume')}
                </Button>
              </div>
            </CardContent>
          </Card>

          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary-600" />
            </div>
          ) : resume && (
            <Card>
              <CardHeader>
                <CardTitle>Extracted Resume Details</CardTitle>
                <CardDescription>Review and correct any details before connecting GitHub or generating your profile</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="res-name">Full Name</Label>
                    <Input
                      id="res-name"
                      value={resume.name || ''}
                      onChange={(e) => setResume(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Not detected"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="res-email">Email</Label>
                    <Input
                      id="res-email"
                      value={resume.email || ''}
                      onChange={(e) => setResume(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="Not detected"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="res-phone">Phone</Label>
                    <Input
                      id="res-phone"
                      value={resume.phone || ''}
                      onChange={(e) => setResume(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="Not detected"
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="res-skills">Technical & Programming Skills (comma-separated)</Label>
                  <textarea
                    id="res-skills"
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    className="mt-1 w-full h-20 px-3 py-2 border rounded-md text-sm"
                    placeholder="JavaScript, Python, React, Node.js..."
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Internships & Work Experience</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addArrayItem('experience', { title: '', company: '', duration: '', description: '' })}
                    >
                      <Plus className="w-4 h-4 mr-1" /> Add
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {(resume.experience || []).map((exp, idx) => (
                      <div key={idx} className="border rounded-md p-3 space-y-2">
                        <div className="grid md:grid-cols-3 gap-2">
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
                          <div className="flex gap-1">
                            <Input
                              placeholder="Duration"
                              value={exp.duration || ''}
                              onChange={(e) => updateArrayItem('experience', idx, 'duration', e.target.value)}
                            />
                            <Button type="button" variant="ghost" size="sm" onClick={() => removeArrayItem('experience', idx)}>
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>
                        </div>
                        <textarea
                          placeholder="Description"
                          value={exp.description || ''}
                          onChange={(e) => updateArrayItem('experience', idx, 'description', e.target.value)}
                          className="w-full h-16 px-3 py-2 border rounded-md text-sm"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Education</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addArrayItem('education', { institution: '', degree: '', field: '', graduationYear: '' })}
                    >
                      <Plus className="w-4 h-4 mr-1" /> Add
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {(resume.education || []).map((edu, idx) => (
                      <div key={idx} className="border rounded-md p-3 grid md:grid-cols-4 gap-2 items-center">
                        <Input
                          placeholder="Degree"
                          value={edu.degree || ''}
                          onChange={(e) => updateArrayItem('education', idx, 'degree', e.target.value)}
                        />
                        <Input
                          placeholder="Institution"
                          value={edu.institution || ''}
                          onChange={(e) => updateArrayItem('education', idx, 'institution', e.target.value)}
                        />
                        <Input
                          placeholder="Field"
                          value={edu.field || ''}
                          onChange={(e) => updateArrayItem('education', idx, 'field', e.target.value)}
                        />
                        <div className="flex gap-1">
                          <Input
                            placeholder="Year"
                            value={edu.graduationYear || ''}
                            onChange={(e) => updateArrayItem('education', idx, 'graduationYear', e.target.value)}
                          />
                          <Button type="button" variant="ghost" size="sm" onClick={() => removeArrayItem('education', idx)}>
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Projects</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addArrayItem('projects', { name: '', description: '', technologies: [], duration: '' })}
                    >
                      <Plus className="w-4 h-4 mr-1" /> Add
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {(resume.projects || []).map((proj, idx) => (
                      <div key={idx} className="border rounded-md p-3 space-y-2">
                        <div className="flex gap-2">
                          <Input
                            placeholder="Project Name"
                            value={proj.name || ''}
                            onChange={(e) => updateArrayItem('projects', idx, 'name', e.target.value)}
                          />
                          <Input
                            placeholder="Technologies (comma-separated)"
                            value={Array.isArray(proj.technologies) ? proj.technologies.join(', ') : ''}
                            onChange={(e) => updateArrayItem(
                              'projects',
                              idx,
                              'technologies',
                              e.target.value.split(',').map(t => t.trim()).filter(Boolean)
                            )}
                          />
                          <Button type="button" variant="ghost" size="sm" onClick={() => removeArrayItem('projects', idx)}>
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                        <textarea
                          placeholder="Project description"
                          value={proj.description || ''}
                          onChange={(e) => updateArrayItem('projects', idx, 'description', e.target.value)}
                          className="w-full h-16 px-3 py-2 border rounded-md text-sm"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="res-certs">Certifications (one per line)</Label>
                    <textarea
                      id="res-certs"
                      value={certificationsText}
                      onChange={(e) => setCertificationsText(e.target.value)}
                      className="mt-1 w-full h-24 px-3 py-2 border rounded-md text-sm"
                      placeholder="AWS Certified Developer..."
                    />
                  </div>
                  <div>
                    <Label htmlFor="res-ach">Achievements (one per line)</Label>
                    <textarea
                      id="res-ach"
                      value={achievementsText}
                      onChange={(e) => setAchievementsText(e.target.value)}
                      className="mt-1 w-full h-24 px-3 py-2 border rounded-md text-sm"
                      placeholder="Hackathon winner..."
                    />
                  </div>
                </div>

                {resume.extractedText && (
                  <div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowRawText(!showRawText)}
                    >
                      {showRawText ? 'Hide Original Extracted Text' : 'View Original Extracted Text'}
                    </Button>
                    {showRawText && (
                      <pre className="mt-2 p-3 bg-gray-100 rounded text-xs whitespace-pre-wrap max-h-60 overflow-y-auto">
                        {resume.extractedText}
                      </pre>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-3 justify-between pt-2 border-t">
                  <Button onClick={handleSaveEdits} disabled={saving}>
                    <Save className="w-4 h-4 mr-2" />
                    {saving ? 'Saving...' : 'Save Reviewed Details'}
                  </Button>
                  <div className="flex gap-2">
                    <Link to="/github">
                      <Button variant="outline">Next: Connect GitHub</Button>
                    </Link>
                    <Link to="/profile">
                      <Button variant="outline">Go to Profile</Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </section>
    </div>
  );
}
