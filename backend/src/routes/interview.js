const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/auth');
const prisma = require('../config/prisma');
const gemini = require('../config/gemini');
const mockAI = require('../config/mockAI');
const { generateInterviewReportPdf } = require('../services/pdfReport');
const { validateInterviewConfig, getInterviewConfig } = require('../services/interviewConfig');
const { buildCandidateSkillMap, isSemanticallyDuplicate } = require('../services/skillMap');
const { analyzeTurnSpeakingMetrics, computeSpeakingConfidenceReport } = require('../services/speakingConfidence');
const { sanitizeForPostgres } = require('../utils/sanitize');

async function updateActiveInterviewOrConflict(interviewId, userId, data, res) {
  const result = await prisma.interview.updateMany({
    where: {
      id: interviewId,
      userId,
      completedAt: null
    },
    data: sanitizeForPostgres(data)
  });

  if (result.count === 0) {
    res.status(409).json({ error: 'Interview has already been completed' });
    return false;
  }
  return true;
}

function safeJsonParse(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch (e) {
    return fallback;
  }
}

function parseCandidateProfile(profileRecord) {
  if (!profileRecord) return {};
  const combinedData = safeJsonParse(profileRecord.combinedData, {});
  return {
    combinedData,
    strengths: safeJsonParse(profileRecord.strengths, []),
    skillGaps: safeJsonParse(profileRecord.skillGaps, []),
    interviewTopics: safeJsonParse(profileRecord.interviewTopics, []),
    skills: combinedData.skills || [],
    experience: combinedData.experience || [],
    projects: combinedData.projects || [],
    education: combinedData.education || [],
    github: combinedData.github || null,
    extractedText: combinedData.extractedText || null
  };
}

function parseSessionMeta(rawReportUrl) {
  const parsed = safeJsonParse(rawReportUrl, null);
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    return parsed;
  }
  return {
    currentDifficulty: 'INTERMEDIATE',
    introMessage: '',
    conversationHistory: [],
    coveredTopics: [],
    speakingMetrics: [],
    report: null
  };
}

function buildIntroMessage(profileData, skillMap, config) {
  const name = skillMap?.candidateName || profileData?.combinedData?.personal?.name;
  const greeting = name ? `Hello ${name}, welcome` : 'Welcome';
  const contextNote = skillMap?.hasPersonalizationData
    ? 'I have reviewed your resume and GitHub profile.'
    : 'I see you have not linked a resume or GitHub profile yet, so we will cover general questions tailored to your selected settings.';
  return `${greeting} to your ${config.label} session. ${contextNote} Let us begin with a brief introduction.`;
}

function buildSelfIntroQuestion(config, skillMap) {
  if (config.type === 'HR') {
    return {
      id: 'intro',
      question: 'Tell me a little about yourself, your background, and what motivates you in your career right now.',
      category: 'introduction',
      difficulty: config.difficulty.toLowerCase(),
      topic: 'Self Introduction',
      projectFocus: 'general',
      isIntro: true
    };
  }
  const hasProjects = skillMap?.projects?.length > 0 || skillMap?.githubRepos?.length > 0;
  return {
    id: 'intro',
    question: hasProjects
      ? 'Please introduce yourself briefly and highlight one project or technical skill from your background that you enjoy working with.'
      : 'Please introduce yourself briefly and share your programming background and learning goals.',
    category: 'introduction',
    difficulty: config.difficulty.toLowerCase(),
    topic: 'Self Introduction',
    projectFocus: 'general',
    isIntro: true
  };
}

function normalizeDifficulty(diff) {
  const upper = String(diff || 'INTERMEDIATE').toUpperCase();
  if (upper === 'EASY' || upper === 'BEGINNER') return 'BEGINNER';
  if (upper === 'HARD' || upper === 'ADVANCED') return 'ADVANCED';
  return 'INTERMEDIATE';
}

function adaptDifficulty(currentDifficulty, evaluation) {
  const current = normalizeDifficulty(currentDifficulty);
  if (!evaluation || evaluation.skipped || evaluation.isUnknown || typeof evaluation.totalScore !== 'number') {
    return current;
  }
  const score = evaluation.totalScore;
  if (score >= 8) {
    if (current === 'BEGINNER') return 'INTERMEDIATE';
    if (current === 'INTERMEDIATE') return 'ADVANCED';
  } else if (score <= 4) {
    if (current === 'ADVANCED') return 'INTERMEDIATE';
    if (current === 'INTERMEDIATE') return 'BEGINNER';
  }
  return current;
}

function deduplicateQuestions(questions, existingQuestions = []) {
  const out = [];
  const seen = [...existingQuestions];
  for (const q of questions || []) {
    const text = (typeof q === 'string' ? q : q?.question || '').trim();
    if (!text) continue;
    if (!isSemanticallyDuplicate(text, seen)) {
      seen.push(text);
      out.push(typeof q === 'string'
        ? { question: text, category: 'technical', difficulty: 'intermediate', topic: 'general', projectFocus: 'general' }
        : { ...q, question: text });
    }
  }
  return out;
}

async function generateQuestionsWithFallback(profileData, jobDescription, type, difficulty, numQuestions = 6, options = {}) {
  const skillMap = options.skillMap || buildCandidateSkillMap(profileData);
  const config = getInterviewConfig(type, difficulty);
  const existingQuestions = options.existingQuestions || [];

  if (gemini.isConfigured()) {
    try {
      const result = await gemini.generateQuestions(
        profileData,
        jobDescription,
        config.type,
        config.difficulty,
        numQuestions,
        { ...options, skillMap, existingQuestions }
      );
      let filtered = deduplicateQuestions(result.questions, existingQuestions);
      if (config.disallowTechnical) {
        filtered = filtered.filter(q => !['technical', 'dsa', 'coding', 'architecture'].includes(String(q.category).toLowerCase()));
      }
      if (filtered.length > 0) {
        return {
          questions: filtered.slice(0, numQuestions),
          provider: 'gemini',
          skillMap
        };
      }
    } catch (error) {
      console.warn('Gemini question generation failed, falling back to Mock AI:', error.message);
    }
  }

  const mockResult = await mockAI.generateQuestions(
    profileData,
    jobDescription,
    config.type,
    config.difficulty,
    numQuestions,
    { ...options, existingQuestions }
  );
  return {
    questions: deduplicateQuestions(mockResult.questions || [], existingQuestions).slice(0, numQuestions),
    provider: 'mock',
    skillMap
  };
}

