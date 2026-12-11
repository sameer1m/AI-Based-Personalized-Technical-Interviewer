import React, { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Clock, Loader2, Maximize2, Minimize2, ArrowLeft } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../../hooks/useAuth';
import {
  VoiceConversationController,
  getVoiceCapabilities,
  isEndInterviewCommand
} from '../../services/voicePipeline';
import AIAvatarPanel from '../../components/interview/AIAvatarPanel';
import CandidateCameraPanel from '../../components/interview/CandidateCameraPanel';
import QuestionPanel from '../../components/interview/QuestionPanel';
import ThemeSwitcher from '../../components/ThemeSwitcher';

function getQuestionText(q) {
  if (!q) return '';
  return typeof q === 'string' ? q : (q.question || '');
}

function formatElapsed(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function InterviewRoom() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [interview, setInterview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState('');
  const [voiceNotice, setVoiceNotice] = useState('');

  const [answer, setAnswer] = useState('');
  const [mode, setMode] = useState('text'); // 'text' | 'voice'
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceState, setVoiceState] = useState('idle');
  const [micLevel, setMicLevel] = useState(0);
  const [speechLevel, setSpeechLevel] = useState(0);
  const [allowBargeIn, setAllowBargeIn] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [questions, setQuestions] = useState([]);
  const [currentDifficulty, setCurrentDifficulty] = useState('INTERMEDIATE');
  const [conversationLog, setConversationLog] = useState([]);

  const roomRef = useRef(null);
  const controllerRef = useRef(null);
  const submittingRef = useRef(false);
  const endedRef = useRef(false);
  const abortControllerRef = useRef(null);
  const latestTurnHandlerRef = useRef(null);
  const isMountedRef = useRef(true);
  const voiceActiveRef = useRef(false);
  const modeRef = useRef('text');
  const ttsEnabledRef = useRef(true);
  const draftWaitRetryRef = useRef('');
  const autoStartedVoiceRef = useRef(false);

  const caps = getVoiceCapabilities();

  useEffect(() => {
    voiceActiveRef.current = voiceActive;
  }, [voiceActive]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    ttsEnabledRef.current = ttsEnabled;
  }, [ttsEnabled]);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSec(prev => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    // CRITICAL for React 18 StrictMode double-mount in dev: cleanup sets endedRef = true,
    // so re-mount MUST reset endedRef/submittingRef/autoStartedVoiceRef or submissions silently abort.
    endedRef.current = false;
    submittingRef.current = false;
    autoStartedVoiceRef.current = false;
    const controller = new VoiceConversationController({
      onStateChange: (next) => {
        if (isMountedRef.current) setVoiceState(next);
      },
      onMicLevel: (lvl) => {
        if (isMountedRef.current) setMicLevel(lvl);
      },
      onSpeechActivity: (_active, lvl) => {
        if (isMountedRef.current) setSpeechLevel(lvl);
      },
      onTranscriptChange: (text) => {
        if (isMountedRef.current) setAnswer(text);
      },
      onError: (msg) => {
        if (isMountedRef.current) setVoiceNotice(msg);
      },
      onTurnComplete: (transcript, voiceMetrics, meta) => {
        latestTurnHandlerRef.current?.({
          transcript,
          voiceMetrics,
          forceSubmit: Boolean(meta?.forceSubmit)
        });
      }
    });
    controllerRef.current = controller;

    return () => {
      isMountedRef.current = false;
      endedRef.current = true;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      controller.destroy();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setBargeInEnabled(allowBargeIn);
  }, [allowBargeIn]);

  useEffect(() => {
    let cancelled = false;
    fetchInterview(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [id]);

  const fetchInterview = async (isCancelled = () => false) => {
    setLoading(true);
    setError('');
    try {
      const response = await axios.get(`/api/interview/${id}`);
      if (isCancelled() || !isMountedRef.current) return;
      const data = response.data.interview;
      if (data.completedAt) {
        endedRef.current = true;
        navigate(`/report/${id}`, { replace: true });
        return;
      }
      setInterview(data);
      setCurrentDifficulty(data.currentDifficulty || data.difficulty || 'INTERMEDIATE');
      setConversationLog(Array.isArray(data.conversationHistory) ? data.conversationHistory : []);

      let loadedQuestions = Array.isArray(data.questions) ? data.questions : [];
      if (loadedQuestions.length === 0) {
        try {
          const qRes = await axios.post('/api/interview/questions', {
            type: data.type,
            difficulty: data.difficulty
          });
          loadedQuestions = qRes.data.questions || [];
        } catch (qErr) {
          console.error('Failed to generate fallback questions:', qErr);
        }
      }
      setQuestions(loadedQuestions);

      const answeredMap = data.answers || {};
      const nextUnansweredIndex = loadedQuestions.findIndex(q => {
        const text = getQuestionText(q);
        return !Object.prototype.hasOwnProperty.call(answeredMap, text);
      });
      const nextIdx = nextUnansweredIndex === -1 ? loadedQuestions.length : nextUnansweredIndex;
      setCurrentQuestion(nextIdx);

      // If entered with ?mode=voice, start interactive voice session smoothly once loaded
      if (
        searchParams.get('mode') === 'voice' &&
        !autoStartedVoiceRef.current &&
        nextIdx < loadedQuestions.length &&
        caps.stt
      ) {
        autoStartedVoiceRef.current = true;
        const firstQText = getQuestionText(loadedQuestions[nextIdx]);
        const isFirstIntro = nextIdx === 0 && (!Array.isArray(data.conversationHistory) || data.conversationHistory.length <= 2);
        setTimeout(() => {
          if (isMountedRef.current && !endedRef.current) {
            startVoiceSession({
              introText: data.introMessage || 'Welcome to your interview.',
              questionText: firstQText,
              isOpening: isFirstIntro
            });
          }
        }, 250);
      }
    } catch (err) {
      console.error('Failed to fetch interview:', err);
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  };

  const currentQuestionObj = questions[currentQuestion];
  const currentQuestionText = getQuestionText(currentQuestionObj) ||
    'Please introduce yourself briefly and share a project you worked on recently.';
  const isFinished = questions.length > 0 && currentQuestion >= questions.length;

  const handleTurnSubmit = async ({ transcript, voiceMetrics = null, skipped = false, forceSubmit = false } = {}) => {
    if (endedRef.current || submittingRef.current || completing || isFinished) return;
    const textToSend = skipped ? '' : String(transcript ?? answer).trim();
    if (!skipped && !textToSend) return;

    // Immediate termination for voice or text end commands without evaluating as an answer
    if (!skipped && isEndInterviewCommand(textToSend)) {
      await handleComplete();
      return;
    }

    const shouldForceSubmit = Boolean(forceSubmit || (draftWaitRetryRef.current && draftWaitRetryRef.current === textToSend));

    let derivedVoiceMetrics = voiceMetrics;
    if (!derivedVoiceMetrics && modeRef.current === 'voice' && voiceActiveRef.current && controllerRef.current) {
      derivedVoiceMetrics = controllerRef.current.getTurnMetricsSnapshot();
    }
    if (!derivedVoiceMetrics && modeRef.current === 'text') {
      derivedVoiceMetrics = { inputMode: 'text' };
    }

    if (voiceActiveRef.current) {
      controllerRef.current?.stopSpeaking();
      controllerRef.current?.stopListening({ keepState: true });
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const abortCtrl = new AbortController();
    abortControllerRef.current = abortCtrl;

    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    const qText = currentQuestionText;

    try {
      const response = await axios.post('/api/interview/turn', {
        interviewId: id,
        question: qText,
        transcript: textToSend,
        voiceMetrics: derivedVoiceMetrics,
        skipped,
        forceSubmit: shouldForceSubmit
      }, {
        signal: abortCtrl.signal
      });

      if (!isMountedRef.current || endedRef.current) return;

      const {
        action,
        intent,
        completed,
        evaluation,
        spokenResponse,
        questions: updatedQuestions,
        currentDifficulty: nextDiff,
        conversationHistory,
        updatedQuestion,
        updatedAnswer
      } = response.data;

      if (action === 'ended' || intent === 'end_interview' || completed) {
        endedRef.current = true;
        stopVoiceSession();
        if (document.fullscreenElement && document.exitFullscreen) {
          try { await document.exitFullscreen(); } catch (e) {}
        }
        navigate(`/report/${id}`);
        return;
      }

      const keepVoice = voiceActiveRef.current && modeRef.current === 'voice';

      if (action === 'wait') {
        draftWaitRetryRef.current = textToSend;
        setVoiceNotice('Take your time — continuing to listen, or pause to submit as-is.');
        if (keepVoice && !endedRef.current) {
          controllerRef.current?.setBaseDraft(textToSend);
          controllerRef.current?.startListening({ preserveDraft: true, fromWaitRetry: true });
        }
        return;
      }

      draftWaitRetryRef.current = '';
      setVoiceNotice('');

      if (Array.isArray(updatedQuestions)) {
        setQuestions(updatedQuestions);
      }
      if (nextDiff) {
        setCurrentDifficulty(nextDiff);
      }
      if (Array.isArray(conversationHistory)) {
        setConversationLog(conversationHistory);
      }

      if (intent === 'correction' && updatedQuestion) {
        setInterview(prev => ({
          ...prev,
          answers: { ...(prev?.answers || {}), [updatedQuestion]: updatedAnswer },
          evaluations: { ...(prev?.evaluations || {}), [updatedQuestion]: evaluation }
        }));
      } else if (intent === 'answer' || intent === 'unknown' || intent === 'skip') {
        setInterview(prev => ({
          ...prev,
          answers: { ...(prev?.answers || {}), [qText]: skipped ? '' : textToSend },
          evaluations: { ...(prev?.evaluations || {}), [qText]: evaluation }
        }));
        setCurrentQuestion(prev => prev + 1);
      }

      setAnswer('');
      controllerRef.current?.clearTranscript?.();

      const shouldAutoListen = keepVoice && !endedRef.current && action !== 'complete_ready';
      const finishAfterClosing = action === 'complete_ready' && !endedRef.current
        ? () => {
            if (isMountedRef.current && !endedRef.current) {
              handleComplete();
            }
          }
        : null;

      if (ttsEnabledRef.current && spokenResponse && !endedRef.current) {
        controllerRef.current?.speak(spokenResponse, {
          autoListenAfter: shouldAutoListen,
          onFinished: finishAfterClosing
        });
      } else if (finishAfterClosing) {
        setTimeout(finishAfterClosing, 400);
      } else if (shouldAutoListen) {
        controllerRef.current?.startListening({ preserveDraft: false });
      }
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
      if (!isMountedRef.current || endedRef.current) return;
      console.error('Turn error:', err);
      setError(err.response?.data?.error || 'Failed to process interview turn');
      if (voiceActiveRef.current && modeRef.current === 'voice') {
        if (textToSend) {
          controllerRef.current?.setBaseDraft(textToSend);
          setAnswer(textToSend);
        }
        controllerRef.current?.startListening({ preserveDraft: true });
      }
    } finally {
      submittingRef.current = false;
      if (isMountedRef.current) setSubmitting(false);
    }
  };

  latestTurnHandlerRef.current = handleTurnSubmit;

  const startVoiceSession = async (overrideOpening = null) => {
    if (!caps.stt) {
      setVoiceNotice('Speech Recognition is not supported in this browser (Chrome/Edge required). Text mode remains fully functional.');
      modeRef.current = 'text';
      setMode('text');
      return;
    }

    modeRef.current = 'voice';
    setMode('voice');
    setVoiceNotice('');
    const micOk = await controllerRef.current?.startMicrophoneMonitor();
    if (!micOk || !isMountedRef.current) {
      modeRef.current = 'text';
      voiceActiveRef.current = false;
      setMode('text');
      setVoiceActive(false);
      return;
    }

    voiceActiveRef.current = true;
    setVoiceActive(true);
    const introText = overrideOpening?.introText ?? interview?.introMessage ?? 'Welcome to your interview.';
    const qText = overrideOpening?.questionText ?? currentQuestionText;
    const isOpening = overrideOpening ? overrideOpening.isOpening : (currentQuestion === 0 && conversationLog.length <= 2);
    const opening = isOpening ? `${introText} ${qText}` : qText;

    if (ttsEnabledRef.current) {
      controllerRef.current?.speak(opening, { autoListenAfter: true });
    } else {
      controllerRef.current?.startListening({ preserveDraft: true });
    }
  };

  const stopVoiceSession = () => {
    voiceActiveRef.current = false;
    setVoiceActive(false);
    controllerRef.current?.stopSpeaking();
    controllerRef.current?.stopListening();
    controllerRef.current?.stopMicrophoneMonitor();
  };

  const switchToTextMode = () => {
    stopVoiceSession();
    modeRef.current = 'text';
    setMode('text');
  };

  const handleManualDraftChange = (val) => {
    setAnswer(val);
    if (voiceState === 'listening' || voiceState === 'thinking_pause') {
      controllerRef.current?.syncEditedDraft(val);
    } else {
      controllerRef.current?.setBaseDraft(val);
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && roomRef.current?.requestFullscreen) {
        await roomRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch (e) {
      setVoiceNotice('Fullscreen mode is not supported or was blocked by browser permissions.');
    }
  };

  const handleComplete = async () => {
    if (endedRef.current || completing) return;
    endedRef.current = true;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    stopVoiceSession();
    controllerRef.current?.destroy();
    if (document.fullscreenElement && document.exitFullscreen) {
      try { await document.exitFullscreen(); } catch (e) {}
    }
    setCompleting(true);
    try {
      await axios.post(`/api/interview/${id}/complete`, {});
      navigate(`/report/${id}`);
    } catch (err) {
      endedRef.current = false;
      console.error('Failed to complete interview:', err);
      setError(err.response?.data?.error || 'Failed to complete interview');
      setCompleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas text-ink flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
        <p className="text-xs text-ink-muted">Initializing interview room...</p>
      </div>
    );
  }

  const candidateDisplayName = user?.name || user?.email || 'Candidate';

  return (
    <div ref={roomRef} className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Top Video-Conferencing Header Bar */}
      <header className="sticky top-0 z-20 border-b border-edge bg-sidebar/95 backdrop-blur px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              onClick={() => stopVoiceSession()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink px-2.5 py-1.5 rounded-lg border border-edge bg-surface hover:bg-surface-elevated transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Dashboard
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <h1 className="text-sm sm:text-base font-semibold tracking-tight text-ink leading-tight">
                  {interview?.type || 'TECHNICAL'} Mock Interview
                </h1>
              </div>
              <p className="text-[11px] text-ink-muted mt-0.5">
                Live personalized session • {currentDifficulty} • {mode === 'voice' ? 'Voice + Video' : 'Text Mode'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-edge text-xs text-ink font-mono tabular-nums">
              <Clock className="w-3.5 h-3.5 text-accent" />
              <span>{formatElapsed(elapsedSec)} / {interview?.duration || 30}:00</span>
            </div>

            <ThemeSwitcher />

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleToggleFullscreen}
              className="h-8 px-2.5"
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 sm:mr-1.5" /> : <Maximize2 className="w-3.5 h-3.5 sm:mr-1.5" />}
              <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Alerts */}
      {(error || voiceNotice) && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3 space-y-2">
          {error && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200 px-3.5 py-2.5 rounded-lg text-xs">
              {error}
            </div>
          )}
          {voiceNotice && (
            <div className="bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 px-3.5 py-2.5 rounded-lg text-xs">
              {voiceNotice}
            </div>
          )}
        </div>
      )}

      {/* Three-Panel Responsive Video Interview Grid */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Video Feeds Column: AI Interviewer + Candidate Camera */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
          {/* Panel 1: AI Interviewer Avatar */}
          <AIAvatarPanel
            voiceState={voiceState}
            speechLevel={speechLevel}
            ttsEnabled={ttsEnabled}
            ttsSupported={caps.tts}
            voiceActive={voiceActive}
            hasSpokenTurn={conversationLog.some(e => e.role === 'candidate')}
            isFinished={isFinished}
            onReplay={() => controllerRef.current?.speak(currentQuestionText, { autoListenAfter: voiceActive && mode === 'voice' })}
            onPause={() => controllerRef.current?.pauseSpeaking()}
            onResume={() => controllerRef.current?.resumeSpeaking()}
            onStop={() => controllerRef.current?.stopSpeaking()}
            onInterrupt={() => controllerRef.current?.interruptAndListen()}
            onToggleTts={() => {
              const next = !ttsEnabled;
              ttsEnabledRef.current = next;
              setTtsEnabled(next);
              if (!next) {
                controllerRef.current?.stopSpeaking();
                if (voiceActiveRef.current && modeRef.current === 'voice' && !isFinished) {
                  controllerRef.current?.startListening({ preserveDraft: true });
                }
              }
            }}
          />

          {/* Panel 2: Candidate Live Camera */}
          <CandidateCameraPanel
            candidateName={candidateDisplayName}
            voiceActive={voiceActive}
            voiceState={voiceState}
            micLevel={micLevel}
            onStartVoice={() => {
              if (!voiceActive) startVoiceSession();
            }}
            onStopVoice={stopVoiceSession}
          />
        </div>

        {/* Panel 3: Prominent Question, Transcript & Response Controls */}
        <div className="lg:col-span-7">
          <QuestionPanel
            currentQuestion={currentQuestion}
            totalQuestions={questions.length}
            currentQuestionObj={currentQuestionObj}
            currentQuestionText={currentQuestionText}
            currentDifficulty={currentDifficulty}
            isFinished={isFinished}
            conversationLog={conversationLog}
            introMessage={interview?.introMessage || ''}
            mode={mode}
            voiceActive={voiceActive}
            voiceState={voiceState}
            allowBargeIn={allowBargeIn}
            onToggleBargeIn={setAllowBargeIn}
            onSwitchToText={switchToTextMode}
            onStartVoice={() => {
              if (!voiceActive) startVoiceSession();
            }}
            answer={answer}
            onAnswerChange={handleManualDraftChange}
            onSend={() => {
              if (mode === 'voice' && voiceActive && controllerRef.current?.getCurrentTranscript()) {
                controllerRef.current.flushCurrentTurn();
              } else {
                handleTurnSubmit({ transcript: answer });
              }
            }}
            onClarify={() => handleTurnSubmit({ transcript: 'Could you clarify what you are looking for in this question?' })}
            onSkip={() => handleTurnSubmit({ skipped: true })}
            onComplete={handleComplete}
            submitting={submitting}
            completing={completing}
          />
        </div>
      </main>
    </div>
  );
}
