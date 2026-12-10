/**
 * Browser Voice Conversation Pipeline
 * Combines Web Audio API (echoCancellation + noiseSuppression + VAD + delivery telemetry)
 * with Web Speech API (SpeechRecognition + sentence-chunked SpeechSynthesis)
 * using echo-safe turn taking and smart pause detection.
 * Note: Never records or stores raw audio.
 */

export function getVoiceCapabilities() {
  if (typeof window === 'undefined') {
    return { stt: false, tts: false, mediaDevices: false, audioContext: false };
  }
  return {
    stt: Boolean(window.SpeechRecognition || window.webkitSpeechRecognition),
    tts: Boolean(window.speechSynthesis),
    mediaDevices: Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    audioContext: Boolean(window.AudioContext || window.webkitAudioContext)
  };
}

export function isEndInterviewCommand(text) {
  const lower = String(text || '').trim().toLowerCase();
  if (!lower) return false;
  return (
    /\b(end|stop|finish|complete|quit|terminate)\s+(the\s+)?interview(\s+now)?\b/i.test(lower) ||
    /^(end|stop|finish)\s+(now|please|it)\b/i.test(lower) ||
    /\b(let'?s\s+stop|that'?s\s+enough|i\s+want\s+to\s+end(\s+the\s+interview)?|wrap\s+up\s+(the\s+)?interview)\b/i.test(lower)
  );
}

export function looksIncompleteUtterance(text) {
  const clean = String(text || '').trim();
  if (!clean) return true;
  if (isEndInterviewCommand(clean)) return false;
  const lower = clean.toLowerCase();
  const words = clean.split(/\s+/).filter(Boolean);

  if (/^((um+|uh+|hmm+|well|let me think|hold on|one second|wait(\s+a\s+(sec|second|moment))?|give me a\s+(moment|second))[\s,]*)+[.!?]*$/i.test(lower)) {
    return true;
  }
  if (words.length < 2 && !/\b(yes|no|skip|pass|repeat|clarify|help|stop|done)\b/i.test(lower)) {
    return true;
  }
  if (/[,;:\-]$/.test(clean)) {
    return true;
  }
  // Only delay for trailing conjunctions/fillers (never "that", which ends natural answers like "I worked on that")
  if (words.length <= 6 && /\b(and|or|but|so|because|since|although|whereas|like|um|uh)$/i.test(lower)) {
    return true;
  }
  return false;
}

export function splitIntoSentences(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const matches = clean.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g);
  return (matches || [clean]).map(s => s.trim()).filter(Boolean);
}

export function pickPreferredVoice(voices = []) {
  if (!voices.length) return null;
  const english = voices.filter(v => /^en[-_]/i.test(v.lang));
  const pool = english.length ? english : voices;

  const preferredPatterns = [
    /Microsoft.*Online.*Natural/i,
    /Google US English/i,
    /Google UK English/i,
    /Natural/i,
    /Samantha|Daniel|Karen|Alex/i
  ];

  for (const pattern of preferredPatterns) {
    const found = pool.find(v => pattern.test(v.name));
    if (found) return found;
  }
  return pool.find(v => v.default) || pool[0];
}

function createEmptyTurnTelemetry() {
  return {
    turnStartedAt: 0,
    firstSpeechAt: 0,
    lastSpeechAt: 0,
    inSpeechSegment: false,
    longPauseCount: 0,
    totalPauseMs: 0,
    maxPauseMs: 0,
    incompletePauseCount: 0,
    interruptedAi: false,
    recognitionRestartCount: 0,
    rmsCount: 0,
    rmsSum: 0,
    rmsSumSquares: 0
  };
}

