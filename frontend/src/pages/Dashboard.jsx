import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card.jsx';
import { Button } from '../components/ui/button.jsx';
import { Link } from 'react-router-dom';
import { FileText, GitBranch, User, BarChart3, Loader2, ExternalLink, Play } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.jsx';
import axios from 'axios';

export default function Dashboard() {
  const { user } = useAuth();
  const [interviews, setInterviews] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState('');

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    setLoadingHistory(true);
    setHistoryError('');
    try {
      const response = await axios.get('/api/interview');
      setInterviews(response.data.interviews || []);
    } catch (err) {
      setHistoryError(err.response?.data?.error || 'Failed to load interview history');
    } finally {
      setLoadingHistory(false);
    }
  };

  const progressSteps = [
    { id: 'resume', title: 'Upload Resume', href: '/resume', desc: 'Share your resume for AI analysis' },
    { id: 'github', title: 'Connect GitHub', href: '/github', desc: 'Show your real code projects' },
    { id: 'profile', title: 'Build Profile', href: '/profile', desc: 'Review and approve your AI profile' },
    { id: 'interview', title: 'Take Interview', href: '/interview/setup', desc: 'Face personalized AI interviewer' },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <section className="py-12 px-4">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Welcome back, {user?.name || user?.email}
          </h1>
          <p className="text-lg text-gray-600 mb-8">
            Your AI-powered interview preparation hub
          </p>

          <div className="grid md:grid-cols-4 gap-6 mb-12">
            {progressSteps.map((step) => (
              <Link key={step.id} to={step.href}>
                <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
                  <CardHeader>
                    <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mb-2">
                      {step.id === 'resume' && <FileText className="w-6 h-6 text-primary-600" />}
                      {step.id === 'github' && <GitBranch className="w-6 h-6 text-primary-600" />}
                      {step.id === 'profile' && <User className="w-6 h-6 text-primary-600" />}
                      {step.id === 'interview' && <BarChart3 className="w-6 h-6 text-primary-600" />}
                    </div>
                    <h3 className="font-medium text-gray-900 mb-2">{step.title}</h3>
                    <p className="text-gray-600 text-sm">{step.desc}</p>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>Your Interview History</CardTitle>
                <CardDescription>Completed and in-progress interviews for your account</CardDescription>
              </div>
              <Link to="/interview/setup">
                <Button>Start New Interview</Button>
              </Link>
            </CardHeader>
            <CardContent>
              {loadingHistory ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="w-6 h-6 animate-spin text-primary-600" />
                </div>
              ) : historyError ? (
                <p className="text-sm text-red-600">{historyError}</p>
              ) : interviews.length === 0 ? (
                <div>
                  <p className="text-gray-600">No interviews completed yet.</p>
                  <Link to="/interview/setup" className="mt-4 inline-block">
                    <Button>Start Your First Interview</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {interviews.map((item) => (
                    <div
                      key={item.id}
                      className="border rounded-lg p-4 flex flex-wrap items-center justify-between gap-4 bg-white"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-gray-900">
                            {item.type} Interview
                          </span>
                          <span className="px-2 py-0.5 bg-gray-100 text-gray-700 text-xs rounded">
                            {item.difficulty}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-xs rounded font-medium ${
                              item.status === 'completed'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {item.status === 'completed' ? 'Completed' : 'In Progress'}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500">
                          {new Date(item.createdAt).toLocaleString()} • Answered {item.answeredCount}/{item.totalQuestions}
                          {item.skippedCount > 0 ? ` (${item.skippedCount} skipped)` : ''}
                          {item.overallScore != null ? ` • Score: ${item.overallScore}/10` : ''}
                        </p>
                      </div>

                      <div className="flex gap-2">
                        {item.status !== 'completed' && (
                          <Link to={`/interview/${item.id}`}>
                            <Button size="sm" variant="outline">
                              <Play className="w-3.5 h-3.5 mr-1" />
                              Resume
                            </Button>
                          </Link>
                        )}
                        <Link to={`/report/${item.id}`}>
                          <Button size="sm">
                            <ExternalLink className="w-3.5 h-3.5 mr-1" />
                            View Report
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