async function evaluateAnswerWithFallback(question, answer, profileData, options = {}) {
  if (options.skipped || !String(answer || '').trim()) {
    const skippedEval = await mockAI.evaluateAnswer(question, '', profileData, { ...options, skipped: true });
    return { evaluation: skippedEval, provider: 'system' };
  }

  if (options.isUnknown || mockAI.isUnknownResponse(answer)) {
    const unknownEval = await mockAI.evaluateAnswer(question, answer, profileData, { ...options, isUnknown: true });
    return { evaluation: unknownEval, provider: 'mock' };
  }

  if (gemini.isConfigured()) {
    try {
      const result = await gemini.evaluateAnswer(question, answer, profileData, options);
      return {
        evaluation: result,
        provider: 'gemini'
      };
    } catch (error) {
      console.warn('Gemini answer evaluation failed, falling back to Mock AI:', error.message);
    }
  }

  const mockResult = await mockAI.evaluateAnswer(question, answer, profileData, options);
  return {
    evaluation: mockResult,
    provider: 'mock'
  };
}

async function processConversationalTurnWithFallback(params) {
  if (mockAI.isEndInterviewCommand(params.transcript)) {
    return {
      intent: 'end_interview',
      spokenReaction: 'Understood — ending the interview now and preparing your final evaluation report.',
      evaluation: null,
      provider: 'system'
    };
  }

  const fastIntent = mockAI._classifyIntentDeterministic(
    params.transcript,
    Boolean(params.previousQuestion && params.previousAnswer),
    Boolean(params.forceSubmit)
  );
  if (fastIntent === 'incomplete') {
    return {
      intent: 'incomplete',
      spokenReaction: '',
      evaluation: null,
      provider: 'system'
    };
  }
  if (fastIntent === 'unknown') {
    const unknownEval = await mockAI.evaluateAnswer(params.currentQuestion, params.transcript, params.candidateProfile, {
      isUnknown: true,
      interviewType: params.interviewType,
      questionCategory: params.currentQuestionCategory,
      currentDifficulty: params.currentDifficulty
    });
    return {
      intent: 'unknown',
      spokenReaction: 'No problem — thanks for letting me know. Let us move on to a different topic.',
      evaluation: unknownEval,
      provider: 'mock'
    };
  }

  if (gemini.isConfigured()) {
    try {
      const result = await gemini.processConversationalTurn(params);
      if (result && result.intent) {
        return {
          ...result,
          provider: 'gemini'
        };
      }
    } catch (error) {
      console.warn('Gemini conversational turn failed, falling back to Mock AI:', error.message);
    }
  }

  return mockAI.processConversationalTurn(params);
}

/**
 * Compute transparent, configuration-aware metrics without fabricating scores for untested categories.
 */
function computeReportMetrics(questions, answers, evaluations, interviewType = 'COMPLETE', difficulty = 'INTERMEDIATE') {
  const config = getInterviewConfig(interviewType, difficulty);
  const questionEvaluations = [];
  const scoredList = [];

  const buckets = {
    technical: [],
    conceptual: [],
    problemSolving: [],
    communication: [],
    correctness: [],
    projectUnderstanding: [],
    hrPerformance: []
  };

  let questionsAsked = 0;
  let questionsAnswered = 0;
  let questionsEvaluated = 0;
  let skippedCount = 0;
  const providersUsed = new Set();

  for (const qObj of questions) {
    const qText = typeof qObj === 'string' ? qObj : qObj?.question;
    if (!qText) continue;

    const evalObj = evaluations[qText] || null;
    const ansText = answers[qText];
    const hasAnsweredEntry = Object.prototype.hasOwnProperty.call(answers, qText);
    if (!hasAnsweredEntry && !evalObj) continue;

    questionsAsked += 1;
    const isSkipped = Boolean(evalObj?.skipped) || (hasAnsweredEntry && !String(ansText || '').trim());

    if (isSkipped) {
      skippedCount += 1;
    } else if (evalObj && typeof evalObj.totalScore === 'number') {
      questionsAnswered += 1;
      questionsEvaluated += 1;
      scoredList.push(evalObj.totalScore);
      if (evalObj.provider) providersUsed.add(evalObj.provider);
      else if (evalObj.mock) providersUsed.add('mock');

      const s = evalObj.scores || {};
      const cat = String(qObj?.category || '').toLowerCase();
      const isHrQ = config.type === 'HR' || ['behavioral', 'motivational', 'leadership', 'situational', 'teamwork', 'ethical', 'strategic', 'introduction'].includes(cat);
      const isProjectQ = cat === 'project' || (qObj?.projectFocus && qObj.projectFocus !== 'general' && qObj.projectFocus !== 'none');

      if (typeof s.communication === 'number') buckets.communication.push(s.communication);
      if (isHrQ) {
        buckets.hrPerformance.push(evalObj.totalScore);
      } else {
        if (typeof s.correctness === 'number') buckets.correctness.push(s.correctness);
        if (typeof s.technical === 'number') buckets.technical.push(s.technical);
        if (typeof s.conceptual === 'number') buckets.conceptual.push(s.conceptual);
        if (typeof s.problemSolving === 'number') buckets.problemSolving.push(s.problemSolving);
        if (isProjectQ) buckets.projectUnderstanding.push(evalObj.totalScore);
      }
    }

    questionEvaluations.push({
      question: qText,
      category: qObj?.category || 'general',
      difficulty: qObj?.difficulty || difficulty.toLowerCase(),
      topic: qObj?.topic || 'general',
      projectFocus: qObj?.projectFocus || 'general',
      isFollowUp: Boolean(qObj?.isFollowUp),
      isIntro: Boolean(qObj?.isIntro),
      skipped: isSkipped,
      answer: isSkipped ? '' : (ansText || ''),
      evaluation: evalObj
    });
  }

  const avg = (arr) => (arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : null);
  const overallScore = avg(scoredList);

  const categoryScores = {};
  if (config.type === 'HR') {
    categoryScores.communication = avg(buckets.communication);
    categoryScores.behavioralReasoning = avg(buckets.hrPerformance);
    if (config.difficulty === 'BEGINNER') {
      categoryScores.motivation = avg(buckets.hrPerformance);
    } else if (config.difficulty === 'ADVANCED') {
      categoryScores.leadership = avg(buckets.hrPerformance);
    } else {
      categoryScores.teamwork = avg(buckets.hrPerformance);
    }
  } else if (config.type === 'TECHNICAL') {
    categoryScores.technical = avg(buckets.technical.length ? buckets.technical : buckets.correctness);
    categoryScores.conceptual = avg(buckets.conceptual);
    categoryScores.problemSolving = avg(buckets.problemSolving);
    categoryScores.projectUnderstanding = avg(buckets.projectUnderstanding);
  } else {
    categoryScores.technical = avg(buckets.technical.length ? buckets.technical : buckets.correctness);
    categoryScores.conceptual = avg(buckets.conceptual);
    categoryScores.problemSolving = avg(buckets.problemSolving);
    categoryScores.communication = avg(buckets.communication);
    categoryScores.projectUnderstanding = avg(buckets.projectUnderstanding);
  }

  return {
    overallScore,
    categoryScores,
    projectUnderstandingScore: categoryScores.projectUnderstanding ?? null,
    questionsAsked,
    questionsAnswered,
    questionsEvaluated,
    answeredCount: questionsEvaluated,
    skippedCount,
    totalQuestions: questions.length,
    usedMockFallback: providersUsed.has('mock'),
    questionEvaluations
  };
}

