import React, { useEffect, useRef } from 'react';
import {
  Users,
  MessageCircle,
  CheckCircle,
  Send,
  HelpCircle,
  SkipForward,
  Loader2,
  Mic,
  Check
} from 'lucide-react';
import { Button } from '../ui/button';

export default function QuestionPanel({
  currentQuestion = 0,
  totalQuestions = 0,
  currentQuestionObj = null,
  currentQuestionText = '',
  currentDifficulty = 'INTERMEDIATE',
  isFinished = false,
  conversationLog = [],
  introMessage = '',
  mode = 'text',
  voiceActive = false,
  voiceState = 'idle',
  allowBargeIn = false,
  onToggleBargeIn,
  onSwitchToText,
  onStartVoice,
  answer = '',
  onAnswerChange,
  onSend,
  onClarify,
  onSkip,
  onComplete,
  submitting = false,
  completing = false
}) {
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversationLog, currentQuestion]);

  const completedCount = Math.min(currentQuestion, totalQuestions);
  const progressPct = totalQuestions > 0 ? Math.round((completedCount / totalQuestions) * 100) : 0;

  return (
    <div className="rounded-xl bg-surface border border-edge flex flex-col h-full min-h-[520px] lg:max-h-[calc(100vh-116px)] overflow-hidden shadow-card">
      {/* Prominent Question Header */}
      <div className="p-4 sm:p-5 border-b border-edge bg-surface space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-accent font-mono">
              {isFinished
                ? `Completed ${totalQuestions} of ${totalQuestions}`
                : totalQuestions > 0
                ? `Question ${currentQuestion + 1} of ${totalQuestions}`
                : 'Interview Session'}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-accent-secondary/10 text-accent-secondary border border-accent-secondary/25 text-xs font-medium">
              {currentDifficulty}
            </span>
            {currentQuestionObj?.category && !isFinished && (
              <span className="px-2 py-0.5 rounded-md bg-surface-inset text-ink-muted border border-edge text-xs">
                {currentQuestionObj.category}
              </span>
            )}
            {currentQuestionObj?.isFollowUp && !isFinished && (
              <span className="px-2 py-0.5 rounded-md bg-accent-secondary/15 text-accent-secondary border border-accent-secondary/30 text-xs">
                follow-up
              </span>
            )}
            {currentQuestionObj?.projectFocus && currentQuestionObj.projectFocus !== 'general' && !isFinished && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-xs">
                Focus: {currentQuestionObj.projectFocus}
              </span>
            )}
          </div>

          <span className="text-xs text-ink-muted font-mono tabular-nums">{progressPct}%</span>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-1.5 bg-edge rounded-full overflow-hidden">
          <div
            className="h-full bg-accent transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Prominent Current Question */}
        {isFinished ? (
          <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-lg p-3.5">
            <p className="text-sm sm:text-base font-medium text-emerald-900 dark:text-emerald-100">
              All planned interview questions are complete. Click &quot;End &amp; Report&quot; to generate your final performance report and PDF.
            </p>
          </div>
        ) : (
          <div className="bg-surface-inset border border-edge border-l-2 border-l-accent rounded-lg p-4">
            <p className="text-base sm:text-lg font-medium text-ink leading-relaxed">
              {currentQuestionText}
            </p>
          </div>
        )}
      </div>

      {/* Conversation History & Live Feedback */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-canvas/60">
        {conversationLog.length === 0 && introMessage && (
          <div className="bg-accent/5 border border-accent/25 rounded-lg p-3">
            <div className="flex items-start gap-2.5">
              <Users className="w-4 h-4 text-accent mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-accent text-xs">Alex (AI Interviewer)</p>
                <p className="text-ink text-sm mt-0.5">{introMessage}</p>
              </div>
            </div>
          </div>
        )}

        {conversationLog.map((entry, idx) => {
          if (entry.type === 'feedback') {
            if (entry.score === null || entry.score === undefined) return null;
            return (
              <div key={idx} className="bg-emerald-500/10 border border-emerald-500/25 rounded-lg p-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                <span>Score {entry.score}/10 — {entry.content}</span>
              </div>
            );
          }

          const isInterviewer = entry.role === 'interviewer';
          return (
            <div
              key={idx}
              className={`rounded-lg p-3 border ${
                isInterviewer
                  ? 'bg-accent/5 border-accent/25'
                  : 'bg-surface border-edge'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {isInterviewer ? (
                  <Users className="w-4 h-4 text-accent mt-0.5 shrink-0" />
                ) : (
                  <MessageCircle className="w-4 h-4 text-ink-muted mt-0.5 shrink-0" />
                )}
                <div>
                  <p className={`font-medium text-xs ${isInterviewer ? 'text-accent' : 'text-ink-muted'}`}>
                    {isInterviewer ? 'Alex (AI Interviewer)' : 'You'}
                    {entry.type === 'clarification' ? ' • Clarification' : ''}
                    {entry.type === 'repeat' ? ' • Repeat' : ''}
                    {entry.type === 'follow-up' ? ' • Follow-up' : ''}
                  </p>
                  <p className="text-sm text-ink mt-0.5 leading-relaxed">{entry.content}</p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={chatEndRef} />
      </div>

      {/* Response & Mode Controls Footer */}
      <div className="p-4 border-t border-edge bg-sidebar/95 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={mode === 'text' ? 'default' : 'outline'}
              onClick={onSwitchToText}
            >
              Text Mode
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === 'voice' ? 'default' : 'outline'}
              onClick={onStartVoice}
              className={mode === 'voice' ? 'bg-emerald-600 border-emerald-600 hover:bg-emerald-500 text-white' : ''}
            >
              <Mic className="w-3.5 h-3.5 mr-1.5" />
              {voiceActive ? 'Voice Active' : 'Start Voice Conversation'}
            </Button>
          </div>

          {mode === 'voice' && (
            <label className="inline-flex items-center gap-1.5 text-xs text-ink-muted cursor-pointer">
              <input
                type="checkbox"
                checked={allowBargeIn}
                onChange={(e) => onToggleBargeIn?.(e.target.checked)}
                className="rounded border-edge bg-surface-inset"
              />
              Voice barge-in (headphones)
            </label>
          )}
        </div>

        <textarea
          value={answer}
          onChange={(e) => onAnswerChange?.(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              onSend?.();
            }
          }}
          disabled={isFinished || submitting}
          className="w-full h-20 px-3 py-2 rounded-lg bg-surface-inset border border-edge text-ink placeholder:text-ink-subtle text-sm focus:outline-none focus:ring-2 focus:ring-accent/50 focus:border-accent"
          placeholder={
            isFinished
              ? 'Interview complete — click End & Report below to view your scorecard.'
              : mode === 'voice' && voiceState === 'listening'
              ? 'Listening... speak naturally or edit your transcript here.'
              : 'Type your answer, or ask to clarify or repeat the question...'
          }
        />

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={onSend}
            disabled={!answer.trim() || submitting || isFinished}
            className="flex-1"
          >
            {submitting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Send className="w-4 h-4 mr-1.5" />}
            {submitting ? 'Processing...' : (mode === 'voice' ? 'Send Now' : 'Send')}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={submitting || isFinished}
            onClick={onClarify}
            title="Ask AI to clarify the current question"
          >
            <HelpCircle className="w-4 h-4 mr-1" />
            Clarify
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={submitting || isFinished}
            onClick={onSkip}
            title="Skip without scoring"
          >
            <SkipForward className="w-4 h-4 mr-1" />
            Skip
          </Button>
          <Button
            type="button"
            onClick={onComplete}
            disabled={completing}
            variant={isFinished ? 'default' : 'outline'}
            className={isFinished ? 'bg-emerald-600 border-emerald-600 hover:bg-emerald-500 text-white' : ''}
          >
            {completing ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Check className="w-4 h-4 mr-1.5" />}
            {completing ? 'Finishing...' : 'End & Report'}
          </Button>
        </div>
      </div>
    </div>
  );
}
