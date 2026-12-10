import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/Navbar.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { RadioGroup, RadioItem } from '../../components/ui/radio-group.jsx';
import { Check, AlertCircle } from 'lucide-react';
import axios from 'axios';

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
        jobDescription
      });

      navigate(`/interview/${response.data.interviewId}?mode=${interactionMode}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to start interview');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <section className="py-12 px-4">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Interview Setup
          </h1>
          <p className="text-lg text-gray-600 mb-8">
            Configure your personalized interview
          </p>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Interview Type</CardTitle>
                <CardDescription>Choose the type of interview</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <label className="flex items-center space-x-3 cursor-pointer">
                    <input
                      type="radio"
                      name="type"
                      value="HR"
                      checked={type === 'HR'}
                      onChange={() => setType('HR')}
                      className="h-4 w-4"
                    />
                    <span className="text-sm text-gray-700">HR Interview - Cultural fit, motivation, teamwork & leadership (no technical questions)</span>
                  </label>
                  <label className="flex items-center space-x-3 cursor-pointer">
                    <input
                      type="radio"
                      name="type"
                      value="TECHNICAL"
                      checked={type === 'TECHNICAL'}
                      onChange={() => setType('TECHNICAL')}
                      className="h-4 w-4"
                    />
                    <span className="text-sm text-gray-700">Technical Interview - Declared skill fundamentals, problem-solving & projects</span>
                  </label>
                  <label className="flex items-center space-x-3 cursor-pointer">
                    <input
                      type="radio"
                      name="type"
                      value="COMPLETE"
                      checked={type === 'COMPLETE'}
                      onChange={() => setType('COMPLETE')}
                      className="h-4 w-4"
                    />
                    <span className="text-sm text-gray-700">Complete Interview - Balanced HR behavioral & technical evaluation</span>
                  </label>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Difficulty Level</CardTitle>
                <CardDescription>Choose the interview difficulty</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <label className="flex items-center space-x-3 cursor-pointer">
                    <input
                      type="radio"
                      name="difficulty"
                      value="BEGINNER"
                      checked={difficulty === 'BEGINNER'}
                      onChange={() => setDifficulty('BEGINNER')}
                      className="h-4 w-4"
                    />
                    <span className="text-sm text-gray-700">Beginner - Core fundamentals, motivation & starter project walkthroughs</span>
                  </label>
                  <label className="flex items-center space-x-3 cursor-pointer">
                    <input
                      type="radio"
                      name="difficulty"
                      value="INTERMEDIATE"
                      checked={difficulty === 'INTERMEDIATE'}
                      onChange={() => setDifficulty('INTERMEDIATE')}
                      className="h-4 w-4"
                    />
                    <span className="text-sm text-gray-700">Intermediate - Practical application, STAR behavioral & project decisions</span>
                  </label>
                  <label className="flex items-center space-x-3 cursor-pointer">
                    <input
                      type="radio"
                      name="difficulty"
                      value="ADVANCED"
                      checked={difficulty === 'ADVANCED'}
                      onChange={() => setDifficulty('ADVANCED')}
                      className="h-4 w-4"
                    />
                    <span className="text-sm text-gray-700">Advanced - Deep technical trade-offs, optimization & senior leadership scenarios</span>
                  </label>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Interview Configuration</CardTitle>
                <CardDescription>Adjust settings for your interview</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="duration">Duration (minutes)</Label>
                      <Input
                        id="duration"
                        type="number"
                        value={duration}
                        onChange={(e) => setDuration(e.target.value)}
                        className="mt-1"
                        min="10"
                        max="120"
                      />
                    </div>
                    <div>
                      <Label htmlFor="num-questions">Number of Core Questions</Label>
                      <Input
                        id="num-questions"
                        type="number"
                        value={numQuestions}
                        onChange={(e) => setNumQuestions(e.target.value)}
                        className="mt-1"
                        min="1"
                        max="12"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="job-desc">Target Job Description (optional)</Label>
                    <textarea
                      id="job-desc"
                      value={jobDescription}
                      onChange={(e) => setJobDescription(e.target.value)}
                      className="mt-1 w-full h-32 px-3 py-2 border rounded-md"
                      placeholder="Paste a job description to tailor questions..."
                    />
                  </div>

                  <div>
                    <Label className="block mb-2">Interaction Mode</Label>
                    <div className="space-y-2">
                      <label className="flex items-center space-x-3 cursor-pointer">
                        <input
                          type="radio"
                          name="interactionMode"
                          value="voice"
                          checked={interactionMode === 'voice'}
                          onChange={() => setInteractionMode('voice')}
                          className="h-4 w-4"
                        />
                        <span className="text-sm text-gray-700">Interactive Voice Conversation (hands-free AI speech + mic, with live text fallback)</span>
                      </label>
                      <label className="flex items-center space-x-3 cursor-pointer">
                        <input
                          type="radio"
                          name="interactionMode"
                          value="text"
                          checked={interactionMode === 'text'}
                          onChange={() => setInteractionMode('text')}
                          className="h-4 w-4"
                        />
                        <span className="text-sm text-gray-700">Text Interview (type responses manually)</span>
                      </label>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded flex items-center">
                <AlertCircle className="w-5 h-5 mr-2" />
                {error}
              </div>
            )}

            <div className="flex gap-3 justify-end">
              <Button variant="outline" onClick={() => navigate(-1)}>
                Cancel
              </Button>
              <Button onClick={handleStart} disabled={loading}>
                {loading ? 'Starting...' : 'Start Interview'}
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}