/**
 * Shift to a different topic/project when the candidate skips or says "I don't know".
 */
function rotateNextQuestionAwayFromTopic(questions, currentIdx, currentQObj) {
  const nextIdx = currentIdx + 1;
  if (nextIdx >= questions.length) return questions;

  const focus = currentQObj?.projectFocus;
  const topic = currentQObj?.topic;
  const nextQ = questions[nextIdx];

  const sharesProject = focus && focus !== 'general' && focus !== 'none' && nextQ?.projectFocus === focus;
  const sharesTopic = topic && topic !== 'general' && nextQ?.topic === topic;

  if (!sharesProject && !sharesTopic) return questions;

  const altIdx = questions.findIndex((q, idx) => {
    if (idx <= nextIdx) return false;
    const diffProj = !focus || focus === 'general' || focus === 'none' || q?.projectFocus !== focus;
    const diffTopic = !topic || topic === 'general' || q?.topic !== topic;
    return diffProj && diffTopic;
  });

  if (altIdx > nextIdx) {
    const copy = [...questions];
    const [alt] = copy.splice(altIdx, 1);
    copy.splice(nextIdx, 0, alt);
    return copy;
  }
  return questions;
}

async function finalizeInterviewSession(existing, userId) {
  const questions = safeJsonParse(existing.questions, []);
  const answers = safeJsonParse(existing.answers, {});
  const evaluations = safeJsonParse(existing.evaluations, {});
  const meta = parseSessionMeta(existing.reportUrl);

  const metrics = computeReportMetrics(questions, answers, evaluations, existing.type, existing.difficulty);
  const candidateProfile = await prisma.candidateProfile.findUnique({
    where: { userId }
  });
  const profileData = parseCandidateProfile(candidateProfile);

  const reportInput = {
    type: existing.type,
    difficulty: existing.difficulty,
    ...metrics
  };

  let qualitativeReport = null;
  let provider = 'mock';

  if (gemini.isConfigured() && metrics.questionsEvaluated > 0) {
    try {
      qualitativeReport = await gemini.generateFinalReport(reportInput, profileData);
      provider = 'gemini';
    } catch (err) {
      console.warn('Gemini final report failed, falling back to Mock AI:', err.message);
    }
  }

  if (!qualitativeReport) {
    qualitativeReport = await mockAI.generateFinalReport(reportInput, profileData);
  }

  const speakingConfidence = computeSpeakingConfidenceReport(meta.speakingMetrics || []);

  const finalReport = {
    ...metrics,
    ...qualitativeReport,
    speakingConfidence,
    provider,
    usedMockFallback: metrics.usedMockFallback || provider === 'mock',
    generatedAt: new Date().toISOString()
  };

  const closingMsg = 'Thank you for completing the interview. Your structured evaluation report is now ready.';
  const updatedMeta = {
    ...meta,
    conversationHistory: [
      ...(meta.conversationHistory || []),
      { role: 'interviewer', type: 'closing', content: closingMsg, timestamp: new Date().toISOString() }
    ],
    report: finalReport
  };

  const payload = sanitizeForPostgres({
    completedAt: existing.completedAt || new Date(),
    overallScore: metrics.overallScore,
    reportUrl: JSON.stringify(updatedMeta)
  });

  const claimResult = await prisma.interview.updateMany({
    where: {
      id: existing.id,
      userId,
      completedAt: null
    },
    data: payload
  });

  if (claimResult.count === 0) {
    const latest = await prisma.interview.findFirst({
      where: { id: existing.id, userId }
    });
    const latestMeta = parseSessionMeta(latest?.reportUrl);
    if (latest && latestMeta.report) {
      return {
        updated: latest,
        finalReport: latestMeta.report,
        provider: latestMeta.report.provider || provider,
        closingMsg
      };
    }
    const updated = await prisma.interview.update({
      where: { id: existing.id },
      data: payload
    });
    return { updated, finalReport, provider, closingMsg };
  }

  const updated = await prisma.interview.findFirst({
    where: { id: existing.id, userId }
  });

  return { updated, finalReport, provider, closingMsg };
}

// List authenticated user's interview history
router.get('/', authenticate, async (req, res, next) => {
  try {
    const interviews = await prisma.interview.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' }
    });

    const formatted = interviews.map(item => {
      const questions = safeJsonParse(item.questions, []);
      const answers = safeJsonParse(item.answers, {});
      const evaluations = safeJsonParse(item.evaluations, {});
      const metrics = computeReportMetrics(questions, answers, evaluations, item.type, item.difficulty);

      return {
        id: item.id,
        type: item.type,
        difficulty: item.difficulty,
        duration: item.duration,
        overallScore: item.overallScore ?? metrics.overallScore,
        totalQuestions: questions.length,
        answeredCount: metrics.answeredCount,
        skippedCount: metrics.skippedCount,
        status: item.completedAt ? 'completed' : 'in_progress',
        createdAt: item.createdAt,
        completedAt: item.completedAt
      };
    });

    res.json({ interviews: formatted });
  } catch (error) {
    next(error);
  }
});