export class VoiceConversationController {
  constructor(callbacks = {}, options = {}) {
    this.callbacks = callbacks;
    this.silenceThresholdMs = Math.max(1200, Number(options.silenceThresholdMs) || 3000);
    this.incompleteSilenceThresholdMs = Math.max(
      this.silenceThresholdMs + 900,
      Number(options.incompleteSilenceThresholdMs) || 4200
    );
    this.state = 'idle'; // idle | ai_speaking | listening | thinking_pause | processing | paused
    this.allowBargeIn = false;
    this.destroyed = false;

    this.stream = null;
    this.audioCtx = null;
    this.analyser = null;
    this.vadTimer = null;
    this.silenceTimer = null;
    this.listenDelayTimer = null;
    this.micSessionGen = 0;
    this.pendingMicPromise = null;
    this.micAvailable = false;

    this.recognition = null;
    this.recognitionGen = 0;
    this.playbackGen = 0;
    this.speechPulseTimer = null;
    this.ttsPollTimer = null;
    this.restartAttempts = 0;

    this.baseDraft = '';
    this.committedTranscript = '';
    this.interimTranscript = '';
    this.lastSpeechAt = 0;
    this.lastTranscriptAt = 0;
    this.vadSpeechFrames = 0;
    this.noiseFloor = 0.025;
    this.incompleteRetryUsed = false;
    this.bargeInFrames = 0;
    this.preferredVoice = null;
    this.ttsWatchdogTimer = null;

    this.telemetry = createEmptyTurnTelemetry();

    this._initVoiceSelection();
  }

