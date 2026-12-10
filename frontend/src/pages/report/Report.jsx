import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Navbar from '../../components/Navbar.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Download, Loader2, CheckCircle, AlertTriangle, BookOpen, ArrowLeft, Info, Mic } from 'lucide-react';
import axios from 'axios';

const CATEGORY_LABELS = {
  technical: 'Technical Correctness',
  conceptual: 'Conceptual Understanding',
  problemSolving: 'Problem Solving',
  communication: 'Communication',
  projectUnderstanding: 'Project Understanding',
  behavioralReasoning: 'Behavioral Reasoning',
  motivation: 'Motivation',
  teamwork: 'Teamwork',
  leadership: 'Leadership'
};

export default function Report() {
  const { id } = useParams();
  const [interview, setInterview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchReport();
  }, [id]);

  const fetchReport = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await axios.get(`/api/interview/${id}`);
      setInterview(response.data.interview);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load interview report');
    } finally {
      setLoading(false);
    }
  };

  const handleFinalizeReport = async () => {
    setGenerating(true);
    setError('');
    try {
      await axios.post(`/api/interview/${id}/complete`, {});
      await fetchReport();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to generate final report');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setError('');
    try {
      const response = await axios.get(`/api/interview/${id}/pdf`, {
        responseType: 'blob'
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `interview-report-${id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError('Failed to download PDF report');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
        </div>
      </div>
    );
  }

  const report = interview?.report;
  const questionEvaluations = report?.questionEvaluations ||
    (interview?.questions || [])
      .filter(q => {
        const qt = typeof q === 'string' ? q : q?.question;
        return qt && (Object.prototype.hasOwnProperty.call(interview?.answers || {}, qt) || interview?.evaluations?.[qt]);
      })
      .map(q => {
        const qt = typeof q === 'string' ? q : q?.question;
        const evalObj = interview?.evaluations?.[qt] || null;
        return {
          question: qt,
          category: q?.category || 'general',
          isFollowUp: Boolean(q?.isFollowUp),
          skipped: Boolean(evalObj?.skipped),
          answer: interview?.answers?.[qt] || '',
          evaluation: evalObj
        };
      });

  const cats = report?.categoryScores || {};
  const categoryEntries = Object.entries(cats);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <section className="py-10 px-4">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Interview Performance Report</h1>
              {interview && (
                <p className="text-sm text-gray-600 mt-1">
                  {interview.type} • {interview.difficulty} • {new Date(interview.completedAt || interview.createdAt).toLocaleString()}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <Link to="/dashboard">
                <Button variant="outline">
                  <ArrowLeft className="w-4 h-4 mr-1" />
                  Dashboard
                </Button>
              </Link>
              {interview && !report && (
                <Button onClick={handleFinalizeReport} disabled={generating}>
                  {generating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  {generating ? 'Generating...' : 'Generate Final Report'}
                </Button>
              )}
              {interview && (
                <Button onClick={handleDownloadPdf} disabled={downloading}>
                  {downloading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
                  {downloading ? 'Exporting...' : 'Download PDF'}
                </Button>
              )}
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded text-sm">
              {error}
            </div>
          )}

          {report?.usedMockFallback && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded text-sm flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0" />
              <span>Notice: Part or all of this evaluation was generated using the offline Mock AI fallback provider.</span>
            </div>
          )}

          {interview && (
            <>
              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-gray-500">Overall Score</p>
                    <p className="text-2xl font-bold text-primary-700 mt-1">
                      {interview.overallScore != null ? `${interview.overallScore}/10` : 'Not assessed'}
                    </p>
                  </CardContent>
                </Card>

                {categoryEntries.map(([key, val]) => (
                  <Card key={key}>
                    <CardContent className="p-4">
                      <p className="text-xs text-gray-500">{CATEGORY_LABELS[key] || key}</p>
                      <p className={`font-bold mt-1 ${val != null ? 'text-2xl text-gray-900' : 'text-base text-gray-500'}`}>
                        {val != null ? `${val}/10` : 'Not assessed'}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {report && (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle>Assessment Overview</CardTitle>
                      <CardDescription>
                        Asked {report.questionsAsked ?? 0} • Answered {report.questionsAnswered ?? report.answeredCount ?? 0} • Evaluated {report.questionsEvaluated ?? report.answeredCount ?? 0} • Skipped {report.skippedCount ?? 0}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm text-gray-700">
                      {report.summary && <p className="font-medium text-gray-900">{report.summary}</p>}
                      {report.technicalAssessment && <p>{report.technicalAssessment}</p>}
                      {report.problemSolvingAssessment && <p>{report.problemSolvingAssessment}</p>}
                      {report.communicationAssessment && <p>{report.communicationAssessment}</p>}
                      {report.projectUnderstandingAssessment && <p>{report.projectUnderstandingAssessment}</p>}
                    </CardContent>
                  </Card>

                  {report.speakingConfidence && (
                    <Card>
                      <CardHeader>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <CardTitle className="flex items-center gap-2">
                              <Mic className="h-5 w-5 text-indigo-600" />
                              Speaking Confidence Analysis
                            </CardTitle>
                            <CardDescription>
                              Measured speech delivery indicators, kept completely separate from technical correctness.
                            </CardDescription>
                          </div>
                          <span
                            className={`text-xs font-semibold px-2.5 py-1 rounded ${
                              report.speakingConfidence.status === 'Assessed'
                                ? 'bg-indigo-100 text-indigo-800'
                                : report.speakingConfidence.status === 'Insufficient Data'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {report.speakingConfidence.status}
                          </span>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-5 text-sm">
                        {report.speakingConfidence.status === 'Assessed' ? (
                          <>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                              <div className="p-3 bg-indigo-50 rounded-lg border border-indigo-100">
                                <p className="text-xs text-indigo-700 font-medium">Confidence Score</p>
                                <p className="text-2xl font-bold text-indigo-700">
                                  {report.speakingConfidence.overallScore}/10
                                </p>
                              </div>
                              <div className="p-3 bg-gray-50 rounded-lg border">
                                <p className="text-xs text-gray-500">Speaking Pace</p>
                                <p className="text-xl font-bold text-gray-900">
                                  {report.speakingConfidence.metrics?.averageWpm
                                    ? `${report.speakingConfidence.metrics.averageWpm} WPM`
                                    : 'N/A'}
                                </p>
                              </div>
                              <div className="p-3 bg-gray-50 rounded-lg border">
                                <p className="text-xs text-gray-500">Filler Words</p>
                                <p className="text-xl font-bold text-gray-900">
                                  {report.speakingConfidence.metrics?.totalFillerCount ?? 0}
                                </p>
                              </div>
                              <div className="p-3 bg-gray-50 rounded-lg border">
                                <p className="text-xs text-gray-500">Long Pauses</p>
                                <p className="text-xl font-bold text-gray-900">
                                  {report.speakingConfidence.metrics?.totalLongPauses ?? 0}
                                </p>
                              </div>
                            </div>

                            {report.speakingConfidence.subScores && (
                              <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                                {[
                                  ['Speaking Pace', report.speakingConfidence.subScores.speakingPace],
                                  ['Pauses & Hesitation', report.speakingConfidence.subScores.hesitationAndPauses],
                                  ['Filler Usage', report.speakingConfidence.subScores.fillerWordUsage],
                                  ['Speech Continuity', report.speakingConfidence.subScores.speechContinuity],
                                  ['Verbal Certainty', report.speakingConfidence.subScores.verbalCertainty]
                                ].map(([label, score]) => (
                                  <div key={label} className="p-2.5 bg-slate-50 rounded border text-center">
                                    <p className="text-xs text-gray-500">{label}</p>
                                    <p className="text-sm font-bold text-gray-900 mt-0.5">
                                      {score !== null && score !== undefined ? `${score}/10` : 'N/A'}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="p-3 bg-slate-50 border rounded-lg text-gray-700">
                            <p className="font-medium text-gray-900">
                              {report.speakingConfidence.status}
                            </p>
                            {(report.speakingConfidence.scoreInfluences || []).map((msg, i) => (
                              <p key={i} className="mt-1">{msg}</p>
                            ))}
                          </div>
                        )}

                        {report.speakingConfidence.deliveryObservations?.length > 0 && (
                          <div>
                            <h4 className="font-semibold text-gray-900 mb-1.5">Delivery Observations</h4>
                            <ul className="list-disc pl-5 space-y-1 text-gray-700">
                              {report.speakingConfidence.deliveryObservations.map((obs, i) => (
                                <li key={i}>{obs}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {report.speakingConfidence.scoreInfluences?.length > 0 &&
                          report.speakingConfidence.status === 'Assessed' && (
                            <div>
                              <h4 className="font-semibold text-gray-900 mb-1.5">What Influenced This Score</h4>
                              <ul className="list-disc pl-5 space-y-1 text-gray-700">
                                {report.speakingConfidence.scoreInfluences.map((inf, i) => (
                                  <li key={i}>{inf}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                        <div className="grid md:grid-cols-2 gap-4">
                          {report.speakingConfidence.strengths?.length > 0 && (
                            <div className="p-3 bg-emerald-50/70 rounded-lg border border-emerald-100">
                              <h4 className="font-semibold text-emerald-900 mb-1.5">What You Did Well</h4>
                              <ul className="list-disc pl-4 space-y-1 text-emerald-800">
                                {report.speakingConfidence.strengths.map((s, i) => (
                                  <li key={i}>{s}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {report.speakingConfidence.areasToImprove?.length > 0 && (
                            <div className="p-3 bg-amber-50/70 rounded-lg border border-amber-100">
                              <h4 className="font-semibold text-amber-900 mb-1.5">Specific Areas to Improve</h4>
                              <ul className="list-disc pl-4 space-y-1 text-amber-800">
                                {report.speakingConfidence.areasToImprove.map((a, i) => (
                                  <li key={i}>{a}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>

                        {report.speakingConfidence.speakingExercises?.length > 0 && (
                          <div className="p-3 bg-indigo-50/60 rounded-lg border border-indigo-100">
                            <h4 className="font-semibold text-indigo-900 mb-1.5">Practical Speaking Exercises</h4>
                            <ul className="list-disc pl-4 space-y-1 text-indigo-900">
                              {report.speakingConfidence.speakingExercises.map((ex, i) => (
                                <li key={i}>{ex}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}

                  <div className="grid md:grid-cols-2 gap-6">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                          <CheckCircle className="w-5 h-5 text-green-600" /> Strengths
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {report.strengths?.length > 0 ? (
                          <ul className="list-disc list-inside space-y-1 text-sm text-gray-700">
                            {report.strengths.map((s, i) => <li key={i}>{s}</li>)}
                          </ul>
                        ) : (
                          <p className="text-sm text-gray-500">No strengths recorded.</p>
                        )}
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                          <AlertTriangle className="w-5 h-5 text-amber-600" /> Weaknesses & Improvement Areas
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {report.weaknesses?.length > 0 ? (
                          <ul className="list-disc list-inside space-y-1 text-sm text-gray-700">
                            {report.weaknesses.map((w, i) => <li key={i}>{w}</li>)}
                          </ul>
                        ) : (
                          <p className="text-sm text-gray-500">No major weaknesses identified.</p>
                        )}
                      </CardContent>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <BookOpen className="w-5 h-5 text-primary-600" /> Revision Topics, Practice & Learning Roadmap
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 text-sm text-gray-700">
                      {report.revisionTopics?.length > 0 && (
                        <div>
                          <p className="font-semibold text-gray-900 mb-1">Topics to Revise</p>
                          <div className="flex flex-wrap gap-2">
                            {report.revisionTopics.map((topic, i) => (
                              <span key={i} className="px-2.5 py-1 bg-amber-50 text-amber-800 rounded text-xs">
                                {topic}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {(report.recommendedPractice || report.recommendations)?.length > 0 && (
                        <div>
                          <p className="font-semibold text-gray-900 mb-1">Recommended Practice</p>
                          <ul className="list-disc list-inside space-y-1">
                            {(report.recommendedPractice || report.recommendations).map((rec, i) => <li key={i}>{rec}</li>)}
                          </ul>
                        </div>
                      )}

                      {report.learningRoadmap?.length > 0 && (
                        <div>
                          <p className="font-semibold text-gray-900 mb-1">Learning Roadmap</p>
                          <div className="space-y-2">
                            {report.learningRoadmap.map((step, i) => (
                              <div key={i} className="border rounded p-2.5 bg-gray-50">
                                <p className="font-medium text-gray-900">{step.phase}: {step.focus}</p>
                                <p className="text-xs text-gray-600 mt-0.5">{step.actions}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {report.learningResources?.length > 0 && (
                        <div>
                          <p className="font-semibold text-gray-900 mb-1">Suggested Resources</p>
                          <ul className="space-y-1.5">
                            {report.learningResources.map((res, i) => (
                              <li key={i} className="border rounded p-2 bg-gray-50">
                                {typeof res === 'string' ? res : (
                                  <>
                                    <span className="font-medium">{res.topic}:</span> {res.resource}
                                    {res.reason && <span className="text-gray-600"> — {res.reason}</span>}
                                  </>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </>
              )}

              <Card>
                <CardHeader>
                  <CardTitle>Individual Question Evaluations</CardTitle>
                  <CardDescription>Detailed rubric-based breakdown for each question in your session</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {questionEvaluations.length === 0 ? (
                    <p className="text-sm text-gray-600">No questions have been answered or skipped yet.</p>
                  ) : (
                    questionEvaluations.map((item, idx) => {
                      const ev = item.evaluation || {};
                      const correctPts = ev.correctPoints || ev.correctConcepts || [];
                      const ideal = ev.idealAnswer || ev.sampleAnswer;
                      const impSuggestion = ev.improvementSuggestion || ev.improvements?.[0];

                      return (
                        <div key={idx} className="border rounded-lg p-4 space-y-2">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="font-semibold text-gray-900 text-sm">
                              Q{idx + 1}: {item.question}
                            </p>
                            <span className={`px-2 py-0.5 rounded text-xs font-medium shrink-0 ${
                              item.skipped
                                ? 'bg-gray-100 text-gray-700'
                                : ev.isUnknown
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-green-100 text-green-800'
                            }`}>
                              {item.skipped
                                ? 'Skipped (Not Scored)'
                                : ev.isUnknown
                                ? 'Unknown / Gap (0/10)'
                                : `Score: ${ev.totalScore ?? 0}/10`}
                            </span>
                          </div>

                          <p className="text-sm text-gray-700 bg-gray-50 p-2.5 rounded">
                            <span className="font-medium">Your Answer: </span>
                            {item.skipped ? <em>Skipped</em> : (item.answer || 'No answer recorded')}
                          </p>

                          {ev.explanation && (
                            <p className="text-sm text-gray-700">
                              <span className="font-medium">Evaluation: </span>{ev.explanation}
                            </p>
                          )}

                          {!item.skipped && correctPts.length > 0 && (
                            <p className="text-xs text-green-800">
                              <span className="font-semibold">Correct points: </span>
                              {correctPts.join('; ')}
                            </p>
                          )}

                          {!item.skipped && ev.missingConcepts?.length > 0 && (
                            <p className="text-xs text-amber-800">
                              <span className="font-semibold">Missing or incorrect concepts: </span>
                              {ev.missingConcepts.join('; ')}
                            </p>
                          )}

                          {!item.skipped && ev.expectedConcepts?.length > 0 && (
                            <p className="text-xs text-slate-700">
                              <span className="font-semibold">Expected concepts: </span>
                              {ev.expectedConcepts.join('; ')}
                            </p>
                          )}

                          {ideal && (
                            <p className="text-xs text-gray-600 border-t pt-2">
                              <span className="font-semibold">Ideal answer: </span>{ideal}
                            </p>
                          )}

                          {!item.skipped && impSuggestion && (
                            <p className="text-xs text-blue-800">
                              <span className="font-semibold">Improvement suggestion: </span>
                              {impSuggestion}
                            </p>
                          )}
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