// Generate interview questions based on profile and validated settings
router.post('/questions', authenticate, async (req, res, next) => {
  try {
    const { type, difficulty, jobDescription, numQuestions = 6 } = req.body;
    const validation = validateInterviewConfig(type, difficulty);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const candidateProfile = await prisma.candidateProfile.findUnique({
      where: { userId: req.userId }
    });
    const profileData = parseCandidateProfile(candidateProfile);

    const { questions, provider, skillMap } = await generateQuestionsWithFallback(
      profileData,
      jobDescription,
      validation.type,
      validation.difficulty,
      Math.min(Math.max(Number(numQuestions) || 6, 1), 12)
    );

    res.json({
      questions,
      provider,
      config: { type: validation.type, difficulty: validation.difficulty, label: validation.config.label },
      hasPersonalizationData: skillMap.hasPersonalizationData
    });
  } catch (error) {
    next(error);
  }
});

// Start an interview session
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { type, difficulty, duration, numQuestions = 6, jobDescription } = req.body;
    const validation = validateInterviewConfig(type, difficulty);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const candidateProfile = await prisma.candidateProfile.findUnique({
      where: { userId: req.userId }
    });
    const profileData = parseCandidateProfile(candidateProfile);
    const skillMap = buildCandidateSkillMap(profileData);

    const requestedCount = Math.min(Math.max(Number(numQuestions) || 6, 1), 12);
    const introQuestion = buildSelfIntroQuestion(validation.config, skillMap);
    const coreCount = Math.max(1, requestedCount - 1);

    const { questions: generatedQuestions, provider } = await generateQuestionsWithFallback(
      profileData,
      jobDescription,
      validation.type,
      validation.difficulty,
      coreCount,
      { skillMap, existingQuestions: [introQuestion.question] }
    );

    const questions = [
      introQuestion,
      ...generatedQuestions.map((q, idx) => ({
        id: `q-${idx + 1}`,
        ...q
      }))
    ].slice(0, Math.max(requestedCount, 2));

    const introMessage = buildIntroMessage(profileData, skillMap, validation.config);
    const now = new Date().toISOString();
    const sessionMeta = {
      jobDescription: jobDescription || null,
      numQuestions: questions.length,
      currentDifficulty: validation.difficulty,
      introMessage,
      coveredTopics: [],
      speakingMetrics: [],
      skillMapSummary: {
        hasPersonalizationData: skillMap.hasPersonalizationData,
        programmingLanguages: skillMap.programmingLanguages,
        technicalSubjects: skillMap.technicalSubjects
      },
      conversationHistory: [
        { role: 'interviewer', type: 'introduction', content: introMessage, timestamp: now },
        { role: 'interviewer', type: 'question', content: introQuestion.question, timestamp: now }
      ],
      report: null
    };

    const interview = await prisma.interview.create({
      data: sanitizeForPostgres({
        userId: req.userId,
        type: validation.type,
        difficulty: validation.difficulty,
        duration: Number(duration) || 30,
        questions: JSON.stringify(questions),
        answers: JSON.stringify({}),
        evaluations: JSON.stringify({}),
        reportUrl: JSON.stringify(sessionMeta)
      })
    });

    res.status(201).json({
      interviewId: interview.id,
      type: validation.type,
      difficulty: validation.difficulty,
      introMessage,
      currentDifficulty: validation.difficulty,
      questions,
      provider,
      hasPersonalizationData: skillMap.hasPersonalizationData,
      message: 'Interview session created'
    });
  } catch (error) {
    next(error);
  }
});