  _initVoiceSelection() {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices?.() || [];
      if (voices.length) {
        this.preferredVoice = pickPreferredVoice(voices);
      }
    };
    loadVoices();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
      this._onVoicesChanged = loadVoices;
    }
  }

  _setState(nextState) {
    if (this.destroyed && nextState !== 'idle') return;
    if (this.state !== nextState) {
      this.state = nextState;
      this.callbacks.onStateChange?.(nextState);
    }
  }

  setBargeInEnabled(enabled) {
    this.allowBargeIn = Boolean(enabled);
  }

  setBaseDraft(text) {
    this.baseDraft = String(text || '').trim();
    this.committedTranscript = '';
    this.interimTranscript = '';
  }

  syncEditedDraft(text) {
    this.setBaseDraft(text);
    const now = Date.now();
    this.lastSpeechAt = now;
    this.lastTranscriptAt = now;
    if (this.state === 'listening' || this.state === 'thinking_pause') {
      this._scheduleSilenceCheck();
    }
  }

  noteUserActivity() {
    const now = Date.now();
    this.lastSpeechAt = now;
    this.lastTranscriptAt = now;
    if ((this.state === 'listening' || this.state === 'thinking_pause') && this.getCurrentTranscript()) {
      this._scheduleSilenceCheck();
    }
  }

  _clearTranscriptBuffers() {
    this.baseDraft = '';
    this.committedTranscript = '';
    this.interimTranscript = '';
  }

  clearTranscript() {
    this._clearTranscriptBuffers();
  }

  getCurrentTranscript() {
    return [this.baseDraft, this.committedTranscript, this.interimTranscript]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  _resetTurnTelemetry({ keepInterrupted = false } = {}) {
    const prevInterrupted = keepInterrupted ? this.telemetry.interruptedAi : false;
    this.telemetry = createEmptyTurnTelemetry();
    this.telemetry.turnStartedAt = Date.now();
    this.telemetry.interruptedAi = prevInterrupted;
    this.incompleteRetryUsed = false;
  }

  _recordSpeechEvent(rms = null) {
    const now = Date.now();
    const t = this.telemetry;
    if (!t.turnStartedAt) t.turnStartedAt = now;

    if (!t.firstSpeechAt) {
      t.firstSpeechAt = now;
    } else if (t.lastSpeechAt > 0) {
      const gap = now - t.lastSpeechAt;
      // Gaps >= 1800ms between spoken segments represent measurable hesitation pauses
      if (gap >= 1800 && !t.inSpeechSegment) {
        t.longPauseCount += 1;
        t.totalPauseMs += gap;
        if (gap > t.maxPauseMs) t.maxPauseMs = gap;
      }
    }

    t.lastSpeechAt = now;
    t.inSpeechSegment = true;

    if (typeof rms === 'number' && rms > 0.025) {
      t.rmsCount += 1;
      t.rmsSum += rms;
      t.rmsSumSquares += rms * rms;
    }
  }

  getTurnMetricsSnapshot() {
    const t = this.telemetry;
    const now = Date.now();
    const spanEnd = t.lastSpeechAt || now;
    const activeSpeakingMs = t.firstSpeechAt
      ? Math.max(0, (spanEnd - t.firstSpeechAt) - t.totalPauseMs)
      : 0;
    const totalTurnMs = t.turnStartedAt ? Math.max(0, spanEnd - t.turnStartedAt) : 0;

    let volumeMean = null;
    let volumeCv = null;
    if (t.rmsCount >= 5 && t.rmsSum > 0) {
      volumeMean = t.rmsSum / t.rmsCount;
      const variance = Math.max(0, (t.rmsSumSquares / t.rmsCount) - (volumeMean * volumeMean));
      const stdDev = Math.sqrt(variance);
      volumeCv = Math.round((stdDev / volumeMean) * 1000) / 1000;
      volumeMean = Math.round(volumeMean * 1000) / 1000;
    }

    return {
      inputMode: 'voice',
      micAvailable: this.micAvailable,
      durationMs: totalTurnMs,
      activeSpeakingMs,
      longPauseCount: t.longPauseCount,
      totalPauseMs: t.totalPauseMs,
      maxPauseMs: t.maxPauseMs,
      incompletePauseCount: t.incompletePauseCount,
      interruptedAi: t.interruptedAi,
      recognitionRestartCount: t.recognitionRestartCount,
      volumeSampleCount: t.rmsCount,
      volumeMean,
      volumeCv
    };
  }

  async startMicrophoneMonitor() {
    if (this.destroyed) return false;
    if (this.stream) {
      this.micAvailable = true;
      return true;
    }
    if (this.pendingMicPromise) return this.pendingMicPromise;

    const caps = getVoiceCapabilities();
    if (!caps.mediaDevices) {
      this.micAvailable = false;
      this.callbacks.onError?.('Microphone capture (getUserMedia) is unavailable in this browser. Text mode remains active.');
      return false;
    }

    const sessionGen = ++this.micSessionGen;

    this.pendingMicPromise = (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });

        if (this.destroyed || sessionGen !== this.micSessionGen) {
          stream.getTracks().forEach(t => t.stop());
          return false;
        }

        this.stream = stream;
        this.micAvailable = true;

        if (caps.audioContext) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          const audioCtx = new AudioCtx();
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);

          if (this.destroyed || sessionGen !== this.micSessionGen) {
            try { audioCtx.close(); } catch (e) {}
            stream.getTracks().forEach(t => t.stop());
            this.stream = null;
            this.micAvailable = false;
            return false;
          }

          this.audioCtx = audioCtx;
          this.analyser = analyser;
          this._startVadLoop();
        }
        return true;
      } catch (err) {
        this.micAvailable = false;
        if (!this.destroyed && sessionGen === this.micSessionGen) {
          const msg = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError'
            ? 'Microphone permission was denied. Allow microphone access in browser settings or use Text mode.'
            : `Microphone unavailable (${err?.message || 'permission or device error'}). Text mode remains active.`;
          this.callbacks.onError?.(msg);
        }
        return false;
      } finally {
        this.pendingMicPromise = null;
      }
    })();

    return this.pendingMicPromise;
  }

  _startVadLoop() {
    if (this.vadTimer) clearInterval(this.vadTimer);
    const buffer = new Uint8Array(this.analyser.fftSize);

    this.vadTimer = setInterval(() => {
      if (!this.analyser || this.destroyed) return;
      this.analyser.getByteTimeDomainData(buffer);

      let sumSquares = 0;
      for (let i = 0; i < buffer.length; i++) {
        const normalized = (buffer[i] - 128) / 128;
        sumSquares += normalized * normalized;
      }
      const rms = Math.sqrt(sumSquares / buffer.length);
      this.callbacks.onMicLevel?.(Math.min(1, rms * 5));

      if (this.state === 'ai_speaking' && this.allowBargeIn) {
        if (rms > 0.065) {
          this.bargeInFrames += 1;
          if (this.bargeInFrames >= 4) {
            this.bargeInFrames = 0;
            this.interruptAndListen();
          }
        } else {
          this.bargeInFrames = 0;
        }
      } else {
        this.bargeInFrames = 0;
      }

      if (this.state === 'listening' || this.state === 'thinking_pause') {
        const speechThreshold = Math.max(0.068, this.noiseFloor * 2.4);
        if (rms > speechThreshold) {
          this.vadSpeechFrames += 1;
          // Require >= 2 consecutive active frames above adaptive noise floor so ambient pops don't starve submission
          if (this.vadSpeechFrames >= 2) {
            this.lastSpeechAt = Date.now();
            this._recordSpeechEvent(rms);
          }
        } else {
          this.vadSpeechFrames = 0;
          // Gently adapt ambient noise floor while candidate is quiet
          this.noiseFloor = Math.min(0.045, Math.max(0.012, this.noiseFloor * 0.94 + rms * 0.06));
          if (this.telemetry.lastSpeechAt && Date.now() - this.telemetry.lastSpeechAt > 900) {
            this.telemetry.inSpeechSegment = false;
          }
        }
      }
    }, 80);
  }

  stopMicrophoneMonitor() {
    this.micSessionGen += 1;
    this.micAvailable = false;
    if (this.vadTimer) {
      clearInterval(this.vadTimer);
      this.vadTimer = null;
    }
    if (this.audioCtx) {
      try {
        this.audioCtx.close();
      } catch (e) {}
      this.audioCtx = null;
      this.analyser = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
    this.callbacks.onMicLevel?.(0);
  }

  _clearSilenceTimer() {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
  }

  _clearListenDelayTimer() {
    if (this.listenDelayTimer) {
      clearTimeout(this.listenDelayTimer);
      this.listenDelayTimer = null;
    }
  }

  _clearTtsWatchdog() {
    if (this.ttsWatchdogTimer) {
      clearTimeout(this.ttsWatchdogTimer);
      this.ttsWatchdogTimer = null;
    }
    if (this.ttsPollTimer) {
      clearInterval(this.ttsPollTimer);
      this.ttsPollTimer = null;
    }
  }

  _startSpeechPulse() {
    this._stopSpeechPulse();
    let phase = 0;
    this.callbacks.onSpeechActivity?.(true, 0.65);
    this.speechPulseTimer = setInterval(() => {
      if (this.destroyed || this.state !== 'ai_speaking') {
        this._stopSpeechPulse();
        return;
      }
      phase = (phase + 1) % 4;
      const levels = [0.45, 0.85, 0.35, 0.75];
      this.callbacks.onSpeechActivity?.(true, levels[phase]);
    }, 150);
  }

  _stopSpeechPulse() {
    if (this.speechPulseTimer) {
      clearInterval(this.speechPulseTimer);
      this.speechPulseTimer = null;
    }
    this.callbacks.onSpeechActivity?.(false, 0);
  }

  _scheduleSilenceCheck() {
    this._clearSilenceTimer();
    if (this.destroyed) return;
    if (this.state === 'processing' || this.state === 'ai_speaking' || this.state === 'paused') return;
    const currentText = this.getCurrentTranscript();
    if (!currentText) return;

    const incomplete = looksIncompleteUtterance(currentText) && !this.incompleteRetryUsed;
    const delayMs = incomplete ? this.incompleteSilenceThresholdMs : this.silenceThresholdMs;

    if (incomplete && this.state === 'listening') {
      this.telemetry.incompletePauseCount += 1;
      this._setState('thinking_pause');
    }

    const lastActivity = Math.max(this.lastSpeechAt || 0, this.lastTranscriptAt || 0);
    // Prevent ambient VAD noise alone from extending silence more than 1500ms past last spoken transcript change
    const maxVadDeadline = this.lastTranscriptAt
      ? this.lastTranscriptAt + delayMs + 1500
      : Number.POSITIVE_INFINITY;
    const effectiveActivity = Math.min(lastActivity, maxVadDeadline - delayMs);
    const alreadyQuietMs = effectiveActivity > 0 ? Math.max(0, Date.now() - effectiveActivity) : 0;
    const waitMs = Math.max(250, delayMs - alreadyQuietMs);

    this.silenceTimer = setTimeout(() => {
      if (this.destroyed) return;
      if (this.state !== 'listening' && this.state !== 'thinking_pause') return;
      const latestActivity = Math.max(this.lastSpeechAt || 0, this.lastTranscriptAt || 0);
      const transcriptIdleMs = this.lastTranscriptAt ? Date.now() - this.lastTranscriptAt : delayMs;
      const effectiveLatest = Math.min(latestActivity, (this.lastTranscriptAt || Date.now()) + 1500);
      const elapsed = effectiveLatest > 0 ? Date.now() - effectiveLatest : delayMs;
      if (elapsed < delayMs - 200 && transcriptIdleMs < delayMs + 1500) {
        this._scheduleSilenceCheck();
        return;
      }

      const finalTranscript = this.getCurrentTranscript();
      if (!finalTranscript) return;

      if (/^((um+|uh+|hmm+)[.,!?\s]*)+$/i.test(finalTranscript)) {
        this._setState('thinking_pause');
        return;
      }

      // If this timed out in thinking_pause without additional speech, submit cleanly rather than wedging the turn
      const forceSubmit = this.state === 'thinking_pause' || this.incompleteRetryUsed;
      this._submitCapturedTurn(finalTranscript, { forceSubmit });
    }, waitMs);
  }

  _submitCapturedTurn(transcript, { forceSubmit = false } = {}) {
    if (this.destroyed || this.state === 'processing') return;
    const metricsSnapshot = this.getTurnMetricsSnapshot();
    this._clearSilenceTimer();
    this.stopListening({ keepState: true });
    this._setState('processing');
    // Retain captured transcript in baseDraft until caller confirms successful submission
    this.baseDraft = String(transcript || '').trim();
    this.committedTranscript = '';
    this.interimTranscript = '';
    this._resetTurnTelemetry();
    this.callbacks.onTurnComplete?.(transcript, metricsSnapshot, { forceSubmit });
  }

  flushCurrentTurn() {
    if (this.destroyed || this.state === 'processing') return;
    const transcript = this.getCurrentTranscript();
    if (!transcript) return;
    this._submitCapturedTurn(transcript, { forceSubmit: true });
  }

  async startListening({ preserveDraft = false, isRestart = false, fromWaitRetry = false } = {}) {
    if (this.destroyed) return false;
    this._clearListenDelayTimer();

    const caps = getVoiceCapabilities();
    if (!caps.stt) {
      this.callbacks.onError?.('Speech recognition is not supported in this browser. Please use Text mode.');
      return false;
    }

    const micOk = await this.startMicrophoneMonitor();
    if (!micOk || this.destroyed) return false;

    if (!preserveDraft) {
      this.committedTranscript = '';
      this.interimTranscript = '';
      this.incompleteRetryUsed = false;
      this.lastTranscriptAt = 0;
    }
    if (fromWaitRetry) {
      this.incompleteRetryUsed = true;
    }
    if (!isRestart && !preserveDraft) {
      this._resetTurnTelemetry({ keepInterrupted: true });
      this.restartAttempts = 0;
    } else if (!this.telemetry.turnStartedAt) {
      this.telemetry.turnStartedAt = Date.now();
    }

    this._stopRecognitionOnly({
      keepSilenceTimer: Boolean(this.getCurrentTranscript()) && (isRestart || preserveDraft),
      skipStopCall: isRestart
    });
    const gen = ++this.recognitionGen;

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new Recognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.continuous = true;

    // Never push lastSpeechAt forward on an automatic Chrome SpeechRecognition restart
    // when a transcript is already captured, otherwise restarts delay/starve silence submission.
    if (!isRestart || !this.getCurrentTranscript()) {
      this.lastSpeechAt = Date.now();
    }
    if (this.state !== 'thinking_pause') {
      this._setState('listening');
    }

    recognition.onresult = (event) => {
      if (this.destroyed || gen !== this.recognitionGen) return;
      if (this.state === 'ai_speaking' || this.state === 'processing' || this.state === 'paused') {
        return;
      }

      let finalizedDelta = '';
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalizedDelta += piece + ' ';
        } else {
          interim += piece;
        }
      }

      const prevCombined = this.getCurrentTranscript();
      if (finalizedDelta.trim()) {
        this.committedTranscript = [this.committedTranscript, finalizedDelta.trim()]
          .filter(Boolean)
          .join(' ')
          .trim();
      }
      this.interimTranscript = interim.trim();
      const combined = this.getCurrentTranscript();
      this.restartAttempts = 0;

      if (combined && combined !== prevCombined) {
        const now = Date.now();
        this.lastSpeechAt = now;
        this.lastTranscriptAt = now;
        this._recordSpeechEvent(null);
      }

      this.callbacks.onTranscriptChange?.(combined, Boolean(this.interimTranscript));

      if (this.state === 'thinking_pause' && !looksIncompleteUtterance(combined)) {
        this._setState('listening');
      }
      this._scheduleSilenceCheck();
    };

    recognition.onerror = (event) => {
      if (this.destroyed || gen !== this.recognitionGen) return;
      if (event.error === 'no-speech' || event.error === 'aborted') {
        return;
      }
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        this.callbacks.onError?.('Microphone permission denied for speech recognition. Text mode remains active.');
        this.stopListening();
        return;
      }
      this.callbacks.onError?.(`Speech recognition error (${event.error}). You can edit or type your answer below.`);
    };

    recognition.onend = () => {
      if (this.destroyed || gen !== this.recognitionGen) return;
      if (this.state === 'listening' || this.state === 'thinking_pause') {
        this.telemetry.recognitionRestartCount += 1;
        // Promote committed AND trailing interim words into baseDraft so no words are lost across restarts
        const combined = this.getCurrentTranscript();
        if (combined) {
          this.baseDraft = combined;
        }
        this.committedTranscript = '';
        this.interimTranscript = '';
        this.recognition = null;

        // Re-ensure silence submission timer is scheduled across recognition restarts
        if (this.getCurrentTranscript()) {
          if (!this.lastTranscriptAt) this.lastTranscriptAt = Date.now();
          if (!this.lastSpeechAt) this.lastSpeechAt = Date.now();
          this._scheduleSilenceCheck();
        }

        this._clearListenDelayTimer();
        const restartDelay = Math.min(600, 220 + this.restartAttempts * 140);
        this.listenDelayTimer = setTimeout(() => {
          if (!this.destroyed && gen === this.recognitionGen &&
              (this.state === 'listening' || this.state === 'thinking_pause')) {
            this.startListening({ preserveDraft: true, isRestart: true });
          }
        }, restartDelay);
      }
    };

    this.recognition = recognition;
    try {
      recognition.start();
      this.restartAttempts = 0;
      // Preserve/reschedule auto-submission if draft text already exists across recognition restart or wait-retry
      if (this.getCurrentTranscript()) {
        if (!this.lastTranscriptAt) this.lastTranscriptAt = Date.now();
        if (!this.lastSpeechAt) this.lastSpeechAt = Date.now();
        this._scheduleSilenceCheck();
      }
      return true;
    } catch (err) {
      // Do NOT flip state to 'idle' or kill silenceTimer if a transcript is already captured or restart retries remain
      this.restartAttempts += 1;
      if (this.getCurrentTranscript()) {
        this._scheduleSilenceCheck();
      }
      if (this.restartAttempts <= 3 && !this.destroyed && (this.state === 'listening' || this.state === 'thinking_pause')) {
        this._clearListenDelayTimer();
        this.listenDelayTimer = setTimeout(() => {
          if (!this.destroyed && (this.state === 'listening' || this.state === 'thinking_pause')) {
            this.startListening({ preserveDraft: true, isRestart: true });
          }
        }, 320 * this.restartAttempts);
        return true;
      }
      this.callbacks.onError?.('Could not restart speech recognition automatically. You can submit your transcript below or retry mic.');
      return false;
    }
  }

  _stopRecognitionOnly({ keepSilenceTimer = false, skipStopCall = false } = {}) {
    this.recognitionGen += 1;
    if (!keepSilenceTimer) {
      this._clearSilenceTimer();
    }
    this._clearListenDelayTimer();
    if (this.recognition) {
      try {
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        if (!skipStopCall) {
          this.recognition.stop();
        }
      } catch (e) {}
      this.recognition = null;
    }
  }

  stopListening({ keepState = false } = {}) {
    this._stopRecognitionOnly();
    if (!keepState && (this.state === 'listening' || this.state === 'thinking_pause')) {
      this._setState('idle');
    }
  }

  speak(text, { autoListenAfter = false, onFinished = null } = {}) {
    if (this.destroyed) return;
    const caps = getVoiceCapabilities();
    const clean = String(text || '').trim();
    if (!caps.tts || !clean) {
      if (autoListenAfter) {
        this.startListening({ preserveDraft: true });
      } else {
        this._setState('idle');
      }
      onFinished?.();
      return;
    }

    this._stopRecognitionOnly();
    this._clearTtsWatchdog();
    window.speechSynthesis.cancel();

    const playId = ++this.playbackGen;
    const sentences = splitIntoSentences(clean);
    let idx = 0;

    this._setState('ai_speaking');
    this._startSpeechPulse();

    const finishPlayback = () => {
      this._clearTtsWatchdog();
      this._stopSpeechPulse();
      if (this.destroyed || playId !== this.playbackGen) return;
      onFinished?.();
      if (autoListenAfter) {
        this._clearListenDelayTimer();
        this.listenDelayTimer = setTimeout(() => {
          if (!this.destroyed && playId === this.playbackGen && this.state === 'ai_speaking') {
            this.startListening({ preserveDraft: true });
          }
        }, 250);
      } else {
        this._setState('idle');
      }
    };

    const speakNext = () => {
      this._clearTtsWatchdog();
      if (this.destroyed || playId !== this.playbackGen) {
        this._stopSpeechPulse();
        return;
      }
      if (idx >= sentences.length) {
        finishPlayback();
        return;
      }

      const sentence = sentences[idx++];
      const utterance = new SpeechSynthesisUtterance(sentence);
      if (this.preferredVoice) {
        utterance.voice = this.preferredVoice;
      }
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      let settled = false;
      const advanceOnce = () => {
        if (settled) return;
        settled = true;
        this._clearTtsWatchdog();
        if (this.destroyed || playId !== this.playbackGen) return;
        speakNext();
      };

      utterance.onboundary = () => {
        if (this.destroyed || playId !== this.playbackGen) return;
        this.callbacks.onSpeechActivity?.(true, 0.9);
      };
      utterance.onend = advanceOnce;
      utterance.onerror = () => {
        if (settled) return;
        settled = true;
        this._clearTtsWatchdog();
        if (this.destroyed || playId !== this.playbackGen) return;
        // On browser TTS error/autoplay block, still transition smoothly to listening instead of deadlocking
        finishPlayback();
      };

      // Chrome watchdog: prevent silent onend drops from locking state in ai_speaking indefinitely
      const wordCount = sentence.split(/\s+/).filter(Boolean).length;
      const maxSentenceMs = Math.max(9000, wordCount * 750 + 3500);
      this.ttsWatchdogTimer = setTimeout(() => {
        if (!settled && !this.destroyed && playId === this.playbackGen && this.state === 'ai_speaking') {
          try { window.speechSynthesis.cancel(); } catch (e) {}
          advanceOnce();
        }
      }, maxSentenceMs);

      const startedAt = Date.now();
      this.ttsPollTimer = setInterval(() => {
        if (settled || this.destroyed || playId !== this.playbackGen || this.state !== 'ai_speaking') {
          if (this.ttsPollTimer) {
            clearInterval(this.ttsPollTimer);
            this.ttsPollTimer = null;
          }
          return;
        }
        if (typeof window !== 'undefined' && window.speechSynthesis) {
          if (window.speechSynthesis.paused) {
            try { window.speechSynthesis.resume(); } catch (e) {}
          }
          if (Date.now() - startedAt > 450 && !window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
            advanceOnce();
          }
        }
      }, 250);

      try {
        window.speechSynthesis.speak(utterance);
      } catch (e) {
        finishPlayback();
      }
    };

    speakNext();
  }

  pauseSpeaking() {
    if (typeof window !== 'undefined' && window.speechSynthesis?.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      this._stopSpeechPulse();
      this._setState('paused');
    }
  }

  resumeSpeaking() {
    if (typeof window !== 'undefined' && window.speechSynthesis?.paused) {
      window.speechSynthesis.resume();
      this._setState('ai_speaking');
      this._startSpeechPulse();
    }
  }

  stopSpeaking() {
    this.playbackGen += 1;
    this._clearTtsWatchdog();
    this._clearListenDelayTimer();
    this._stopSpeechPulse();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (this.state === 'ai_speaking' || this.state === 'paused') {
      this._setState('idle');
    }
  }

  interruptAndListen() {
    if (this.destroyed) return;
    this.telemetry.interruptedAi = true;
    const genAtCall = this.playbackGen + 1;
    this.stopSpeaking();
    this._clearListenDelayTimer();
    this.listenDelayTimer = setTimeout(() => {
      if (!this.destroyed && this.playbackGen === genAtCall && this.state === 'idle') {
        this.startListening({ preserveDraft: true });
      }
    }, 180);
  }

  pauseConversation() {
    this.stopSpeaking();
    this.stopListening({ keepState: true });
    this._setState('paused');
  }

  destroy() {
    this.destroyed = true;
    this.playbackGen += 1;
    this._clearTtsWatchdog();
    this._stopSpeechPulse();
    this._stopRecognitionOnly();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      if (this._onVoicesChanged && typeof window.speechSynthesis.removeEventListener === 'function') {
        window.speechSynthesis.removeEventListener('voiceschanged', this._onVoicesChanged);
      }
    }
    this.stopMicrophoneMonitor();
    this.state = 'idle';
  }
}
