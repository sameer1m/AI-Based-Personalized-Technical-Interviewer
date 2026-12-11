import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import {
  Download,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  ArrowLeft,
  Info,
  Mic,
  Layers,
  Target,
} from 'lucide-react';
import AppShell from '../../components/layout/AppShell.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import { AlertBanner } from '../../components/ui/alert.jsx';
import { CardSkeleton } from '../../components/ui/skeleton.jsx';
import { ErrorState } from '../../components/ui/error-state.jsx';
import { CircularScoreGauge, HorizontalMetricBar } from '../../components/ui/charts.jsx';
import { useToast } from '../../components/ui/toast.jsx';

const CATEGORY_LABELS = {
  technical: 'Technical Correctness',
  conceptual: 'Conceptual Understanding',
  problemSolving: 'Problem Solving',
  communication: 'Communication',
  projectUnderstanding: 'Project Understanding',
  behavioralReasoning: 'Behavioral Reasoning',
  motivation: 'Motivation',
  teamwork: 'Teamwork',
  leadership: 'Leadership',
};

export default function Report() {
  const { id } = useParams();
  const { toast } = useToast();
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
      toast({ title: 'Report finalized', description: 'Evaluation and roadmap generated.', variant: 'success' });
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
        responseType: 'blob',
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
      toast({ title: 'PDF exported', description: 'Report downloaded to your device.', variant: 'success' });
    } catch {
      setError('Failed to download PDF report');
    } finally {
      setDownloading(false);
    }
  };

  const report = interview?.report;
  const questionEvaluations =
    report?.questionEvaluations ||
    (interview?.questions || [])
      .filter((q) => {
        const qt = typeof q === 'string' ? q : q?.question;
        return (
          qt &&
          (Object.prototype.hasOwnProperty.call(interview?.answers || {}, qt) ||
            interview?.evaluations?.[qt])
        );
      })
      .map((q) => {
        const qt = typeof q === 'string' ? q : q?.question;
        const evalObj = interview?.evaluations?.[qt] || null;
        return {
          question: qt,
          category: q?.category || 'general',
          isFollowUp: Boolean(q?.isFollowUp),
          skipped: Boolean(evalObj?.skipped),
          answer: interview?.answers?.[qt] || '',
          evaluation: evalObj,
        };
      });

  const cats = report?.categoryScores || {};
  const categoryEntries = Object.entries(cats);

  const headerSubtitle = interview
    ? `${interview.type} • ${interview.difficulty} • ${new Date(
        interview.completedAt || interview.createdAt
      ).toLocaleString()}`
    : 'Structured evaluation & feedback breakdown';

  return (
    <AppShell
      title="Interview Report"
      subtitle={headerSubtitle}
      maxWidth="max-w-5xl"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/dashboard">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
              Dashboard
            </Button>
          </Link>
          {interview && !report && (
            <Button size="sm" onClick={handleFinalizeReport} disabled={generating}>
              {generating && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              {generating ? 'Generating...' : 'Generate Final Report'}
            </Button>
          )}
          {interview && (
            <Button size="sm" onClick={handleDownloadPdf} disabled={downloading}>
              {downloading ? (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5 mr-1.5" />
              )}
              {downloading ? 'Exporting...' : 'Download PDF'}
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {error && !loading && !interview ? (
          <ErrorState title="Could not load report" message={error} onRetry={fetchReport} />
        ) : (
          error && <AlertBanner variant="error">{error}</AlertBanner>
        )}

        {report?.usedMockFallback && (
          <AlertBanner variant="warning">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0" />
              <span>
                Part or all of this evaluation was generated using the offline Mock AI fallback provider.
              </span>
            </div>
          </AlertBanner>
        )}

        {loading ? (
          <div className="space-y-4">
            <CardSkeleton lines={2} />
            <CardSkeleton lines={4} />
          </div>
        ) : (
          interview && (
            <>
              {/* Hero Overall Score + Category Breakdown Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <Card className="lg:col-span-4 border-accent/30 bg-accent/5">
                  <CardContent className="p-5 flex items-center gap-5 h-full">
                    <CircularScoreGauge
                      score={interview.overallScore}
                      label="Not assessed"
                      size={104}
                    />
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                        Overall Score
                      </p>
                      <p className="text-lg font-semibold text-ink">
                        {interview.overallScore != null ? `${interview.overallScore}/10` : 'Not assessed'}
                      </p>
                      <p className="text-xs text-ink-muted leading-relaxed">
                        {report
                          ? `Evaluated ${report.questionsEvaluated ?? report.answeredCount ?? 0} of ${report.questionsAsked ?? 0} questions`
                          : 'Finalize the session to compute full scorecard.'}
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {categoryEntries.length > 0 ? (
                    categoryEntries.map(([key, val]) => (
                      <Card key={key}>
                        <CardContent className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-ink-muted truncate">
                              {CATEGORY_LABELS[key] || key}
                            </p>
                            <span
                              className={`text-sm font-semibold tabular-nums ${
                                val != null ? 'text-ink' : 'text-ink-subtle'
                              }`}
                            >
                              {val != null ? `${val}/10` : 'Not assessed'}
                            </span>
                          </div>
                          <HorizontalMetricBar value={val} colorClass="bg-accent-secondary" />
                        </CardContent>
                      </Card>
                    ))
                  ) : (
                    <Card className="sm:col-span-2">
                      <CardContent className="p-5 text-xs text-ink-muted flex items-center justify-between">
                        <span>Category breakdown will appear once the final report is generated.</span>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>

              {report && (
                <>
                  {/* Assessment Overview */}
                  <Card>
                    <CardHeader className="border-b border-edge pb-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <CardTitle>Assessment Overview</CardTitle>
                          <CardDescription>
                            Session breakdown &amp; narrative synthesis
                          </CardDescription>
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-xs">
                          <Badge variant="default">Asked: {report.questionsAsked ?? 0}</Badge>
                          <Badge variant="primary">
                            Answered: {report.questionsAnswered ?? report.answeredCount ?? 0}
                          </Badge>
                          <Badge variant="success">
                            Evaluated: {report.questionsEvaluated ?? report.answeredCount ?? 0}
                          </Badge>
                          <Badge variant="warning">Skipped: {report.skippedCount ?? 0}</Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-5 space-y-3 text-sm text-ink-muted leading-relaxed">
                      {report.summary && (
                        <p className="font-medium text-ink">{report.summary}</p>
                      )}
                      {report.technicalAssessment && <p>{report.technicalAssessment}</p>}
                      {report.problemSolvingAssessment && <p>{report.problemSolvingAssessment}</p>}
                      {report.communicationAssessment && <p>{report.communicationAssessment}</p>}
                      {report.projectUnderstandingAssessment && (
                        <p>{report.projectUnderstandingAssessment}</p>
                      )}
                    </CardContent>
                  </Card>

                  {/* Speaking Confidence Analysis */}
                  {report.speakingConfidence && (
                    <Card>
                      <CardHeader className="border-b border-edge pb-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <CardTitle className="flex items-center gap-2">
                              <Mic className="h-4 w-4 text-accent-secondary" />
                              Speaking Confidence Analysis
                            </CardTitle>
                            <CardDescription>
                              Measured speech delivery telemetry — evaluated separately from technical accuracy
                            </CardDescription>
                          </div>
                          <Badge
                            variant={
                              report.speakingConfidence.status === 'Assessed'
                                ? 'indigo'
                                : report.speakingConfidence.status === 'Insufficient Data'
                                  ? 'warning'
                                  : 'default'
                            }
                          >
                            {report.speakingConfidence.status}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-5 space-y-5 text-sm">
                        {report.speakingConfidence.status === 'Assessed' ? (
                          <>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                              <div className="p-3.5 rounded-lg bg-accent-secondary/10 border border-accent-secondary/25">
                                <p className="text-xs text-accent-secondary font-medium">
                                  Confidence Score
                                </p>
                                <p className="text-2xl font-bold text-ink mt-1 tabular-nums">
                                  {report.speakingConfidence.overallScore}/10
                                </p>
                              </div>
                              <div className="p-3.5 rounded-lg bg-surface-inset border border-edge">
                                <p className="text-xs text-ink-muted">Speaking Pace</p>
                                <p className="text-xl font-semibold text-ink mt-1 tabular-nums">
                                  {report.speakingConfidence.metrics?.averageWpm
                                    ? `${report.speakingConfidence.metrics.averageWpm} WPM`
                                    : 'N/A'}
                                </p>
                              </div>
                              <div className="p-3.5 rounded-lg bg-surface-inset border border-edge">
                                <p className="text-xs text-ink-muted">Filler Words</p>
                                <p className="text-xl font-semibold text-ink mt-1 tabular-nums">
                                  {report.speakingConfidence.metrics?.totalFillerCount ?? 0}
                                </p>
                              </div>
                              <div className="p-3.5 rounded-lg bg-surface-inset border border-edge">
                                <p className="text-xs text-ink-muted">Long Pauses</p>
                                <p className="text-xl font-semibold text-ink mt-1 tabular-nums">
                                  {report.speakingConfidence.metrics?.totalLongPauses ?? 0}
                                </p>
                              </div>
                            </div>

                            {report.speakingConfidence.subScores && (
                              <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
                                {[
                                  ['Speaking Pace', report.speakingConfidence.subScores.speakingPace],
                                  ['Pauses & Hesitation', report.speakingConfidence.subScores.hesitationAndPauses],
                                  ['Filler Usage', report.speakingConfidence.subScores.fillerWordUsage],
                                  ['Speech Continuity', report.speakingConfidence.subScores.speechContinuity],
                                  ['Verbal Certainty', report.speakingConfidence.subScores.verbalCertainty],
                                ].map(([label, score]) => (
                                  <div
                                    key={label}
                                    className="p-3 bg-surface-inset rounded-lg border border-edge space-y-1.5"
                                  >
                                    <p className="text-[11px] text-ink-muted truncate">{label}</p>
                                    <p className="text-sm font-semibold text-ink tabular-nums">
                                      {score !== null && score !== undefined ? `${score}/10` : 'N/A'}
                                    </p>
                                    <HorizontalMetricBar value={score} colorClass="bg-accent-secondary" />
                                  </div>
                                ))}
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="p-4 bg-surface-inset border border-edge rounded-lg space-y-1">
                            <p className="font-medium text-ink">
                              {report.speakingConfidence.status}
                            </p>
                            {(report.speakingConfidence.scoreInfluences || []).map((msg, i) => (
                              <p key={i} className="text-xs text-ink-muted">{msg}</p>
                            ))}
                          </div>
                        )}

                        {report.speakingConfidence.deliveryObservations?.length > 0 && (
                          <div>
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
                              Delivery Observations
                            </h4>
                            <ul className="list-disc pl-5 space-y-1 text-ink-muted text-xs sm:text-sm">
                              {report.speakingConfidence.deliveryObservations.map((obs, i) => (
                                <li key={i}>{obs}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {report.speakingConfidence.scoreInfluences?.length > 0 &&
                          report.speakingConfidence.status === 'Assessed' && (
                            <div>
                              <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
                                Key Telemetry Drivers
                              </h4>
                              <ul className="list-disc pl-5 space-y-1 text-ink-muted text-xs sm:text-sm">
                                {report.speakingConfidence.scoreInfluences.map((inf, i) => (
                                  <li key={i}>{inf}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                        <div className="grid md:grid-cols-2 gap-4">
                          {report.speakingConfidence.strengths?.length > 0 && (
                            <div className="p-4 bg-emerald-500/10 rounded-lg border border-emerald-500/25">
                              <h4 className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mb-2">
                                What You Did Well
                              </h4>
                              <ul className="list-disc pl-4 space-y-1 text-xs text-emerald-800 dark:text-emerald-200">
                                {report.speakingConfidence.strengths.map((s, i) => (
                                  <li key={i}>{s}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {report.speakingConfidence.areasToImprove?.length > 0 && (
                            <div className="p-4 bg-amber-500/10 rounded-lg border border-amber-500/25">
                              <h4 className="text-xs font-semibold text-amber-800 dark:text-amber-300 mb-2">
                                Specific Areas to Improve
                              </h4>
                              <ul className="list-disc pl-4 space-y-1 text-xs text-amber-900 dark:text-amber-200">
                                {report.speakingConfidence.areasToImprove.map((a, i) => (
                                  <li key={i}>{a}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>

                        {report.speakingConfidence.speakingExercises?.length > 0 && (
                          <div className="p-4 bg-accent-secondary/10 rounded-lg border border-accent-secondary/25">
                            <h4 className="text-xs font-semibold text-accent-secondary mb-2">
                              Recommended Speaking Exercises
                            </h4>
                            <ul className="list-disc pl-4 space-y-1 text-xs text-ink">
                              {report.speakingConfidence.speakingExercises.map((ex, i) => (
                                <li key={i}>{ex}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}

                  {/* Strengths & Weaknesses */}
                  <div className="grid md:grid-cols-2 gap-6">
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Strengths
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {report.strengths?.length > 0 ? (
                          <ul className="list-disc pl-4 space-y-1.5 text-sm text-ink-muted">
                            {report.strengths.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-ink-subtle">No strengths recorded.</p>
                        )}
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-500" /> Weaknesses &amp; Improvement Areas
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {report.weaknesses?.length > 0 ? (
                          <ul className="list-disc pl-4 space-y-1.5 text-sm text-ink-muted">
                            {report.weaknesses.map((w, i) => (
                              <li key={i}>{w}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-ink-subtle">No major weaknesses identified.</p>
                        )}
                      </CardContent>
                    </Card>
                  </div>

                  {/* Revision Topics, Practice & Roadmap */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-accent" /> Revision Topics, Practice &amp; Roadmap
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5 text-sm text-ink-muted">
                      {report.revisionTopics?.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-ink mb-2">
                            Topics to Revise
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {report.revisionTopics.map((topic, i) => (
                              <Badge key={i} variant="warning">{topic}</Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {(report.recommendedPractice || report.recommendations)?.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-ink mb-2">
                            Recommended Practice
                          </p>
                          <ul className="list-disc pl-5 space-y-1.5 text-sm text-ink-muted">
                            {(report.recommendedPractice || report.recommendations).map((rec, i) => (
                              <li key={i}>{rec}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {report.learningRoadmap?.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-ink mb-2 flex items-center gap-1.5">
                            <Target className="w-3.5 h-3.5 text-accent" /> Improvement Roadmap
                          </p>
                          <div className="grid sm:grid-cols-2 gap-3">
                            {report.learningRoadmap.map((step, i) => (
                              <div
                                key={i}
                                className="rounded-lg border border-edge bg-surface-inset p-3.5"
                              >
                                <p className="font-medium text-ink text-xs sm:text-sm">
                                  {step.phase}: {step.focus}
                                </p>
                                <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                                  {step.actions}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {report.learningResources?.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-ink mb-2 flex items-center gap-1.5">
                            <Layers className="w-3.5 h-3.5 text-accent-secondary" /> Suggested Learning Resources
                          </p>
                          <ul className="space-y-2">
                            {report.learningResources.map((res, i) => (
                              <li
                                key={i}
                                className="rounded-lg border border-edge bg-surface-inset p-3 text-xs sm:text-sm"
                              >
                                {typeof res === 'string' ? (
                                  res
                                ) : (
                                  <>
                                    <span className="font-medium text-ink">{res.topic}:</span>{' '}
                                    <span className="text-accent">{res.resource}</span>
                                    {res.reason && (
                                      <span className="text-ink-muted"> — {res.reason}</span>
                                    )}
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

              {/* Question-by-Question Evaluations */}
              <Card>
                <CardHeader className="border-b border-edge pb-4">
                  <CardTitle>Question-by-Question Evaluations</CardTitle>
                  <CardDescription>
                    Evidence-based rubric evaluation for every question presented in your session
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-5 space-y-4">
                  {questionEvaluations.length === 0 ? (
                    <p className="text-sm text-ink-muted">
                      No questions have been answered or skipped yet.
                    </p>
                  ) : (
                    questionEvaluations.map((item, idx) => {
                      const ev = item.evaluation || {};
                      const correctPts = ev.correctPoints || ev.correctConcepts || [];
                      const ideal = ev.idealAnswer || ev.sampleAnswer;
                      const impSuggestion = ev.improvementSuggestion || ev.improvements?.[0];

                      return (
                        <div
                          key={idx}
                          className="rounded-xl border border-edge bg-surface-inset p-4 sm:p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="font-semibold text-ink text-sm leading-relaxed">
                              <span className="font-mono text-accent mr-1.5">Q{idx + 1}.</span>
                              {item.question}
                            </p>
                            <Badge
                              variant={
                                item.skipped
                                  ? 'default'
                                  : ev.isUnknown
                                    ? 'warning'
                                    : 'success'
                              }
                            >
                              {item.skipped
                                ? 'Skipped (Not Scored)'
                                : ev.isUnknown
                                  ? 'Unknown / Gap (0/10)'
                                  : `Score: ${ev.totalScore ?? 0}/10`}
                            </Badge>
                          </div>

                          <div className="text-xs sm:text-sm text-ink bg-surface border border-edge p-3 rounded-lg">
                            <span className="font-medium text-ink-muted">Your Answer: </span>
                            {item.skipped ? (
                              <em className="text-ink-subtle">Skipped</em>
                            ) : (
                              item.answer || 'No answer recorded'
                            )}
                          </div>

                          {ev.explanation && (
                            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                              <span className="font-medium text-ink">Evaluation: </span>
                              {ev.explanation}
                            </p>
                          )}

                          {!item.skipped && correctPts.length > 0 && (
                            <p className="text-xs text-emerald-700 dark:text-emerald-300">
                              <span className="font-semibold">Correct points: </span>
                              {correctPts.join('; ')}
                            </p>
                          )}

                          {!item.skipped && ev.missingConcepts?.length > 0 && (
                            <p className="text-xs text-amber-800 dark:text-amber-300">
                              <span className="font-semibold">Missing or incorrect concepts: </span>
                              {ev.missingConcepts.join('; ')}
                            </p>
                          )}

                          {!item.skipped && ev.expectedConcepts?.length > 0 && (
                            <p className="text-xs text-ink-muted">
                              <span className="font-semibold text-ink">Expected concepts: </span>
                              {ev.expectedConcepts.join('; ')}
                            </p>
                          )}

                          {ideal && (
                            <div className="text-xs text-ink-muted border-t border-edge pt-2.5">
                              <span className="font-semibold text-ink">Model Answer: </span>
                              {ideal}
                            </div>
                          )}

                          {!item.skipped && impSuggestion && (
                            <p className="text-xs text-accent">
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
          )
        )}
      </div>
    </AppShell>
  );
}