// Submit or skip an interview answer (legacy/direct text submission)
router.post('/answer', authenticate, async (req, res, next) => {
  try {
    const { interviewId, question, answer, voiceMetrics = null, skipped = false } = req.body;

    if (!interviewId || !question || (!skipped && answer === undefined)) {
      return res.status(400).json({ error: 'interviewId, question, and answer (or skipped=true) are required' });
    }

    const interview = await prisma.interview.findFirst({
      where: { id: interviewId, userId: req.userId }
    });

    if (!interview) {
      return res.status(404).json({ error: 'Interview not found' });
    }
    if (interview.completedAt) {
      return res.status(409).json({ error: 'Interview has already been completed' });
    }

    const candidateProfile = await prisma.candidateProfile.findUnique({
      where: { userId: req.userId }
    });
    const profileData = parseCandidateProfile(candidateProfile);

    let questions = safeJsonParse(interview.questions, []);
    const existingAnswers = safeJsonParse(interview.answers, {});
    const existingEvaluations = safeJsonParse(interview.evaluations, {});
    const meta = parseSessionMeta(interview.reportUrl);

    const qIndex = questions.findIndex(q => (typeof q === 'string' ? q : q?.question) === question);
    const currentQObj = qIndex >= 0 ? questions[qIndex] : null;
    const currentDifficulty = meta.currentDifficulty || interview.difficulty;
    const isFollowUp = Boolean(currentQObj?.isFollowUp);
    const askedQuestions = questions.map(q => (typeof q === 'string' ? q : q?.question)).filter(Boolean);

    const { evaluation, provider } = await evaluateAnswerWithFallback(
      question,
      skipped ? '' : answer,
      profileData,
      {
        skipped: Boolean(skipped),
        interviewType: interview.type,
        questionCategory: currentQObj?.category || 'technical',
        currentDifficulty,
        isFollowUp,
        conversationHistory: meta.conversationHistory || [],
        askedQuestions
      }
    );

    const nextDifficulty = adaptDifficulty(currentDifficulty, evaluation);
    const difficultyChanged = nextDifficulty !== currentDifficulty;

    let updatedQuestions = [...questions];
    let followUpQuestion = null;

    const existingFollowUpForParent = updatedQuestions.some(q => q?.isFollowUp && q?.parentQuestion === question);
    const existingFollowUpCount = updatedQuestions.filter(q => q?.isFollowUp).length;
    const candidateFollowUp = evaluation.followUp ? String(evaluation.followUp).trim() : '';

    if (
      !skipped &&
      !evaluation.isUnknown &&
      !isFollowUp &&
      !existingFollowUpForParent &&
      evaluation.shouldAskFollowUp &&
      candidateFollowUp &&
      !isSemanticallyDuplicate(candidateFollowUp, askedQuestions) &&
      existingFollowUpCount < 3
    ) {
      followUpQuestion = {
        id: `followup-${Date.now()}`,
        question: candidateFollowUp,
        category: 'follow-up',
        difficulty: nextDifficulty.toLowerCase(),
        topic: currentQObj?.topic || 'general',
        projectFocus: currentQObj?.projectFocus || 'general',
        isFollowUp: true,
        parentQuestion: question
      };
      const insertAt = qIndex >= 0 ? qIndex + 1 : updatedQuestions.length;
      updatedQuestions.splice(insertAt, 0, followUpQuestion);
    } else if ((skipped || evaluation.isUnknown) && qIndex >= 0) {
      updatedQuestions = rotateNextQuestionAwayFromTopic(updatedQuestions, qIndex, currentQObj);
    }

    const updatedAnswers = {
      ...existingAnswers,
      [question]: skipped ? '' : String(answer)
    };
    const updatedEvaluations = {
      ...existingEvaluations,
      [question]: evaluation
    };

    const now = new Date().toISOString();
    const updatedHistory = [
      ...(meta.conversationHistory || []),
      {
        role: 'candidate',
        type: skipped ? 'skipped' : 'answer',
        question,
        content: skipped ? '[Question Skipped]' : String(answer),
        timestamp: now
      },
      {
        role: 'interviewer',
        type: 'feedback',
        content: evaluation.explanation,
        score: evaluation.totalScore,
        timestamp: now
      }
    ];

    if (followUpQuestion) {
      updatedHistory.push({
        role: 'interviewer',
        type: 'follow-up',
        content: followUpQuestion.question,
        timestamp: now
      });
    }

    const turnSpeakingMetric = analyzeTurnSpeakingMetrics(skipped ? '' : String(answer), voiceMetrics, {
      intent: skipped ? 'skip' : 'answer',
      skipped: Boolean(skipped)
    });

    const updatedMeta = {
      ...meta,
      currentDifficulty: nextDifficulty,
      coveredTopics: [...new Set([...(meta.coveredTopics || []), currentQObj?.topic].filter(Boolean))],
      speakingMetrics: [...(meta.speakingMetrics || []), turnSpeakingMetric],
      conversationHistory: updatedHistory
    };

    const saved = await updateActiveInterviewOrConflict(
      interviewId,
      req.userId,
      {
        questions: JSON.stringify(updatedQuestions),
        answers: JSON.stringify(updatedAnswers),
        evaluations: JSON.stringify(updatedEvaluations),
        reportUrl: JSON.stringify(updatedMeta)
      },
      res
    );
    if (!saved) return;

    res.json({
      evaluation,
      provider,
      nextQuestion: followUpQuestion ? followUpQuestion.question : null,
      followUpQuestion,
      currentDifficulty: nextDifficulty,
      difficultyChanged,
      questions: updatedQuestions,
      conversationHistory: updatedHistory
    });
  } catch (error) {
    next(error);
  }
});

