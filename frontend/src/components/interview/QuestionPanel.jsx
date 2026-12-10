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
    <div className="rounded-xl bg-slate-900 border border-slate-800 flex flex-col h-full min-h-[540px] max-h-[calc(100vh-120px)] overflow-hidden">
      {/* Prominent Question Header */}
      <div className="p-4 sm:p-5 border-b border-slate-800 bg-slate-900/95 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-400">
              {isFinished
                ? `Completed ${totalQuestions} of ${totalQuestions}`
                : totalQuestions > 0
                ? `Question ${currentQuestion + 1} of ${totalQuestions}`
                : 'Interview Session'}
            </span>
            <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-medium">
              {currentDifficulty}
            </span>
            {currentQuestionObj?.category && !isFinished && (
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 text-xs">
                {currentQuestionObj.category}
              </span>
            )}
            {currentQuestionObj?.isFollowUp && !isFinished && (
              <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs">
                follow-up
              </span>
            )}
            {currentQuestionObj?.projectFocus && currentQuestionObj.projectFocus !== 'general' && !isFinished && (
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs">
                Focus: {currentQuestionObj.projectFocus}
              </span>
            )}
          </div>

          <span className="text-xs text-slate-400">{progressPct}%</span>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Prominent Current Question */}
        {isFinished ? (
          <div className="bg-slate-800/70 border border-slate-700 rounded-lg p-3.5">
            <p className="text-base font-medium text-slate-100">
              All planned interview questions are complete. Click "Complete & View Report" to generate your performance report and PDF.
            </p>
          </div>
        ) : (
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3.5">
            <p className="text-base sm:text-lg font-medium text-white leading-relaxed">
              {currentQuestionText}
            </p>
          </div>
        )}
      </div>

      {/* Conversation History & Live Feedback */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-950/40">
        {conversationLog.length === 0 && introMessage && (
          <div className="bg-blue-950/40 border border-blue-900/60 rounded-lg p-3">
            <div className="flex items-start gap-2.5">
              <Users className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-blue-300 text-xs">Alex (AI Interviewer)</p>
                <p className="text-slate-200 text-sm mt-0.5">{introMessage}</p>
              </div>
            </div>
          </div>
        )}

        {conversationLog.map((entry, idx) => {
          if (entry.type === 'feedback') {
            if (entry.score === null || entry.score === undefined) return null;
            return (
              <div key={idx} className="bg-emerald-950/40 border border-emerald-900/50 rounded-lg p-2.5 text-xs text-emerald-200 flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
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
                  ? 'bg-blue-950/35 border-blue-900/50'
                  : 'bg-slate-800/70 border-slate-700/70'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {isInterviewer ? (
                  <Users className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                ) : (
                  <MessageCircle className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                )}
                <div>
                  <p className={`font-medium text-xs ${isInterviewer ? 'text-blue-300' : 'text-slate-300'}`}>
                    {isInterviewer ? 'Alex (AI Interviewer)' : 'You'}
                    {entry.type === 'clarification' ? ' • Clarification' : ''}
                    {entry.type === 'repeat' ? ' • Repeat' : ''}
                    {entry.type === 'follow-up' ? ' • Follow-up' : ''}
                  </p>
                  <p className="text-sm text-slate-100 mt-0.5 leading-relaxed">{entry.content}</p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={chatEndRef} />
      </div>

      {/* Response & Mode Controls Footer */}
      <div className="p-4 border-t border-slate-800 bg-slate-900 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={mode === 'text' ? 'default' : 'outline'}
              onClick={onSwitchToText}
              className={mode === 'text' ? '' : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'}
            >
              Text Mode
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === 'voice' ? 'default' : 'outline'}
              onClick={onStartVoice}
              className={mode === 'voice' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'}
            >
              <Mic className="w-3.5 h-3.5 mr-1" />
              {voiceActive ? 'Voice Active' : 'Start Voice Conversation'}
            </Button>
          </div>

          {mode === 'voice' && (
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={allowBargeIn}
                onChange={(e) => onToggleBargeIn?.(e.target.checked)}
                className="rounded border-slate-600 bg-slate-800"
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
          className="w-full h-20 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder={
            isFinished
              ? 'Interview complete — generate your final evaluation report below.'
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
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
          >
            {submitting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Send className="w-4 h-4 mr-1.5" />}
            {submitting ? 'Processing...' : (mode === 'voice' ? 'Send Now' : 'Send')}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={submitting || isFinished}
            onClick={onClarify}
            className="bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700"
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
            className="bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700"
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
            className={isFinished ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'}
          >
            {completing ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Check className="w-4 h-4 mr-1.5" />}
            {completing ? 'Finishing...' : 'End & Report'}
          </Button>
        </div>
      </div>
    </div>
  );
}
