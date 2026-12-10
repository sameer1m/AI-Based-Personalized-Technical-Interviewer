/**
 * Genuine Speaking Confidence Analysis Service
 *
 * Computes measurable speech delivery indicators from browser Web Speech transcripts
 * and non-recording microphone telemetry (WPM, pauses, filler words, continuity,
 * RMS volume variability, and verbal certainty markers).
 *
 * Design & Fairness guarantees:
 * - Never stores raw audio or uses facial/webcam data.
 * - Keeps speaking confidence completely separate from technical-answer correctness.
 * - Does not penalize deliberate thinking pauses, accents, or steady quiet/loud mic volume.
 * - Returns explicit "Not Assessed" for text-only interviews and "Insufficient Data"
 *   when microphone/speech telemetry is unavailable or too short to measure reliably.
 */

const SIMPLE_FILLERS = ['um', 'uh', 'er', 'ah', 'hmm', 'actually', 'basically', 'literally'];
const PHRASE_FILLERS = ['you know', 'sort of', 'kind of', 'i mean'];

const HEDGE_PHRASES = [
  'i think',
  'maybe',
  'probably',
  'i guess',
  "i'm not sure",
  'im not sure',
  'not really sure',
  'not sure if',
  'might be',
  'could be wrong',
  'i suppose'
];

const CERTAINTY_MARKERS = [
  'because',
  'specifically',
  'for example',
  'for instance',
  'the reason',
  'as a result',
  'therefore',
  'in practice',
  'this works by',
  'compared to',
  'the advantage',
  'the trade-off'
];

const EXCLUDED_INTENTS = new Set(['end_interview', 'repeat', 'clarification']);