// Process a conversational interview turn
router.post('/turn', authenticate, async (req, res, next) => {
  try {
    const { interviewId, question, transcript, voiceMetrics = null, skipped = false, forceSubmit = false } = req.body;

    if (!interviewId || !question || (!skipped && transcript === undefined)) {
      return res.status(400).json({ error: 'interviewId, question, and transcript (or skipped=true) are required' });
    }

    const interview = await prisma.interview.findFirst({
      where: { id: interviewId, userId: req.userId }
    });

    if (!interview) {
      return res.status(404).json({ error: 'Interview not found' });
    }
    if (interview.completedAt) {
      return res.status(409).json({ error: 'Interview has already been completed' });
    }

    const candidateProfile = await prisma.candidateProfile.findUnique({
      where: { userId: req.userId }
    });
    const profileData = parseCandidateProfile(candidateProfile);

    let questions = safeJsonParse(interview.questions, []);
    const existingAnswers = safeJsonParse(interview.answers, {});
    const existingEvaluations = safeJsonParse(interview.evaluations, {});
    const meta = parseSessionMeta(interview.reportUrl);

    const qIndex = questions.findIndex(q => (typeof q === 'string' ? q : q?.question) === question);
    const currentQObj = qIndex >= 0 ? questions[qIndex] : null;
    const nextPlannedObj = qIndex >= 0 && qIndex + 1 < questions.length ? questions[qIndex + 1] : null;
    const currentDifficulty = meta.currentDifficulty || interview.difficulty;
    const isFollowUp = Boolean(currentQObj?.isFollowUp);
    const askedQuestions = questions.map(q => (typeof q === 'string' ? q : q?.question)).filter(Boolean);

    const answeredEntries = Object.entries(existingAnswers).filter(([qKey, ansVal]) => {
      const ev = existingEvaluations[qKey];
      return !ev?.skipped && String(ansVal || '').trim().length > 0;
    });
    const lastAnswered = answeredEntries.length > 0 ? answeredEntries[answeredEntries.length - 1] : null;
    const previousQuestion = lastAnswered ? lastAnswered[0] : null;
    const previousAnswer = lastAnswered ? lastAnswered[1] : null;

    let turnResult;
    if (skipped) {
      turnResult = {
        intent: 'skip',
        spokenReaction: "No problem at all — let's move on to another question.",
        evaluation: null,
        provider: 'system'
      };
    } else {
      turnResult = await processConversationalTurnWithFallback({
        transcript: String(transcript || '').trim(),
        currentQuestion: question,
        currentQuestionCategory: currentQObj?.category || 'technical',
        interviewType: interview.type,
        nextPlannedQuestion: nextPlannedObj ? (typeof nextPlannedObj === 'string' ? nextPlannedObj : nextPlannedObj.question) : null,
        previousQuestion,
        previousAnswer,
        candidateProfile: profileData,
        conversationHistory: meta.conversationHistory || [],
        currentDifficulty,
        isFollowUp,
        askedQuestions,
        coveredTopics: meta.coveredTopics || [],
        forceSubmit: Boolean(forceSubmit)
      });
    }

    const rawIntent = turnResult.intent || 'answer';
    const intent = (rawIntent === 'incomplete' && forceSubmit) ? 'answer' : rawIntent;
    const now = new Date().toISOString();

    // 1. End interview command -> immediately finalize, do NOT score as answer or generate more questions
    if (intent === 'end_interview') {
      const { finalReport, provider } = await finalizeInterviewSession(interview, req.userId);
      return res.json({
        action: 'ended',
        intent: 'end_interview',
        completed: true,
        interviewId: interview.id,
        spokenResponse: turnResult.spokenReaction || 'Understood — ending the interview now and preparing your report.',
        advanceQuestion: false,
        overallScore: finalReport.overallScore,
        report: finalReport,
        provider
      });
    }

    // 2. Incomplete utterance -> wait
    if (intent === 'incomplete') {
      return res.json({
        action: 'wait',
        intent: 'incomplete',
        spokenResponse: '',
        advanceQuestion: false,
        provider: turnResult.provider || 'system',
        questions,
        currentDifficulty,
        conversationHistory: meta.conversationHistory || []
      });
    }

    // 3. Clarification or Repeat -> stay on same question, do NOT score
    if (intent === 'repeat' || intent === 'clarification') {
      const spokenResponse = turnResult.spokenReaction || question;
      const updatedHistory = [
        ...(meta.conversationHistory || []),
        { role: 'candidate', type: intent, question, content: String(transcript).trim(), timestamp: now },
        { role: 'interviewer', type: intent, content: spokenResponse, timestamp: now }
      ];
      const updatedMeta = {
        ...meta,
        conversationHistory: updatedHistory
      };

      const saved = await updateActiveInterviewOrConflict(
        interviewId,
        req.userId,
        { reportUrl: JSON.stringify(updatedMeta) },
        res
      );
      if (!saved) return;

      return res.json({
        action: 'respond_stay',
        intent,
        spokenResponse,
        advanceQuestion: false,
        provider: turnResult.provider,
        questions,
        currentDifficulty,
        conversationHistory: updatedHistory
      });
    }

    // 4. Correction / expansion of previous answered question
    if (intent === 'correction' && previousQuestion && previousAnswer) {
      const prevQObj = questions.find(q => (typeof q === 'string' ? q : q?.question) === previousQuestion);
      const combinedAnswer = `${previousAnswer}\nAdditional clarification: ${String(transcript).trim()}`;
      const evalObj = turnResult.evaluation || (await evaluateAnswerWithFallback(
        previousQuestion,
        combinedAnswer,
        profileData,
        {
          interviewType: interview.type,
          questionCategory: prevQObj?.category || 'technical',
          currentDifficulty,
          isFollowUp: false,
          conversationHistory: meta.conversationHistory || [],
          askedQuestions
        }
      )).evaluation;

      const updatedAnswers = { ...existingAnswers, [previousQuestion]: combinedAnswer };
      const updatedEvaluations = { ...existingEvaluations, [previousQuestion]: evalObj };
      const nextDifficulty = adaptDifficulty(currentDifficulty, evalObj);
      const reaction = turnResult.spokenReaction || 'Got it, I have updated my notes on your previous answer.';
      const spokenResponse = `${reaction} Whenever you're ready, we're on: ${question}`;

      const updatedHistory = [
        ...(meta.conversationHistory || []),
        { role: 'candidate', type: 'correction', question: previousQuestion, content: String(transcript).trim(), timestamp: now },
        { role: 'interviewer', type: 'correction', content: spokenResponse, score: evalObj?.totalScore ?? null, timestamp: now }
      ];
      const turnSpeakingMetric = analyzeTurnSpeakingMetrics(String(transcript).trim(), voiceMetrics, {
        intent: 'correction',
        skipped: false
      });
      const updatedMeta = {
        ...meta,
        currentDifficulty: nextDifficulty,
        speakingMetrics: [...(meta.speakingMetrics || []), turnSpeakingMetric],
        conversationHistory: updatedHistory
      };

      const saved = await updateActiveInterviewOrConflict(
        interviewId,
        req.userId,
        {
          answers: JSON.stringify(updatedAnswers),
          evaluations: JSON.stringify(updatedEvaluations),
          reportUrl: JSON.stringify(updatedMeta)
        },
        res
      );
      if (!saved) return;

      return res.json({
        action: 'respond_stay',
        intent: 'correction',
        evaluation: evalObj,
        updatedQuestion: previousQuestion,
        updatedAnswer: combinedAnswer,
        spokenResponse,
        advanceQuestion: false,
        provider: turnResult.provider,
        questions,
        currentDifficulty: nextDifficulty,
        conversationHistory: updatedHistory
      });
    }

    // 5. Unknown answer -> record honestly (score 0, isUnknown: true), rotate away from same topic, advance
    if (intent === 'unknown') {
      const unknownEval = turnResult.evaluation || await mockAI.evaluateAnswer(question, transcript, profileData, {
        isUnknown: true,
        interviewType: interview.type,
        questionCategory: currentQObj?.category || 'technical',
        currentDifficulty
      });

      const rotatedQuestions = qIndex >= 0
        ? rotateNextQuestionAwayFromTopic([...questions], qIndex, currentQObj)
        : [...questions];
      const nextIdx = qIndex >= 0 ? qIndex + 1 : rotatedQuestions.length;
      const nextQuestionObj = nextIdx < rotatedQuestions.length ? rotatedQuestions[nextIdx] : null;
      const nextQText = nextQuestionObj ? (typeof nextQuestionObj === 'string' ? nextQuestionObj : nextQuestionObj.question) : null;

      const reaction = turnResult.spokenReaction || 'No problem at all — let us switch to a different topic.';
      const spokenResponse = nextQText
        ? `${reaction} ${nextQText}`
        : `${reaction} That completes our questions for today.`;

      const updatedAnswers = { ...existingAnswers, [question]: String(transcript).trim() };
      const updatedEvaluations = { ...existingEvaluations, [question]: unknownEval };
      const updatedHistory = [
        ...(meta.conversationHistory || []),
        { role: 'candidate', type: 'answer', question, content: String(transcript).trim(), timestamp: now },
        { role: 'interviewer', type: 'feedback', content: unknownEval.explanation, score: unknownEval.totalScore, timestamp: now },
        { role: 'interviewer', type: nextQText ? 'question' : 'closing', content: spokenResponse, timestamp: now }
      ];
      const turnSpeakingMetric = analyzeTurnSpeakingMetrics(String(transcript).trim(), voiceMetrics, {
        intent: 'unknown',
        skipped: false
      });
      const updatedMeta = {
        ...meta,
        coveredTopics: [...new Set([...(meta.coveredTopics || []), currentQObj?.topic].filter(Boolean))],
        speakingMetrics: [...(meta.speakingMetrics || []), turnSpeakingMetric],
        conversationHistory: updatedHistory
      };

      const saved = await updateActiveInterviewOrConflict(
        interviewId,
        req.userId,
        {
          questions: JSON.stringify(rotatedQuestions),
          answers: JSON.stringify(updatedAnswers),
          evaluations: JSON.stringify(updatedEvaluations),
          reportUrl: JSON.stringify(updatedMeta)
        },
        res
      );
      if (!saved) return;

      return res.json({
        action: nextQText ? 'advance' : 'complete_ready',
        intent: 'unknown',
        evaluation: unknownEval,
        spokenResponse,
        nextQuestion: nextQText,
        advanceQuestion: true,
        provider: turnResult.provider,
        questions: rotatedQuestions,
        currentDifficulty,
        conversationHistory: updatedHistory
      });
    }

    // 6. Skip current question without scoring -> rotate away from same topic
    if (intent === 'skip') {
      const skipEval = await mockAI.evaluateAnswer(question, '', profileData, {
        skipped: true,
        interviewType: interview.type,
        questionCategory: currentQObj?.category || 'technical',
        currentDifficulty
      });
      const rotatedQuestions = qIndex >= 0
        ? rotateNextQuestionAwayFromTopic([...questions], qIndex, currentQObj)
        : [...questions];
      const nextIdx = qIndex >= 0 ? qIndex + 1 : rotatedQuestions.length;
      const nextObj = nextIdx < rotatedQuestions.length ? rotatedQuestions[nextIdx] : null;
      const nextQText = nextObj ? (typeof nextObj === 'string' ? nextObj : nextObj.question) : null;

      const updatedAnswers = { ...existingAnswers, [question]: '' };
      const updatedEvaluations = { ...existingEvaluations, [question]: skipEval };
      const reaction = turnResult.spokenReaction || "No problem, let's move on.";
      const spokenResponse = nextQText
        ? `${reaction} ${nextQText}`
        : `${reaction} That wraps up all our questions. Let's review your final report whenever you're ready.`;

      const updatedHistory = [
        ...(meta.conversationHistory || []),
        { role: 'candidate', type: 'skipped', question, content: '[Question Skipped]', timestamp: now },
        { role: 'interviewer', type: nextQText ? 'question' : 'closing', content: spokenResponse, timestamp: now }
      ];
      const turnSpeakingMetric = analyzeTurnSpeakingMetrics('', voiceMetrics, {
        intent: 'skip',
        skipped: true
      });
      const updatedMeta = {
        ...meta,
        speakingMetrics: [...(meta.speakingMetrics || []), turnSpeakingMetric],
        conversationHistory: updatedHistory
      };

      const saved = await updateActiveInterviewOrConflict(
        interviewId,
        req.userId,
        {
          questions: JSON.stringify(rotatedQuestions),
          answers: JSON.stringify(updatedAnswers),
          evaluations: JSON.stringify(updatedEvaluations),
          reportUrl: JSON.stringify(updatedMeta)
        },
        res
      );
      if (!saved) return;

      return res.json({
        action: nextQText ? 'advance' : 'complete_ready',
        intent: 'skip',
        evaluation: skipEval,
        spokenResponse,
        nextQuestion: nextQText,
        advanceQuestion: true,
        provider: turnResult.provider,
        questions: rotatedQuestions,
        currentDifficulty,
        conversationHistory: updatedHistory
      });
    }

    // 7. Substantive answer -> evaluate, adapt difficulty, max 1 non-duplicate follow-up
    const cleanAnswer = String(transcript).trim();
    const evaluation = turnResult.evaluation || (await evaluateAnswerWithFallback(
      question,
      cleanAnswer,
      profileData,
      {
        interviewType: interview.type,
        questionCategory: currentQObj?.category || 'technical',
        currentDifficulty,
        isFollowUp,
        conversationHistory: meta.conversationHistory || [],
        askedQuestions
      }
    )).evaluation;

    const nextDifficulty = adaptDifficulty(currentDifficulty, evaluation);
    const difficultyChanged = nextDifficulty !== currentDifficulty;

    let updatedQuestions = [...questions];
    let followUpQuestion = null;

    const existingFollowUpForParent = updatedQuestions.some(q => q?.isFollowUp && q?.parentQuestion === question);
    const existingFollowUpCount = updatedQuestions.filter(q => q?.isFollowUp).length;
    const candidateFollowUp = evaluation?.followUp ? String(evaluation.followUp).trim() : '';

    if (
      !isFollowUp &&
      !existingFollowUpForParent &&
      !evaluation?.isIrrelevant &&
      !evaluation?.isUnknown &&
      evaluation?.shouldAskFollowUp &&
      candidateFollowUp &&
      !isSemanticallyDuplicate(candidateFollowUp, askedQuestions) &&
      existingFollowUpCount < 3
    ) {
      followUpQuestion = {
        id: `followup-${Date.now()}`,
        question: candidateFollowUp,
        category: 'follow-up',
        difficulty: nextDifficulty.toLowerCase(),
        topic: currentQObj?.topic || 'general',
        projectFocus: currentQObj?.projectFocus || 'general',
        isFollowUp: true,
        parentQuestion: question
      };
      const insertAt = qIndex >= 0 ? qIndex + 1 : updatedQuestions.length;
      updatedQuestions.splice(insertAt, 0, followUpQuestion);
    }

    const updatedAnswers = { ...existingAnswers, [question]: cleanAnswer };
    const updatedEvaluations = { ...existingEvaluations, [question]: evaluation };

    const nextIdx = qIndex >= 0 ? qIndex + 1 : updatedQuestions.length;
    const nextQuestionObj = followUpQuestion || (nextIdx < updatedQuestions.length ? updatedQuestions[nextIdx] : null);
    const nextQuestionText = nextQuestionObj ? (typeof nextQuestionObj === 'string' ? nextQuestionObj : nextQuestionObj.question) : null;

    const reaction = (turnResult.spokenReaction || '').trim();
    let spokenResponse;
    if (nextQuestionText) {
      spokenResponse = reaction ? `${reaction} ${nextQuestionText}` : nextQuestionText;
    } else {
      const closing = "That wraps up all the questions I had for today. Thank you for walking me through your background — let's generate your evaluation report.";
      spokenResponse = reaction ? `${reaction} ${closing}` : closing;
    }

    const updatedHistory = [
      ...(meta.conversationHistory || []),
      { role: 'candidate', type: 'answer', question, content: cleanAnswer, timestamp: now },
      { role: 'interviewer', type: 'feedback', content: evaluation.explanation, score: evaluation.totalScore, timestamp: now },
      { role: 'interviewer', type: followUpQuestion ? 'follow-up' : (nextQuestionText ? 'question' : 'closing'), content: spokenResponse, timestamp: now }
    ];

    const turnSpeakingMetric = analyzeTurnSpeakingMetrics(cleanAnswer, voiceMetrics, {
      intent: 'answer',
      skipped: false
    });

    const updatedMeta = {
      ...meta,
      currentDifficulty: nextDifficulty,
      coveredTopics: [...new Set([...(meta.coveredTopics || []), currentQObj?.topic].filter(Boolean))],
      speakingMetrics: [...(meta.speakingMetrics || []), turnSpeakingMetric],
      conversationHistory: updatedHistory
    };

    const saved = await updateActiveInterviewOrConflict(
      interviewId,
      req.userId,
      {
        questions: JSON.stringify(updatedQuestions),
        answers: JSON.stringify(updatedAnswers),
        evaluations: JSON.stringify(updatedEvaluations),
        reportUrl: JSON.stringify(updatedMeta)
      },
      res
    );
    if (!saved) return;

    return res.json({
      action: nextQuestionText ? 'advance' : 'complete_ready',
      intent: 'answer',
      evaluation,
      provider: turnResult.provider,
      spokenResponse,
      followUpQuestion,
      nextQuestion: nextQuestionText,
      advanceQuestion: true,
      currentDifficulty: nextDifficulty,
      difficultyChanged,
      questions: updatedQuestions,
      conversationHistory: updatedHistory
    });
  } catch (error) {
    next(error);
  }
});

