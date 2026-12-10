import React, { useEffect, useRef, useState } from 'react';
import { Video, VideoOff, Mic, MicOff, User } from 'lucide-react';
import { Button } from '../ui/button';

export default function CandidateCameraPanel({
  candidateName = 'Candidate',
  voiceActive = false,
  voiceState = 'idle',
  micLevel = 0,
  onStartVoice,
  onStopVoice
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const camGenRef = useRef(0);
  const mountedRef = useRef(true);

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const cameraSupported = typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  const stopCameraStream = () => {
    camGenRef.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (mountedRef.current) {
      setCameraOn(false);
      setCameraStarting(false);
    }
  };

  const startCamera = async () => {
    if (!cameraSupported) {
      setCameraError('Camera access is not supported in this browser.');
      return;
    }
    if (cameraStarting || cameraOn) return;

    const gen = ++camGenRef.current;
    setCameraStarting(true);
    setCameraError('');

    try {
      // Request video only; audio lifecycle stays cleanly owned by voicePipeline.js
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      if (!mountedRef.current || gen !== camGenRef.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }

      streamRef.current = stream;
      setCameraOn(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      if (!mountedRef.current || gen !== camGenRef.current) return;
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setCameraError('Camera permission denied. You can continue the interview with voice or text.');
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        setCameraError('No camera detected on this device. Continuing without video preview.');
      } else {
        setCameraError(`Camera unavailable (${err?.message || 'device error'}).`);
      }
      setCameraOn(false);
    } finally {
      if (mountedRef.current && gen === camGenRef.current) {
        setCameraStarting(false);
      }
    }
  };

  // Attach stream whenever video element renders with active stream
  useEffect(() => {
    if (cameraOn && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraOn]);

  useEffect(() => {
    mountedRef.current = true;
    // Attempt non-blocking camera preview on mount when supported
    if (cameraSupported) {
      startCamera();
    }
    return () => {
      mountedRef.current = false;
      stopCameraStream();
    };
  }, []);

  const isListening = voiceActive && (voiceState === 'listening' || voiceState === 'thinking_pause');
  const isProcessing = voiceActive && voiceState === 'processing';
  const isAiSpeaking = voiceActive && voiceState === 'ai_speaking';
  const candidateSpeaking = isListening && micLevel > 0.14;

  return (
    <div className="relative rounded-xl bg-slate-900 border border-slate-800 overflow-hidden flex flex-col justify-between min-h-[240px]">
      {/* Live Video Preview or Clean Fallback */}
      <div className="relative flex-1 bg-slate-950 flex items-center justify-center min-h-[190px]">
        {cameraOn ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover -scale-x-100 max-h-[260px]"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-center px-4 py-6">
            <div className="w-16 h-16 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center mb-2">
              <User className="w-8 h-8 text-slate-400" />
            </div>
            <p className="text-xs font-medium text-slate-300">
              {cameraStarting ? 'Starting camera...' : 'Camera is off'}
            </p>
            {cameraError && (
              <p className="text-[11px] text-amber-300 mt-1 max-w-xs">{cameraError}</p>
            )}
          </div>
        )}

        {/* Top overlay badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-950/75 text-slate-200 border border-slate-700/80 backdrop-blur-sm">
            Local Preview (Not Recorded)
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border backdrop-blur-sm ${
              candidateSpeaking
                ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50'
                : isListening
                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-950/80 text-slate-300 border-slate-700/80'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${
              candidateSpeaking ? 'bg-emerald-400 animate-ping' :
              isListening ? 'bg-emerald-400' : 'bg-slate-500'
            }`} />
            {candidateSpeaking ? 'Speaking' : isListening ? 'Listening' : isProcessing ? 'Processing answer' : isAiSpeaking ? 'AI speaking' : 'Mic Off'}
          </span>
        </div>
      </div>

      {/* Bottom control bar */}
      <div className="p-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="truncate">
            <p className="text-sm font-semibold text-slate-100 truncate">{candidateName}</p>
            <p className="text-[11px] text-slate-400">Candidate</p>
          </div>
          {voiceActive && (
            <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden" title="Live microphone level">
              <div
                className="h-full bg-emerald-400 transition-all duration-75"
                style={{ width: `${Math.min(100, Math.round(micLevel * 100))}%` }}
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => (cameraOn ? stopCameraStream() : startCamera())}
            disabled={cameraStarting}
            className={`h-8 px-2.5 text-xs ${
              cameraOn
                ? 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                : 'bg-rose-500/15 border-rose-500/40 text-rose-200 hover:bg-rose-500/25'
            }`}
            title={cameraOn ? 'Turn Camera Off' : 'Turn Camera On'}
          >
            {cameraOn ? <Video className="w-3.5 h-3.5 mr-1" /> : <VideoOff className="w-3.5 h-3.5 mr-1" />}
            {cameraOn ? 'Cam On' : 'Cam Off'}
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => (voiceActive ? onStopVoice?.() : onStartVoice?.())}
            className={`h-8 px-2.5 text-xs ${
              voiceActive
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/30'
                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
            title={voiceActive ? 'Stop Voice Microphone' : 'Start Voice Microphone'}
          >
            {voiceActive ? <Mic className="w-3.5 h-3.5 mr-1" /> : <MicOff className="w-3.5 h-3.5 mr-1" />}
            {voiceActive ? 'Mic On' : 'Mic Off'}
          </Button>
        </div>
      </div>
    </div>
  );
}
