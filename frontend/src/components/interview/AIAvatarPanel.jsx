import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, Pause, Play, X, Sparkles, Hand } from 'lucide-react';
import { Button } from '../ui/button';

const STATUS_META = {
  idle: { label: 'Ready', badgeClass: 'bg-slate-800 text-slate-300 border-slate-700' },
  ai_speaking: { label: 'AI speaking', badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/40' },
  listening: { label: 'Listening', badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  thinking_pause: { label: 'Listening (Pause...)', badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  processing: { label: 'Processing answer', badgeClass: 'bg-violet-500/20 text-violet-300 border-violet-500/40' },
  paused: { label: 'Paused', badgeClass: 'bg-slate-700 text-slate-300 border-slate-600' }
};

export default function AIAvatarPanel({
  voiceState = 'idle',
  speechLevel = 0,
  ttsEnabled = true,
  ttsSupported = true,
  voiceActive = false,
  hasSpokenTurn = false,
  isFinished = false,
  onReplay,
  onPause,
  onResume,
  onStop,
  onToggleTts,
  onInterrupt
}) {
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    let blinkTimeout = null;
    const interval = setInterval(() => {
      setBlinking(true);
      blinkTimeout = setTimeout(() => setBlinking(false), 140);
    }, 4200);
    return () => {
      clearInterval(interval);
      if (blinkTimeout) clearTimeout(blinkTimeout);
    };
  }, []);

  const isSpeaking = voiceState === 'ai_speaking';
  const isListening = voiceState === 'listening' || voiceState === 'thinking_pause';
  const baseStatus = STATUS_META[voiceState] || STATUS_META.idle;
  const status = voiceState === 'listening' && hasSpokenTurn
    ? { ...baseStatus, label: 'Listening again' }
    : baseStatus;

  // Mouth height scales smoothly with TTS speech activity
  const mouthOpenness = isSpeaking ? Math.max(2, Math.round(speechLevel * 10)) : 0;

  return (
    <div className="relative rounded-xl bg-slate-900 border border-slate-800 overflow-hidden flex flex-col justify-between p-4 min-h-[240px]">
      {/* Top status bar */}
      <div className="flex items-center justify-between gap-2 z-10">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-500/15 text-blue-300 border border-blue-500/30">
            <Sparkles className="w-3 h-3" />
            AI Interviewer
          </span>
        </div>
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${status.badgeClass}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${
            isSpeaking ? 'bg-blue-400 animate-pulse' :
            isListening ? 'bg-emerald-400 animate-pulse' :
            'bg-slate-400'
          }`} />
          {status.label}
        </span>
      </div>

      {/* Center human-like stylized AI avatar */}
      <div className="flex-1 flex flex-col items-center justify-center py-3">
        <div
          className={`relative rounded-full p-2 transition-all duration-200 ${
            isSpeaking
              ? 'ring-4 ring-blue-500/45 shadow-lg shadow-blue-500/20'
              : isListening
              ? 'ring-2 ring-emerald-500/35'
              : 'ring-1 ring-slate-700'
          }`}
        >
          <svg
            viewBox="0 0 160 160"
            className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-gradient-to-b from-slate-800 to-slate-900"
            aria-label="AI Interviewer Avatar"
          >
            {/* Background subtle glow */}
            <circle cx="80" cy="80" r="76" fill="url(#aiBgGrad)" />
            <defs>
              <linearGradient id="aiBgGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1e293b" />
                <stop offset="100%" stopColor="#0f172a" />
              </linearGradient>
              <linearGradient id="suitGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="100%" stopColor="#1e293b" />
              </linearGradient>
            </defs>

            {/* Shoulders / blazer */}
            <path d="M26 156 C30 124, 52 114, 80 114 C108 114, 130 124, 134 156 Z" fill="url(#suitGrad)" />
            <path d="M68 114 L80 132 L92 114 Z" fill="#e2e8f0" />

            {/* Neck */}
            <rect x="70" y="96" width="20" height="22" rx="8" fill="#e0b899" />

            {/* Head */}
            <ellipse cx="80" cy="68" rx="30" ry="35" fill="#ebc5a6" />

            {/* Hair */}
            <path
              d="M49 64 C49 36, 65 26, 82 26 C100 26, 112 38, 111 64 C108 48, 97 42, 80 42 C63 42, 53 49, 49 64 Z"
              fill="#1e293b"
            />

            {/* Eyebrows */}
            <path
              d={isSpeaking ? 'M61 54 Q67 51 73 54' : 'M61 55 Q67 53 73 55'}
              stroke="#334155"
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d={isSpeaking ? 'M87 54 Q93 51 99 54' : 'M87 55 Q93 53 99 55'}
              stroke="#334155"
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
            />

            {/* Eyes */}
            {blinking ? (
              <>
                <line x1="62" y1="63" x2="72" y2="63" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="88" y1="63" x2="98" y2="63" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="67" cy="63" r="3.4" fill="#1e293b" />
                <circle cx="93" cy="63" r="3.4" fill="#1e293b" />
                <circle cx="68.2" cy="61.8" r="1.1" fill="#ffffff" />
                <circle cx="94.2" cy="61.8" r="1.1" fill="#ffffff" />
              </>
            )}

            {/* Nose */}
            <path d="M80 65 L78 75 L82 76" stroke="#c89b7b" strokeWidth="1.8" fill="none" strokeLinecap="round" />

            {/* Synchronized mouth */}
            {isSpeaking ? (
              <ellipse
                cx="80"
                cy="86"
                rx="8"
                ry={Math.max(2.2, mouthOpenness * 0.58)}
                fill="#7f1d1d"
                stroke="#b45353"
                strokeWidth="1.2"
              />
            ) : (
              <path
                d="M71 85 Q80 90 89 85"
                stroke="#9a4b4b"
                strokeWidth="2.2"
                fill="none"
                strokeLinecap="round"
              />
            )}
          </svg>
        </div>

        {/* Subtle voice wave bars when speaking */}
        <div className="h-4 mt-2 flex items-center justify-center gap-1">
          {isSpeaking ? (
            [0.45, 0.9, 0.65, 1, 0.55].map((scale, i) => (
              <span
                key={i}
                className="w-1 rounded-full bg-blue-400 transition-all duration-150"
                style={{
                  height: `${Math.max(4, Math.round((speechLevel || 0.5) * 14 * scale))}px`
                }}
              />
            ))
          ) : (
            <span className="text-[11px] text-slate-400">
              {isListening ? 'Listening to your response' : 'Simulated AI interviewer'}
            </span>
          )}
        </div>
      </div>

      {/* Bottom nameplate & TTS controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 z-10">
        <div>
          <p className="text-sm font-semibold text-slate-100 leading-tight">Alex</p>
          <p className="text-[11px] text-slate-400">AI Technical Interviewer</p>
        </div>

        <div className="flex items-center gap-1">
          {isSpeaking && voiceActive && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onInterrupt}
              className="h-8 px-2.5 text-xs bg-amber-500/15 border-amber-500/40 text-amber-200 hover:bg-amber-500/25"
              title="Stop AI and speak"
            >
              <Hand className="w-3.5 h-3.5 mr-1" />
              Interrupt
            </Button>
          )}
          {ttsEnabled && ttsSupported && !isFinished && (
            <>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={onReplay}
                className="h-8 w-8 p-0 text-slate-300 hover:bg-slate-800 hover:text-white"
                title="Replay current question"
              >
                <Volume2 className="w-4 h-4" />
              </Button>
              {voiceState === 'ai_speaking' && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={onPause}
                  className="h-8 w-8 p-0 text-slate-300 hover:bg-slate-800 hover:text-white"
                  title="Pause AI speech"
                >
                  <Pause className="w-4 h-4" />
                </Button>
              )}
              {voiceState === 'paused' && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={onResume}
                  className="h-8 w-8 p-0 text-slate-300 hover:bg-slate-800 hover:text-white"
                  title="Resume AI speech"
                >
                  <Play className="w-4 h-4" />
                </Button>
              )}
              {(voiceState === 'ai_speaking' || voiceState === 'paused') && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={onStop}
                  className="h-8 w-8 p-0 text-slate-300 hover:bg-slate-800 hover:text-white"
                  title="Stop AI speech"
                >
                  <X className="w-4 h-4" />
                </Button>
              )}
            </>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onToggleTts}
            className="h-8 w-8 p-0 text-slate-300 hover:bg-slate-800 hover:text-white"
            title={ttsEnabled ? 'Mute AI voice' : 'Unmute AI voice'}
          >
            {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
          </Button>
        </div>
      </div>
    </div>
  );
}