// Get interview session & report details
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const interview = await prisma.interview.findFirst({
      where: { id: req.params.id, userId: req.userId }
    });

    if (!interview) {
      return res.status(404).json({ error: 'Interview not found' });
    }

    const questions = safeJsonParse(interview.questions, []);
    const answers = safeJsonParse(interview.answers, {});
    const evaluations = safeJsonParse(interview.evaluations, {});
    const meta = parseSessionMeta(interview.reportUrl);
    const metrics = computeReportMetrics(questions, answers, evaluations, interview.type, interview.difficulty);

    res.json({
      interview: {
        id: interview.id,
        type: interview.type,
        difficulty: interview.difficulty,
        currentDifficulty: meta.currentDifficulty || interview.difficulty,
        duration: interview.duration,
        introMessage: meta.introMessage || '',
        createdAt: interview.createdAt,
        completedAt: interview.completedAt,
        overallScore: interview.overallScore ?? metrics.overallScore,
        questions,
        answers,
        evaluations,
        conversationHistory: meta.conversationHistory || [],
        report: meta.report || null
      }
    });
  } catch (error) {
    next(error);
  }
});

// Complete interview and generate final structured evaluation report
router.post('/:id/complete', authenticate, async (req, res, next) => {
  try {
    const existing = await prisma.interview.findFirst({
      where: { id: req.params.id, userId: req.userId }
    });

    if (!existing) {
      return res.status(404).json({ error: 'Interview not found' });
    }

    // If already completed with a saved report, return it idempotently
    const existingMeta = parseSessionMeta(existing.reportUrl);
    if (existing.completedAt && existingMeta.report) {
      return res.json({
        message: 'Interview already completed',
        interviewId: existing.id,
        overallScore: existing.overallScore,
        report: existingMeta.report,
        provider: existingMeta.report.provider || 'saved'
      });
    }

    const { updated, finalReport, provider, closingMsg } = await finalizeInterviewSession(existing, req.userId);

    res.json({
      message: 'Interview completed',
      closingMessage: closingMsg,
      interviewId: updated.id,
      overallScore: updated.overallScore,
      report: finalReport,
      provider
    });
  } catch (error) {
    next(error);
  }
});