function round1(value) {
  return Math.round(value * 10) / 10;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function countPatternOccurrences(lowerText, phrase) {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
  const matches = lowerText.match(regex);
  return matches ? matches.length : 0;
}

/**
 * Count filler occurrences of "like" while avoiding common verb/comparison uses
 * ("I like Python", "would like to", "works like a queue").
 */
function countFillerLike(lowerText) {
  const matches = lowerText.match(
    /(?:,\s*like\s*,|(?:^|\s)(?:and|so|but|was|is|were|it's|its|or)\s+like(?:\s|,|$)|like\s+(?:um|uh|er|you know))/gi
  );
  return matches ? matches.length : 0;
}

/**
 * Extract spoken words from transcript text.
 */
function tokenizeWords(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[^\w']+|[^\w']+$/g, ''))
    .filter(Boolean);
}

/**
 * Compute per-turn speaking metrics from transcript + derived voiceMetrics telemetry.
 */
function analyzeTurnSpeakingMetrics(transcript, voiceMetrics, options = {}) {
  const { intent = 'answer', skipped = false } = options;
  const timestamp = new Date().toISOString();

  if (!voiceMetrics || voiceMetrics.inputMode !== 'voice') {
    return {
      inputMode: 'text',
      assessed: false,
      status: 'Not Assessed',
      intent,
      skipped: Boolean(skipped),
      wordCount: tokenizeWords(transcript).length,
      timestamp
    };
  }

  const text = typeof transcript === 'string' ? transcript.trim() : '';
  const lower = text.toLowerCase();
  const words = tokenizeWords(text);
  const wordCount = words.length;

  const fillerBreakdown = {};
  let fillerCount = 0;

  for (const filler of SIMPLE_FILLERS) {
    const c = countPatternOccurrences(lower, filler);
    if (c > 0) {
      fillerBreakdown[filler] = c;
      fillerCount += c;
    }
  }

  for (const phrase of PHRASE_FILLERS) {
    const c = countPatternOccurrences(lower, phrase);
    if (c > 0) {
      fillerBreakdown[phrase] = c;
      fillerCount += c;
    }
  }

  const fillerLikeCount = countFillerLike(lower);
  if (fillerLikeCount > 0) {
    fillerBreakdown.like = fillerLikeCount;
    fillerCount += fillerLikeCount;
  }

  const hedgeBreakdown = {};
  let hedgeCount = 0;
  for (const phrase of HEDGE_PHRASES) {
    const c = countPatternOccurrences(lower, phrase);
    if (c > 0) {
      hedgeBreakdown[phrase] = c;
      hedgeCount += c;
    }
  }

  const certaintyBreakdown = {};
  let certaintyCount = 0;
  for (const phrase of CERTAINTY_MARKERS) {
    const c = countPatternOccurrences(lower, phrase);
    if (c > 0) {
      certaintyBreakdown[phrase] = c;
      certaintyCount += c;
    }
  }

  const activeSpeakingMs = Math.max(0, Number(voiceMetrics.activeSpeakingMs) || 0);
  const durationMs = Math.max(activeSpeakingMs, Number(voiceMetrics.durationMs) || 0);
  const longPauseCount = Math.max(0, Number(voiceMetrics.longPauseCount) || 0);
  const totalPauseMs = Math.max(0, Number(voiceMetrics.totalPauseMs) || 0);
  const maxPauseMs = Math.max(0, Number(voiceMetrics.maxPauseMs) || 0);
  const incompletePauseCount = Math.max(0, Number(voiceMetrics.incompletePauseCount) || 0);
  const recognitionRestartCount = Math.max(0, Number(voiceMetrics.recognitionRestartCount) || 0);
  const interruptedAi = Boolean(voiceMetrics.interruptedAi);
  const micAvailable = voiceMetrics.micAvailable !== false;
  const volumeSampleCount = Math.max(0, Number(voiceMetrics.volumeSampleCount) || 0);
  const volumeCv = typeof voiceMetrics.volumeCv === 'number' && Number.isFinite(voiceMetrics.volumeCv)
    ? Math.max(0, voiceMetrics.volumeCv)
    : null;

  // Require at least 2 seconds of measured speech and 5 words for a meaningful WPM reading
  let wpm = null;
  if (activeSpeakingMs >= 2000 && wordCount >= 5) {
    wpm = Math.round(wordCount / (activeSpeakingMs / 60000));
  }

  return {
    inputMode: 'voice',
    assessed: true,
    status: 'Measured',
    intent,
    skipped: Boolean(skipped),
    wordCount,
    activeSpeakingMs,
    durationMs,
    wpm,
    fillerCount,
    fillerBreakdown,
    longPauseCount,
    totalPauseMs,
    maxPauseMs,
    incompletePauseCount,
    recognitionRestartCount,
    interruptedAi,
    hedgeCount,
    hedgeBreakdown,
    certaintyCount,
    certaintyBreakdown,
    micAvailable,
    volumeSampleCount,
    volumeCv,
    timestamp
  };
}

function scoreSpeakingPace(avgWpm) {
  if (avgWpm === null || !Number.isFinite(avgWpm)) return null;
  // Fair conversational range (100-165 WPM): deliberate thinkers or speakers pacing carefully are not penalized
  if (avgWpm >= 110 && avgWpm <= 160) return 9.5;
  if (avgWpm >= 95 && avgWpm < 110) return round1(8.0 + ((avgWpm - 95) / 15) * 1.4);
  if (avgWpm > 160 && avgWpm <= 180) return round1(8.0 + ((180 - avgWpm) / 20) * 1.4);
  if (avgWpm >= 75 && avgWpm < 95) return round1(6.5 + ((avgWpm - 75) / 20) * 1.4);
  if (avgWpm > 180 && avgWpm <= 205) return round1(6.0 + ((205 - avgWpm) / 25) * 1.9);
  if (avgWpm < 75) return round1(clamp(4.5 + (avgWpm / 75) * 2.0, 4.0, 6.4));
  return round1(clamp(6.0 - ((avgWpm - 205) / 30) * 1.5, 4.0, 5.9));
}

function scoreHesitationAndPauses(longPausesPerTurn, avgPauseMs, maxPauseMs) {
  let score = 9.6;
  // Allow ~1 natural thinking pause per turn without harsh penalty
  if (longPausesPerTurn > 1) {
    score -= (longPausesPerTurn - 1) * 1.35;
  } else if (longPausesPerTurn > 0.4) {
    score -= (longPausesPerTurn - 0.4) * 0.8;
  }
  if (avgPauseMs > 3200) {
    score -= Math.min(1.6, ((avgPauseMs - 3200) / 1000) * 0.55);
  }
  if (maxPauseMs > 6000) {
    score -= 0.5;
  }
  return round1(clamp(score, 2.5, 10));
}

function scoreFillerWords(fillerRatePer100Words) {
  if (fillerRatePer100Words <= 1.2) return 9.6;
  if (fillerRatePer100Words <= 3.0) return round1(9.5 - ((fillerRatePer100Words - 1.2) / 1.8) * 1.3);
  if (fillerRatePer100Words <= 6.0) return round1(8.2 - ((fillerRatePer100Words - 3.0) / 3.0) * 1.7);
  if (fillerRatePer100Words <= 10.0) return round1(6.5 - ((fillerRatePer100Words - 6.0) / 4.0) * 1.8);
  return round1(clamp(4.7 - ((fillerRatePer100Words - 10.0) / 8.0) * 2.0, 2.0, 4.6));
}

function scoreSpeechContinuity(turnsCount, incompleteCount, restartsCount, volumeCv) {
  let score = 9.4;
  const incompleteRate = incompleteCount / Math.max(1, turnsCount);
  const restartRate = restartsCount / Math.max(1, turnsCount);

  score -= Math.min(3.5, incompleteRate * 1.8);
  score -= Math.min(1.5, Math.max(0, restartRate - 1) * 0.6);

  // Only penalize large erratic volume instability (CV > 0.80); never penalize steady quiet/loud volume
  if (typeof volumeCv === 'number' && Number.isFinite(volumeCv) && volumeCv > 0.8) {
    score -= Math.min(1.8, (volumeCv - 0.8) * 2.0);
  }

  return round1(clamp(score, 2.5, 10));
}

function scoreVerbalCertainty(hedgesPer100Words, certaintiesPer100Words) {
  let score = 8.2;
  score += Math.min(1.6, certaintiesPer100Words * 0.55);
  score -= Math.min(4.2, hedgesPer100Words * 0.75);
  return round1(clamp(score, 2.5, 10));
}

/**
 * Aggregate per-turn telemetry across an interview into the final Speaking Confidence section.
 */
function computeSpeakingConfidenceReport(turnMetricsList = []) {
  const validEntries = Array.isArray(turnMetricsList)
    ? turnMetricsList.filter((m) => m && !EXCLUDED_INTENTS.has(m.intent))
    : [];

  const voiceTurns = validEntries.filter((m) => m.inputMode === 'voice' && !m.skipped);
  const skippedVoiceTurns = validEntries.filter((m) => m.inputMode === 'voice' && m.skipped);
  const textTurns = validEntries.filter((m) => m.inputMode !== 'voice');

  if (voiceTurns.length === 0 && skippedVoiceTurns.length === 0) {
    return {
      status: 'Not Assessed',
      overallScore: null,
      subScores: {
        speakingPace: null,
        hesitationAndPauses: null,
        fillerWordUsage: null,
        speechContinuity: null,
        verbalCertainty: null
      },
      metrics: {
        averageWpm: null,
        totalWordsSpoken: 0,
        totalFillerCount: 0,
        fillerBreakdown: {},
        totalLongPauses: 0,
        averagePauseMs: 0,
        incompletePauseCount: 0,
        hedgeCount: 0,
        certaintyMarkerCount: 0,
        volumeVariabilityCv: null,
        spokenTurnsCount: 0,
        textTurnsCount: textTurns.length
      },
      scoreInfluences: [
        textTurns.length > 0
          ? 'This interview was completed in text mode, so voice speaking confidence was not assessed.'
          : 'No voice responses were recorded in this session.'
      ],
      deliveryObservations: [
        'Speaking confidence requires live microphone speech data and is kept completely separate from technical evaluation.'
      ],
      strengths: [],
      areasToImprove: [],
      speakingExercises: []
    };
  }

  if (voiceTurns.length === 0) {
    return {
      status: 'Insufficient Data',
      overallScore: null,
      subScores: {
        speakingPace: null,
        hesitationAndPauses: null,
        fillerWordUsage: null,
        speechContinuity: null,
        verbalCertainty: null
      },
      metrics: {
        averageWpm: null,
        totalWordsSpoken: 0,
        totalFillerCount: 0,
        fillerBreakdown: {},
        totalLongPauses: 0,
        averagePauseMs: 0,
        incompletePauseCount: 0,
        hedgeCount: 0,
        certaintyMarkerCount: 0,
        volumeVariabilityCv: null,
        spokenTurnsCount: 0,
        textTurnsCount: textTurns.length
      },
      scoreInfluences: [
        'All voice turns were skipped before substantive spoken responses were recorded.'
      ],
      deliveryObservations: [
        'Insufficient spoken voice telemetry was collected to calculate a fair speaking confidence score. No fabricated metrics were generated.'
      ],
      strengths: [],
      areasToImprove: [],
      speakingExercises: []
    };
  }

  let totalWordsSpoken = 0;
  let totalActiveSpeakingMs = 0;
  let totalFillerCount = 0;
  let totalLongPauses = 0;
  let totalPauseMs = 0;
  let maxPauseMs = 0;
  let totalIncompletePauses = 0;
  let totalRestarts = 0;
  let totalHedges = 0;
  let totalCertainties = 0;
  let totalMicAvailableTurns = 0;
  const fillerBreakdown = {};
  const hedgeBreakdown = {};
  const volumeCvReadings = [];
  let usableSpeechTurns = 0;

  for (const turn of voiceTurns) {
    totalWordsSpoken += turn.wordCount || 0;
    totalActiveSpeakingMs += turn.activeSpeakingMs || 0;
    totalFillerCount += turn.fillerCount || 0;
    totalLongPauses += turn.longPauseCount || 0;
    totalPauseMs += turn.totalPauseMs || 0;
    maxPauseMs = Math.max(maxPauseMs, turn.maxPauseMs || 0);
    totalIncompletePauses += turn.incompletePauseCount || 0;
    totalRestarts += turn.recognitionRestartCount || 0;
    totalHedges += turn.hedgeCount || 0;
    totalCertainties += turn.certaintyCount || 0;

    if (turn.micAvailable !== false) totalMicAvailableTurns += 1;
    if ((turn.activeSpeakingMs || 0) >= 2000 || (turn.durationMs || 0) >= 2000) {
      usableSpeechTurns += 1;
    }

    if (turn.fillerBreakdown && typeof turn.fillerBreakdown === 'object') {
      for (const [k, v] of Object.entries(turn.fillerBreakdown)) {
        fillerBreakdown[k] = (fillerBreakdown[k] || 0) + v;
      }
    }
    if (turn.hedgeBreakdown && typeof turn.hedgeBreakdown === 'object') {
      for (const [k, v] of Object.entries(turn.hedgeBreakdown)) {
        hedgeBreakdown[k] = (hedgeBreakdown[k] || 0) + v;
      }
    }
    if (typeof turn.volumeCv === 'number' && Number.isFinite(turn.volumeCv) && (turn.volumeSampleCount || 0) >= 4) {
      volumeCvReadings.push(turn.volumeCv);
    }
  }

  const avgVolumeCv = volumeCvReadings.length > 0
    ? round1(volumeCvReadings.reduce((a, b) => a + b, 0) / volumeCvReadings.length)
    : null;

  const avgPauseMs = totalLongPauses > 0 ? Math.round(totalPauseMs / totalLongPauses) : 0;

  // Check sufficiency: require at least 20 spoken words and valid active timing data
  if (totalWordsSpoken < 20 || usableSpeechTurns === 0) {
    const reasons = [];
    if (totalMicAvailableTurns === 0) {
      reasons.push('Microphone audio telemetry was unavailable (permission denied or unsupported browser stream).');
    }
    if (totalWordsSpoken < 20) {
      reasons.push(`Only ${totalWordsSpoken} spoken words were captured across ${voiceTurns.length} voice turn(s) (minimum 20 spoken words required for reliable pace and fluency measurement).`);
    }
    if (usableSpeechTurns === 0) {
      reasons.push('Spoken segment durations were too brief to compute reliable words-per-minute timing.');
    }

    return {
      status: 'Insufficient Data',
      overallScore: null,
      subScores: {
        speakingPace: null,
        hesitationAndPauses: null,
        fillerWordUsage: null,
        speechContinuity: null,
        verbalCertainty: null
      },
      metrics: {
        averageWpm: null,
        totalWordsSpoken,
        totalFillerCount,
        fillerBreakdown,
        totalLongPauses,
        averagePauseMs: avgPauseMs,
        incompletePauseCount: totalIncompletePauses,
        hedgeCount: totalHedges,
        certaintyMarkerCount: totalCertainties,
        volumeVariabilityCv: avgVolumeCv,
        spokenTurnsCount: voiceTurns.length,
        textTurnsCount: textTurns.length
      },
      scoreInfluences: reasons,
      deliveryObservations: [
        'Insufficient spoken voice telemetry was collected to calculate a fair speaking confidence score. No fabricated metrics were generated.'
      ],
      strengths: [],
      areasToImprove: [
        'Ensure microphone permissions are granted and provide complete multi-sentence spoken explanations during voice mode to enable speaking delivery analysis.'
      ],
      speakingExercises: [
        'Practice answering a technical question aloud in 3-4 structured sentences (concept definition, how it works, concrete example) while keeping your microphone active.'
      ]
    };
  }

  const averageWpm = totalActiveSpeakingMs >= 2000
    ? Math.round(totalWordsSpoken / (totalActiveSpeakingMs / 60000))
    : null;

  const fillerRatePer100 = (totalFillerCount / totalWordsSpoken) * 100;
  const hedgesPer100 = (totalHedges / totalWordsSpoken) * 100;
  const certaintiesPer100 = (totalCertainties / totalWordsSpoken) * 100;
  const longPausesPerTurn = totalLongPauses / voiceTurns.length;

  const paceScore = scoreSpeakingPace(averageWpm);
  const hesitationScore = scoreHesitationAndPauses(longPausesPerTurn, avgPauseMs, maxPauseMs);
  const fillerScore = scoreFillerWords(fillerRatePer100);
  const continuityScore = scoreSpeechContinuity(
    voiceTurns.length,
    totalIncompletePauses,
    totalRestarts,
    avgVolumeCv
  );
  const certaintyScore = scoreVerbalCertainty(hedgesPer100, certaintiesPer100);

  const weightedComponents = [
    { key: 'pace', score: paceScore, weight: 0.2 },
    { key: 'hesitation', score: hesitationScore, weight: 0.2 },
    { key: 'filler', score: fillerScore, weight: 0.25 },
    { key: 'continuity', score: continuityScore, weight: 0.15 },
    { key: 'certainty', score: certaintyScore, weight: 0.2 }
  ].filter((c) => typeof c.score === 'number');

  const weightSum = weightedComponents.reduce((sum, c) => sum + c.weight, 0);
  const overallScore = weightSum > 0
    ? round1(weightedComponents.reduce((sum, c) => sum + c.score * c.weight, 0) / weightSum)
    : null;

  const scoreInfluences = [];
  const deliveryObservations = [];
  const strengths = [];
  const areasToImprove = [];
  const speakingExercises = [];

  if (averageWpm !== null) {
    if (averageWpm >= 110 && averageWpm <= 160) {
      scoreInfluences.push(`Balanced conversational speaking pace at ${averageWpm} WPM supported clarity.`);
      strengths.push(`Maintained a steady, easy-to-follow speaking pace (${averageWpm} WPM).`);
    } else if (averageWpm < 110) {
      scoreInfluences.push(`Deliberate speaking pace measured at ${averageWpm} WPM (scored fairly without penalizing thoughtful delivery).`);
      deliveryObservations.push(`Your speaking pace averaged ${averageWpm} WPM, which gives listeners plenty of time to follow, though picking up pace slightly during familiar topics can add momentum.`);
    } else {
      scoreInfluences.push(`Rapid speaking pace measured at ${averageWpm} WPM slightly reduced delivery steadiness.`);
      areasToImprove.push(`Your speaking pace averaged ${averageWpm} WPM; slowing down at key technical transitions helps complex points land clearly.`);
      speakingExercises.push('Pause for one full breath after stating your main point before jumping into implementation details.');
    }
  }

  const topFillers = Object.entries(fillerBreakdown)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([w, c]) => `"${w}" (${c})`);

  if (totalFillerCount === 0 || fillerRatePer100 <= 2.5) {
    scoreInfluences.push(`Low filler-word usage (${totalFillerCount} fillers across ${totalWordsSpoken} spoken words) strengthened fluency.`);
    strengths.push('Kept filler words minimal, resulting in clean, direct explanations.');
  } else {
    scoreInfluences.push(`Detected ${totalFillerCount} filler words (${topFillers.join(', ')}) across ${totalWordsSpoken} spoken words.`);
    areasToImprove.push(`Frequent filler words (${topFillers.join(', ')}) disrupted fluency; replace them with a silent half-second pause.`);
    speakingExercises.push('Record yourself explaining one core project concept in 45 seconds and consciously replace every "um", "like", or "actually" with a brief silent pause.');
  }

  if (totalLongPauses <= voiceTurns.length) {
    scoreInfluences.push(`Controlled pause pattern (${totalLongPauses} long pauses across ${voiceTurns.length} spoken answers) indicated composed thinking.`);
    strengths.push('Paused naturally to structure answers without losing train of thought.');
  } else {
    scoreInfluences.push(`Frequent long pauses (${totalLongPauses} pauses >= 1.8s, averaging ${(avgPauseMs / 1000).toFixed(1)}s) interrupted delivery flow.`);
    areasToImprove.push(`Frequent pauses (${totalLongPauses} long pauses) broke continuity; outlining 2-3 bullet points before speaking helps sustain flow.`);
    deliveryObservations.push(
      totalFillerCount > 2
        ? 'Your technical explanation was easier to follow where sentences were concise, but frequent pauses and filler words made parts of the delivery sound less fluent. Practise explaining concepts in short, structured sentences.'
        : 'Several long pauses interrupted your spoken flow. Briefly stating your high-level answer first gives you space to recall details smoothly.'
    );
    speakingExercises.push('Practice the Headline -> Reason -> Example structure: state your 1-sentence answer immediately, then elaborate with one reason and one concrete example.');
  }

  if (totalIncompletePauses > 0) {
    scoreInfluences.push(`${totalIncompletePauses} mid-sentence hesitation pause(s) affected speech continuity.`);
  }

  if (avgVolumeCv !== null) {
    if (avgVolumeCv <= 0.75) {
      deliveryObservations.push(`Microphone vocal energy remained consistent across answers (variability CV ${avgVolumeCv}).`);
      strengths.push('Consistent vocal projection and mic steadiness throughout responses.');
    } else {
      scoreInfluences.push(`Noticeable volume fluctuations (variability CV ${avgVolumeCv}) slightly reduced delivery consistency.`);
      areasToImprove.push('Keep microphone distance and vocal projection steady through the end of each sentence instead of trailing off.');
    }
  }

  const topHedges = Object.entries(hedgeBreakdown)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([w, c]) => `"${w}" (${c})`);

  if (hedgesPer100 > 3.5) {
    scoreInfluences.push(`Frequent hedging phrases (${topHedges.join(', ')}) reduced verbal certainty.`);
    areasToImprove.push(`Hedging language (${topHedges.join(', ')}) softened otherwise valid points; state concepts directly when you know the mechanism.`);
    speakingExercises.push('Rewrite hedging openings ("I think maybe...") into direct technical statements ("This works by..." or "Based on my implementation...").');
  } else if (totalCertainties > 0) {
    scoreInfluences.push(`Used ${totalCertainties} structured reasoning marker(s) ("because", "specifically", etc.), conveying clear conviction.`);
    strengths.push('Used grounded explanatory phrasing that backed claims with reasoning.');
  }

  if (deliveryObservations.length === 0) {
    deliveryObservations.push(
      `Measured across ${voiceTurns.length} spoken answer(s) totaling ${totalWordsSpoken} words${averageWpm ? ` at ${averageWpm} WPM` : ''}, with ${totalFillerCount} filler word(s) and ${totalLongPauses} long pause(s).`
    );
  }

  if (speakingExercises.length === 0) {
    speakingExercises.push('Continue practicing concise 60-second explanations of architecture trade-offs to maintain strong vocal clarity under time pressure.');
  }

  return {
    status: 'Assessed',
    overallScore,
    subScores: {
      speakingPace: paceScore,
      hesitationAndPauses: hesitationScore,
      fillerWordUsage: fillerScore,
      speechContinuity: continuityScore,
      verbalCertainty: certaintyScore
    },
    metrics: {
      averageWpm,
      totalWordsSpoken,
      totalFillerCount,
      fillerBreakdown,
      totalLongPauses,
      averagePauseMs: avgPauseMs,
      incompletePauseCount: totalIncompletePauses,
      hedgeCount: totalHedges,
      certaintyMarkerCount: totalCertainties,
      volumeVariabilityCv: avgVolumeCv,
      spokenTurnsCount: voiceTurns.length,
      textTurnsCount: textTurns.length
    },
    scoreInfluences,
    deliveryObservations,
    strengths,
    areasToImprove,
    speakingExercises
  };
}

module.exports = {
  analyzeTurnSpeakingMetrics,
  computeSpeakingConfidenceReport
};