// Download PDF report from saved report data (no Gemini call)
router.get('/:id/pdf', authenticate, async (req, res, next) => {
  try {
    const interview = await prisma.interview.findFirst({
      where: { id: req.params.id, userId: req.userId }
    });

    if (!interview) {
      return res.status(404).json({ error: 'Interview not found' });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { name: true, email: true }
    });

    const questions = safeJsonParse(interview.questions, []);
    const answers = safeJsonParse(interview.answers, {});
    const evaluations = safeJsonParse(interview.evaluations, {});
    const meta = parseSessionMeta(interview.reportUrl);

    let report = meta.report;
    if (!report) {
      const metrics = computeReportMetrics(questions, answers, evaluations, interview.type, interview.difficulty);
      const fallbackQual = await mockAI.generateFinalReport({
        type: interview.type,
        difficulty: interview.difficulty,
        ...metrics
      }, {});
      report = {
        ...metrics,
        ...fallbackQual,
        speakingConfidence: computeSpeakingConfidenceReport(meta.speakingMetrics || [])
      };
    }

    const pdfBuffer = await generateInterviewReportPdf({
      interview,
      report,
      candidateName: user?.name || user?.email || 'Candidate'
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="interview-report-${interview.id}.pdf"`);
    res.send(pdfBuffer);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
