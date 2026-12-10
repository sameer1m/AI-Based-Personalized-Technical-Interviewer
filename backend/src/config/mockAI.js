/**
 * Mock AI Provider for fallback and offline testing
 * Implements skill-map-driven question generation across all 9 configurations,
 * weighted rubric evaluation, and complete conversational intent handling.
 */
const { getInterviewConfig } = require('../services/interviewConfig');
const { buildCandidateSkillMap, isSemanticallyDuplicate, tokenize } = require('../services/skillMap');

class MockAIProvider {
  constructor() {
    this.provider = 'mock';
    this.version = '2.0.0';
  }

  _extractProfileContext(candidateProfile = {}) {
    const skillMap = buildCandidateSkillMap(candidateProfile);
    const combinedData = typeof candidateProfile.combinedData === 'string'
      ? JSON.parse(candidateProfile.combinedData || '{}')
      : (candidateProfile.combinedData || candidateProfile);

    return {
      skillMap,
      skills: combinedData.skills || candidateProfile.skills || [],
      languages: skillMap.programmingLanguages,
      frameworksAndTools: [...skillMap.frameworksAndLibraries, ...skillMap.toolsAndPlatforms],
      experience: skillMap.experience,
      projects: skillMap.projects,
      education: skillMap.education,
      githubRepos: skillMap.githubRepos,
      interviewTopics: candidateProfile.interviewTopics || []
    };
  }

  isEndInterviewCommand(transcript) {
    const lower = String(transcript || '').trim().toLowerCase();
    if (!lower) return false;
    return (
      /\b(end|stop|finish|complete|quit|terminate)\s+(the\s+)?interview(\s+now)?\b/i.test(lower) ||
      /^(end|stop|finish)\s+(now|please|it)\b/i.test(lower) ||
      /\b(let'?s\s+stop|that'?s\s+enough|i\s+want\s+to\s+end(\s+the\s+interview)?|wrap\s+up\s+(the\s+)?interview)\b/i.test(lower)
    );
  }

  isUnknownResponse(transcript) {
    const raw = String(transcript || '').trim();
    const lower = raw.toLowerCase();
    if (!lower) return false;
    if (
      /\b(i\s+don'?t\s+know|i\s+do\s+not\s+know|not\s+sure|no\s+idea|haven'?t\s+studied|have\s+not\s+studied|haven'?t\s+worked\s+on|have\s+not\s+worked\s+on|don'?t\s+remember|do\s+not\s+remember|no\s+experience\s+with|never\s+worked\s+with|not\s+familiar\s+with)\b/i.test(lower)
    ) {
      // Only treat as unknown if the candidate isn't also giving a long technical explanation
      return raw.split(/\s+/).length <= 28;
    }
    return false;
  }

  async generateQuestions(candidateProfile, jobDescription, interviewType, difficulty, numQuestions = 6, options = {}) {
    const ctx = this._extractProfileContext(candidateProfile);
    const config = getInterviewConfig(interviewType, difficulty);
    const existingList = (options.existingQuestions || []).map(q => String(q).trim());

    const questions = this._generateQuestions(
      ctx,
      jobDescription,
      config,
      existingList
    ).slice(0, numQuestions);

    return {
      questions,
      mock: true,
      mockInfo: {
        provider: 'Mock AI Provider',
        version: this.version,
        message: 'Generated via fallback Mock AI using candidate skill map and configuration.',
        generatedAt: new Date().toISOString()
      }
    };
  }

  async evaluateAnswer(question, answer, candidateProfile, options = {}) {
    const ctx = this._extractProfileContext(candidateProfile);
    const interviewType = (options.interviewType || 'TECHNICAL').toUpperCase();
    const questionCategory = options.questionCategory || 'technical';

    if (options.skipped || !String(answer || '').trim()) {
      return {
        skipped: true,
        isUnknown: false,
        isIrrelevant: false,
        rubricUsed: this._rubricType(questionCategory, interviewType),
        scores: null,
        totalScore: null,
        correctPoints: [],
        correctConcepts: [],
        missingConcepts: ['Question was skipped by the candidate.'],
        expectedConcepts: [],
        strengths: [],
        improvements: ['Attempt to outline your high-level thought process even if unsure of every detail.'],
        improvementSuggestion: 'Attempt to outline your high-level thought process even if unsure of every detail.',
        idealAnswer: this._generateIdealAnswer(question, ctx, questionCategory),
        sampleAnswer: this._generateIdealAnswer(question, ctx, questionCategory),
        shouldAskFollowUp: false,
        followUp: null,
        recommendedDifficulty: (options.currentDifficulty || 'INTERMEDIATE').toLowerCase(),
        explanation: 'This question was skipped or left unanswered, so no score was assigned.',
        mock: true
      };
    }

    if (options.isUnknown || this.isUnknownResponse(answer)) {
      const ideal = this._generateIdealAnswer(question, ctx, questionCategory);
      return {
        skipped: false,
        isUnknown: true,
        isIrrelevant: false,
        rubricUsed: this._rubricType(questionCategory, interviewType),
        scores: { correctness: 0, conceptual: 0, problemSolving: 0, communication: 5 },
        totalScore: 0,
        correctPoints: [],
        correctConcepts: [],
        missingConcepts: ['Candidate indicated they do not know or have not worked on this topic.'],
        expectedConcepts: [ideal],
        strengths: ['Honest acknowledgment of a knowledge or experience gap.'],
        improvements: ['Review the core concepts for this topic before your next session.'],
        improvementSuggestion: 'Review the foundational concepts and try building a small example.',
        idealAnswer: ideal,
        sampleAnswer: ideal,
        shouldAskFollowUp: false,
        followUp: null,
        recommendedDifficulty: (options.currentDifficulty || 'INTERMEDIATE').toLowerCase() === 'advanced' ? 'intermediate' : 'beginner',
        explanation: 'The candidate stated they do not know or have not worked on this topic. Recorded honestly without repeating the question.',
        mock: true
      };
    }

    const evaluation = this._generateEvaluation(question, answer, ctx, {
      ...options,
      interviewType,
      questionCategory
    });

    return {
      ...evaluation,
      mock: true,
      mockInfo: {
        provider: 'Mock AI Provider',
        version: this.version,
        message: 'Evaluated via fallback Mock AI.',
        generatedAt: new Date().toISOString()
      }
    };
  }

  _rubricType(questionCategory, interviewType) {
    const cat = String(questionCategory || '').toLowerCase();
    if (interviewType === 'HR' || ['behavioral', 'motivational', 'leadership', 'situational', 'teamwork', 'ethical', 'strategic', 'introduction'].includes(cat)) {
      return 'hr';
    }
    if (cat === 'project' || cat === 'follow-up') {
      return 'project';
    }
    return 'technical';
  }

  _generateEvaluation(question, answer, ctx, options = {}) {
    const trimmed = String(answer || '').trim();
    const answerLower = trimmed.toLowerCase();
    const words = trimmed.split(/\s+/).filter(Boolean);
    const wordCount = words.length;
    const rubricUsed = this._rubricType(options.questionCategory, options.interviewType);

    const questionTokens = tokenize(question);
    const answerTokens = new Set(tokenize(trimmed));

    const matchedQuestionTerms = questionTokens.filter(t => answerTokens.has(t));
    const candidateTerms = [
      ...ctx.skills,
      ...ctx.languages,
      ...ctx.frameworksAndTools,
      ...ctx.projects.map(p => p.name),
      ...ctx.githubRepos.map(r => r.name)
    ].filter(Boolean).map(t => t.toLowerCase());
    const matchedCandidateTerms = [...new Set(candidateTerms.filter(t => t.length > 1 && answerLower.includes(t)))];

    // Check domain relevance & correctness signals
    const hasTechnicalSubstance = /(function|class|object|async|await|promise|event loop|queue|stack|tree|graph|hash|index|query|join|schema|norm|cache|redis|http|rest|status|state|props|hook|component|thread|process|memory|complexity|o\(|linear|logarithmic|model|train|overfit|gradient|loss|accuracy|validation|test|docker|jwt|token|encryption|middleware|error|exception|reconnection|backoff)/i.test(answerLower);
    const hasActionDetail = /(built|designed|implemented|optimized|debugged|tested|deployed|refactored|handled|used|configured|created|resolved|managed|aligned|prioritized|measured)/i.test(answerLower);
    const hasReasoning = /(because|therefore|tradeoff|trade-off|pros|cons|performance|scalability|security|latency|complexity|memory|reliability|maintainability|so that|instead of|whereas|resulted in|learned)/i.test(answerLower);
    const hasStarSignals = /(situation|task|action|result|team|colleague|stakeholder|conflict|deadline|feedback|outcome|resolved|compromise|communicated)/i.test(answerLower);

    // Detect explicitly wrong / contradictory / irrelevant fluff
    const isBlatantlyWrong = /(arrays have o\(n\) random access|sql is not a database|python has no functions|http is a database|html is a programming language for backend|stack is fifo|queue is lifo)/i.test(answerLower);
    const isVagueFluff = wordCount >= 18 && matchedQuestionTerms.length === 0 && matchedCandidateTerms.length === 0 && !hasTechnicalSubstance && !hasStarSignals;
    const isOffTopic = (wordCount >= 3 && matchedQuestionTerms.length === 0 && matchedCandidateTerms.length === 0 && !hasTechnicalSubstance && !hasStarSignals) ||
      /\b(pizza|weather|football|cricket|movie|unrelated)\b/i.test(answerLower);

    let correctness, conceptual, problemSolving, communication;

    if (isBlatantlyWrong) {
      correctness = 1.5;
      conceptual = 2;
      problemSolving = 2;
      communication = 5;
    } else if (isOffTopic || isVagueFluff) {
      correctness = 1;
      conceptual = 1.5;
      problemSolving = 1;
      communication = isVagueFluff ? 4 : 3;
    } else if (rubricUsed === 'hr') {
      const relevant = matchedQuestionTerms.length > 0 || hasStarSignals || hasActionDetail;
      correctness = Math.min(10, 4 + (relevant ? 3 : 0) + (hasStarSignals ? 2 : 0) + (hasReasoning ? 1 : 0));
      conceptual = Math.min(10, 4 + (hasStarSignals ? 3 : 0) + (hasActionDetail ? 2 : 0) + (hasReasoning ? 1 : 0));
      problemSolving = Math.min(10, 4 + (hasActionDetail ? 3 : 0) + (hasReasoning ? 2 : 0));
      communication = Math.min(10, (wordCount >= 10 ? 6 : 4) + (hasReasoning ? 2 : 0) + (hasStarSignals ? 2 : 0));
    } else {
      // Concise accurate answers should NOT be penalized simply for fewer words
      const hasCoreSignal = hasTechnicalSubstance || matchedQuestionTerms.length >= 2 || matchedCandidateTerms.length >= 1;
      correctness = Math.min(10, (hasCoreSignal ? 6 : 3) + (matchedQuestionTerms.length >= 2 ? 1.5 : 0) + (hasTechnicalSubstance ? 1.5 : 0) + (hasReasoning ? 1 : 0));
      conceptual = Math.min(10, (hasCoreSignal ? 5.5 : 3) + (hasReasoning ? 2.5 : 0) + (matchedCandidateTerms.length > 0 ? 1 : 0) + (hasTechnicalSubstance ? 1 : 0));
      problemSolving = Math.min(10, 4 + (hasActionDetail ? 2.5 : 0) + (hasReasoning ? 2.5 : 0) + (matchedCandidateTerms.length > 0 ? 1 : 0));
      communication = Math.min(10, (hasCoreSignal ? 6.5 : 4.5) + (hasReasoning ? 2 : 0) + (wordCount >= 12 ? 1.5 : 0));
    }

    const totalScore = rubricUsed === 'hr'
      ? Math.round((correctness * 0.4 + conceptual * 0.35 + communication * 0.25) * 10) / 10
      : Math.round((correctness * 0.4 + conceptual * 0.25 + problemSolving * 0.2 + communication * 0.15) * 10) / 10;

    const scores = {
      correctness,
      conceptual,
      problemSolving,
      communication,
      technical: correctness,
      relevance: isOffTopic ? 1 : correctness
    };

    const correctPoints = [];
    if (!isBlatantlyWrong && !isOffTopic && !isVagueFluff) {
      if (matchedCandidateTerms.length > 0) {
        correctPoints.push(`Referenced relevant profile technologies/projects: ${matchedCandidateTerms.slice(0, 4).join(', ')}`);
      }
      if (hasTechnicalSubstance) {
        correctPoints.push('Used accurate technical concepts relevant to the question');
      }
      if (hasActionDetail) {
        correctPoints.push('Explained concrete implementation or behavioral actions');
      }
      if (hasReasoning) {
        correctPoints.push('Included reasoning, trade-offs, or outcomes');
      }
    }

    const missingConcepts = [];
    if (isBlatantlyWrong) {
      missingConcepts.push('Core technical facts in the answer are inaccurate.');
    }
    if (isOffTopic || isVagueFluff) {
      missingConcepts.push('Answer did not directly address the question with concrete substance.');
    }
    if (!hasReasoning && !isOffTopic) {
      missingConcepts.push('Trade-offs, complexity/edge cases, or measurable outcomes.');
    }
    if (rubricUsed === 'hr' && !hasStarSignals && !isOffTopic) {
      missingConcepts.push('Clear Situation-Task-Action-Result (STAR) structure.');
    }

    const idealAnswer = this._generateIdealAnswer(question, ctx, options.questionCategory);
    const expectedConcepts = [...correctPoints, ...missingConcepts].slice(0, 5);
    const improvementSuggestion = missingConcepts[0] || 'Continue structuring answers around concrete decisions, edge cases, and measurable results.';

    const currentDiff = (options.currentDifficulty || 'INTERMEDIATE').toLowerCase();
    let recommendedDifficulty = currentDiff;
    if (totalScore >= 8) {
      recommendedDifficulty = currentDiff === 'beginner' ? 'intermediate' : 'advanced';
    } else if (totalScore <= 4) {
      recommendedDifficulty = currentDiff === 'advanced' ? 'intermediate' : 'beginner';
    }

    // Only follow up if NOT already a follow-up, answer was not irrelevant/unknown, and score is mid-range needing probing
    const askedList = options.askedQuestions || [];
    const followUpCandidate = this._generateFollowUp(question, answer, ctx, matchedCandidateTerms, rubricUsed);
    const shouldAskFollowUp = Boolean(
      followUpCandidate &&
      !options.isFollowUp &&
      !isOffTopic &&
      !isBlatantlyWrong &&
      totalScore >= 4 &&
      totalScore < 8.5 &&
      !isSemanticallyDuplicate(followUpCandidate, askedList)
    );

    return {
      skipped: false,
      isUnknown: false,
      isIrrelevant: isOffTopic || isVagueFluff,
      rubricUsed,
      scores,
      totalScore,
      correctPoints,
      correctConcepts: correctPoints,
      missingConcepts,
      expectedConcepts,
      strengths: correctPoints.length ? correctPoints : ['Attempted to answer the question'],
      improvements: [improvementSuggestion],
      improvementSuggestion,
      idealAnswer,
      sampleAnswer: idealAnswer,
      shouldAskFollowUp,
      followUp: shouldAskFollowUp ? followUpCandidate : null,
      recommendedDifficulty,
      explanation: isBlatantlyWrong
        ? `Low score (${totalScore}/10): technical inaccuracies detected.`
        : (isOffTopic || isVagueFluff)
        ? `Low score (${totalScore}/10): answer appeared vague or off-topic relative to the question.`
        : `Scored ${totalScore}/10 using the ${rubricUsed} rubric (40% correctness/relevance, 25% conceptual, 20% practical, 15% clarity).`
    };
  }

  _generateIdealAnswer(question, ctx, category) {
    if (category === 'behavioral' || category === 'motivational' || category === 'leadership' || category === 'situational') {
      return 'Use the STAR method: briefly frame the situation and your responsibility, describe the specific actions and communication steps you took, and share the concrete outcome and reflection.';
    }
    if (/python/i.test(question)) {
      return 'Explain Python core semantics clearly (e.g., mutable vs immutable objects, list/dict lookups, generators/decorators, or OOP principles) and illustrate with a brief practical usage example.';
    }
    if (/java/i.test(question)) {
      return 'Cover core Java principles (encapsulation, inheritance, polymorphism, interfaces vs abstract classes, collections, or JVM memory/exception handling) with a concrete example.';
    }
    if (/sql|database|dbms|index/i.test(question)) {
      return 'Discuss relational normalization/keys, how B-tree indexes speed up selective reads while adding write overhead, and query plan verification.';
    }
    const sampleProject = ctx.githubRepos[0]?.name || ctx.projects[0]?.name;
    const sampleTech = ctx.skills.slice(0, 3).join(', ') || 'your declared stack';
    if (sampleProject && /project|repository|architecture/i.test(question)) {
      return `Explain the goal of ${sampleProject}, how data flows across ${sampleTech}, why you chose that architecture, edge cases handled, and how you tested or would improve it.`;
    }
    return `Give a concise, accurate explanation of the core concept, highlight a practical trade-off or edge case, and anchor it with an example from ${sampleTech}.`;
  }

  _generateFollowUp(question, answer, ctx, matchedTerms, rubricUsed) {
    const lowerAns = String(answer || '').toLowerCase();
    const isIntro = /introduce yourself/i.test(question);

    if (rubricUsed === 'hr' && !isIntro) {
      if (/\b(conflict|disagree|challenge|difficult)\b/i.test(lowerAns)) {
        return 'What was the turning point in resolving that disagreement, and what would you approach differently today?';
      }
      return 'Looking back at that situation, what was the hardest decision you had to make and what did you take away from it?';
    }

    // Context-aware follow-ups driven by what the candidate actually said
    if (/resume/i.test(lowerAns) && /github/i.test(lowerAns)) {
      return 'How do you combine both the resume and GitHub sources so the questions stay grounded in verified skills?';
    }
    if (/(combined|candidate)\s+profile|extract/i.test(lowerAns)) {
      return 'How do you make sure the system avoids asking about technologies that are not actually supported by the candidate profile?';
    }
    if (/\b(cache|caching|redis)\b/i.test(lowerAns)) {
      return 'How did you handle cache invalidation or stale data when updates happened?';
    }
    if (/\b(jwt|auth|authentication|oauth|session)\b/i.test(lowerAns)) {
      return 'How do you handle token expiration, unauthorized access, or session isolation there?';
    }
    if (/\b(sql|database|postgres|sqlite|schema|index|prisma)\b/i.test(lowerAns)) {
      return 'What query bottlenecks or schema trade-offs came up as data or concurrency grew?';
    }
    if (/\b(api|endpoint|rest|backend|express|flask|fastapi)\b/i.test(lowerAns)) {
      return 'How did you structure validation, error handling, and timeouts across those endpoints?';
    }
    if (/\b(model|train|accuracy|dataset|llm|gemini|ai)\b/i.test(lowerAns)) {
      return 'How do you validate outputs or handle failures and edge cases when the AI response is noisy or unavailable?';
    }

    if (/introduce yourself/i.test(question)) {
      const mentioned = matchedTerms[0] || ctx.githubRepos[0]?.name || ctx.projects[0]?.name;
      if (mentioned) {
        return `You mentioned ${mentioned} — what was the trickiest technical challenge you had to solve there?`;
      }
      return 'From your background, which technical problem required the most careful debugging or design thinking?';
    }
    if (matchedTerms.length > 0) {
      return `With ${matchedTerms[0]} in that scenario, how did you handle edge cases or failures?`;
    }
    return 'What edge cases or performance constraints would you watch out for with that approach?';
  }

  async generateFinalReport(interviewData, candidateProfile) {
    const ctx = this._extractProfileContext(candidateProfile);
    const config = getInterviewConfig(interviewData.type, interviewData.difficulty);
    const evals = interviewData.questionEvaluations || [];
    const answered = evals.filter(item => !item.skipped && item.evaluation && item.evaluation.totalScore != null);

    const strengths = [];
    const weaknesses = [];
    const revisionTopics = new Set();

    for (const item of answered) {
      for (const s of (item.evaluation.correctPoints || item.evaluation.strengths || [])) {
        if (!strengths.includes(s)) strengths.push(s);
      }
      for (const m of (item.evaluation.missingConcepts || [])) {
        if (!weaknesses.includes(m)) weaknesses.push(m);
      }
      if (item.evaluation.totalScore < 7) {
        if (item.topic && item.topic !== 'general') {
          revisionTopics.add(item.topic);
        } else if (item.projectFocus && item.projectFocus !== 'general' && item.projectFocus !== 'none') {
          revisionTopics.add(`Architecture & edge cases in ${item.projectFocus}`);
        }
      }
    }

    if (interviewData.skippedCount > 0) {
      weaknesses.push(`${interviewData.skippedCount} question(s) were skipped during the interview.`);
    }

    const cats = interviewData.categoryScores || {};
    if (typeof cats.technical === 'number' && cats.technical < 7) {
      revisionTopics.add('Core fundamentals of your declared languages and frameworks');
    }
    if (typeof cats.problemSolving === 'number' && cats.problemSolving < 7) {
      revisionTopics.add('Practical problem solving, edge-case analysis, and complexity trade-offs');
    }
    if (typeof cats.communication === 'number' && cats.communication < 7) {
      revisionTopics.add('Structured technical & STAR communication');
    }

    const revisionList = [...revisionTopics];
    if (revisionList.length === 0 && ctx.languages.length > 0) {
      revisionList.push(`Deepening applied mastery in ${ctx.languages.slice(0, 3).join(', ')}`);
    }

    const recommendedPractice = [
      config.type === 'HR'
        ? 'Prepare 4–5 concise STAR stories covering teamwork, conflict, failure, and ownership.'
        : 'Practice explaining core fundamentals first, then walking through project trade-offs and edge cases.',
      revisionList[0] ? `Target focused practice on: ${revisionList[0]}.` : 'Review missed concepts from your evaluated questions.'
    ];

    const learningRoadmap = [
      {
        phase: 'Week 1: Core Fundamentals',
        focus: revisionList[0] || (ctx.languages[0] || 'Core concepts'),
        actions: 'Review official documentation and practice explaining fundamentals aloud concisely.'
      },
      {
        phase: 'Week 2: Applied & Project Depth',
        focus: ctx.projects[0]?.name || ctx.githubRepos[0]?.name || 'Practical implementation',
        actions: 'Document architecture choices, bottlenecks, and test edge cases in your existing projects.'
      }
    ];

    const learningResources = revisionList.slice(0, 4).map(topic => ({
      topic,
      resource: 'Official language/framework documentation and targeted practice problems',
      reason: 'Directly addresses gaps observed in your evaluated responses'
    }));

    const score = interviewData.overallScore;
    const summary = answered.length === 0
      ? `No questions were answered in this ${config.label} session, so no performance score was assigned.`
      : `Completed ${answered.length} evaluated question(s) (${interviewData.skippedCount} skipped) in ${config.label} with an overall score of ${score}/10.`;

    const fmtCat = (val, label) => (val === null || val === undefined || val === 'Not assessed')
      ? `${label}: Not assessed in this session.`
      : `${label} averaged ${val}/10 across evaluated questions.`;

    return {
      summary,
      technicalAssessment: fmtCat(cats.technical, 'Technical correctness'),
      problemSolvingAssessment: fmtCat(cats.problemSolving, 'Problem solving'),
      communicationAssessment: fmtCat(cats.communication, 'Communication'),
      projectUnderstandingAssessment: fmtCat(cats.projectUnderstanding ?? interviewData.projectUnderstandingScore, 'Project understanding'),
      strengths: strengths.slice(0, 6),
      weaknesses: weaknesses.slice(0, 6),
      revisionTopics: revisionList,
      recommendedPractice,
      learningRoadmap,
      learningResources,
      recommendations: recommendedPractice,
      provider: 'mock'
    };
  }

  _classifyIntentDeterministic(transcript, hasPreviousAnswer, forceSubmit = false) {
    const raw = String(transcript || '').trim();
    const lower = raw.toLowerCase();

    if (!raw) return 'incomplete';

    if (this.isEndInterviewCommand(raw)) {
      return 'end_interview';
    }

    const words = raw.split(/\s+/).filter(Boolean);
    const isPureThinkingPause =
      /^((um+|uh+|hmm+|well|let me think|hold on|one second|wait(\s+a\s+(sec|second|moment))?|give me a\s+(moment|second))[\s,]*)+[.!?]*$/i.test(lower);
    const isShortDanglingFragment =
      !forceSubmit &&
      words.length <= 5 &&
      /\b(and|or|because|so|but|since|while|if)$/i.test(lower);

    if (isPureThinkingPause || isShortDanglingFragment) {
      return 'incomplete';
    }

    if (/^(skip|pass|next question|move on|let'?s skip|can we skip)/i.test(lower) ||
        /\b(skip this|move to the next|pass on this)\b/i.test(lower)) {
      return 'skip';
    }

    if (this.isUnknownResponse(raw)) {
      return 'unknown';
    }

    if (/\b(repeat|say that again|come again|pardon|didn'?t catch|hear that again|restate)\b/i.test(lower) &&
        raw.split(/\s+/).length <= 16) {
      return 'repeat';
    }

    if (/\b(clarify|what do you mean|can you explain|explain the question|don'?t understand the question|what are you asking|rephrase|be more specific)\b/i.test(lower) &&
        raw.split(/\s+/).length <= 20) {
      return 'clarification';
    }

    if (hasPreviousAnswer && /^(actually|wait,?\s+i forgot|let me add|to add to my previous|correcting my previous)/i.test(lower)) {
      return 'correction';
    }

    return 'answer';
  }

  _buildNaturalReaction(evaluation, answer, conversationHistory = []) {
    if (evaluation?.isUnknown) {
      return 'No worries at all — thanks for being upfront about that. Let us switch to a different topic.';
    }
    if (evaluation?.isIrrelevant) {
      return 'I hear you, though that did not directly address the question. Let us move ahead.';
    }

    const lowerAns = String(answer || '').toLowerCase();
    const recentBotMsgs = (conversationHistory || [])
      .filter(h => h.role === 'interviewer')
      .slice(-4)
      .map(h => String(h.content || '').toLowerCase());

    const pickOpener = (candidates) => {
      const fresh = candidates.find(c => !recentBotMsgs.some(prev => prev.startsWith(c.toLowerCase())));
      return fresh || candidates[0];
    };

    // Detect a concrete topic/mechanism from what the candidate actually said
    let topicEcho = null;
    if (/resume/i.test(lowerAns) && /github/i.test(lowerAns)) {
      topicEcho = 'combining resume details with GitHub repository data gives solid context';
    } else if (/combined\s+profile|candidate\s+profile/i.test(lowerAns)) {
      topicEcho = 'structuring both sources into a single profile keeps things consistent';
    } else if (/\b(jwt|authentication|auth|authorization)\b/i.test(lowerAns)) {
      topicEcho = 'anchoring user isolation around authentication is key';
    } else if (/\b(sql|postgres|sqlite|index|indexes|database)\b/i.test(lowerAns)) {
      topicEcho = 'focusing on data modeling and query efficiency makes sense';
    } else if (/\b(cache|caching|redis|performance|latency)\b/i.test(lowerAns)) {
      topicEcho = 'thinking through caching and latency is a practical angle';
    } else if (/\b(react|frontend|component|state)\b/i.test(lowerAns)) {
      topicEcho = 'managing component state cleanly is crucial on the frontend';
    } else if (/\b(python|flask|fastapi|node|express|api)\b/i.test(lowerAns)) {
      topicEcho = 'structuring clean backend APIs around that stack works well';
    }

    const score = evaluation?.totalScore ?? 5;
    if (topicEcho) {
      const opener = score >= 7.5
        ? pickOpener(['That makes a lot of sense', 'Good approach', 'Clear explanation', 'I see'])
        : pickOpener(['I see', 'Got it', 'Understood', 'Fair point']);
      return `${opener} — ${topicEcho}.`;
    }

    if (score >= 7.5) {
      return pickOpener([
        'Got it — your explanation and reasoning come across clearly.',
        'Good explanation — that directly addresses the core mechanism.',
        'Makes sense — you explained that trade-off clearly.'
      ]);
    }
    if ((answer || '').split(/\s+/).length < 10) {
      return pickOpener([
        'Thanks for the concise summary.',
        'Got it, appreciate the direct answer.'
      ]);
    }
    return pickOpener([
      'Understood, thanks for walking me through your thinking.',
      'I see, thanks for sharing how you approached that.',
      'Got it — appreciate the context.'
    ]);
  }

  _clarifyQuestionText(question) {
    if (/introduce yourself/i.test(question)) {
      return 'Sure — share a brief overview of your background and one project or experience you enjoyed working on.';
    }
    if (/architecture|design/i.test(question)) {
      return 'Sure — I am asking how the main components fit together, how data moves through the system, and why you made those choices.';
    }
    return `Of course — to put it more simply: ${question} Feel free to answer using a concrete example from your experience.`;
  }

  async processConversationalTurn({
    transcript,
    currentQuestion,
    currentQuestionCategory,
    interviewType,
    previousQuestion,
    previousAnswer,
    candidateProfile,
    conversationHistory,
    currentDifficulty,
    isFollowUp,
    askedQuestions,
    forceSubmit = false
  }) {
    const intent = this._classifyIntentDeterministic(transcript, Boolean(previousQuestion && previousAnswer), forceSubmit);

    if (intent === 'end_interview') {
      return {
        intent: 'end_interview',
        spokenReaction: 'Understood — ending the interview now and preparing your final evaluation report.',
        evaluation: null,
        provider: 'mock'
      };
    }

    if (intent === 'incomplete') {
      return {
        intent: 'incomplete',
        spokenReaction: '',
        evaluation: null,
        provider: 'mock'
      };
    }

    if (intent === 'repeat') {
      return {
        intent: 'repeat',
        spokenReaction: `Sure, here is the question again: ${currentQuestion}`,
        evaluation: null,
        provider: 'mock'
      };
    }

    if (intent === 'clarification') {
      return {
        intent: 'clarification',
        spokenReaction: this._clarifyQuestionText(currentQuestion),
        evaluation: null,
        provider: 'mock'
      };
    }

    if (intent === 'skip') {
      return {
        intent: 'skip',
        spokenReaction: 'No problem at all — let us move to another question.',
        evaluation: null,
        provider: 'mock'
      };
    }

    if (intent === 'unknown') {
      const evaluation = await this.evaluateAnswer(currentQuestion, transcript, candidateProfile, {
        isUnknown: true,
        interviewType,
        questionCategory: currentQuestionCategory,
        currentDifficulty
      });
      return {
        intent: 'unknown',
        spokenReaction: 'No problem — thanks for letting me know. Let us move on to a different topic.',
        evaluation,
        provider: 'mock'
      };
    }

    const targetAnswer = intent === 'correction'
      ? `${previousAnswer}\nAdditional clarification: ${transcript}`
      : transcript;
    const targetQuestion = intent === 'correction' ? previousQuestion : currentQuestion;

    const evaluation = await this.evaluateAnswer(targetQuestion, targetAnswer, candidateProfile, {
      interviewType,
      questionCategory: currentQuestionCategory,
      currentDifficulty,
      isFollowUp,
      askedQuestions
    });

    return {
      intent,
      spokenReaction: intent === 'correction'
        ? 'Got it — I have updated my notes on your previous answer.'
        : this._buildNaturalReaction(evaluation, targetAnswer, conversationHistory),
      evaluation,
      provider: 'mock'
    };
  }

  _addUnique(questions, seenList, item) {
    if (!item?.question) return;
    if (!isSemanticallyDuplicate(item.question, seenList)) {
      seenList.push(item.question);
      questions.push(item);
    }
  }

  _generateQuestions(ctx, jobDescription, config, existingQuestions = []) {
    const questions = [];
    const seenList = [...existingQuestions];
    const { skillMap, experience, projects, githubRepos } = ctx;
    const type = config.type;
    const diff = config.difficulty.toLowerCase();

    const hrPool = [];
    const techFundamentalsPool = [];
    const practicalPool = [];
    const projectPool = [];

    const primaryProj = projects[0]?.name || githubRepos[0]?.name || null;
    const primaryExp = experience[0]
      ? [experience[0].title, experience[0].company].filter(Boolean).join(' at ')
      : null;

    // --- Build HR Pool tailored strictly to BEGINNER / INTERMEDIATE / ADVANCED ---
    if (type === 'HR' || type === 'COMPLETE') {
      if (config.difficulty === 'BEGINNER') {
        hrPool.push(
          {
            question: primaryProj
              ? `What motivated you to build ${primaryProj}, and what are your short-term career goals as a developer?`
              : 'What motivates you in your career right now, and what are your short-term goals?',
            category: 'motivational',
            difficulty: 'beginner',
            topic: 'Career Motivation',
            projectFocus: primaryProj || 'general'
          },
          {
            question: 'What would you consider your biggest professional strength and one area you are actively trying to improve?',
            category: 'behavioral',
            difficulty: 'beginner',
            topic: 'Self-Awareness',
            projectFocus: 'general'
          },
          {
            question: primaryExp
              ? `Walk me through your experience as ${primaryExp} — what day-to-day responsibilities did you enjoy most?`
              : 'How do you stay organized and maintain professional habits when working on assignments or team tasks?',
            category: 'behavioral',
            difficulty: 'beginner',
            topic: 'Professional Habits',
            projectFocus: primaryExp || 'general'
          },
          {
            question: 'Why are you interested in this role, and what kind of team environment helps you learn fastest?',
            category: 'motivational',
            difficulty: 'beginner',
            topic: 'Role Alignment',
            projectFocus: 'general'
          }
        );
      } else if (config.difficulty === 'INTERMEDIATE') {
        hrPool.push(
          {
            question: primaryProj
              ? `Using the STAR format, tell me about a disagreement or miscommunication you faced while working on ${primaryProj} or a team project, and how you resolved it.`
              : 'Using the STAR format, tell me about a disagreement with a teammate or peer and how you resolved it.',
            category: 'behavioral',
            difficulty: 'intermediate',
            topic: 'Conflict Resolution',
            projectFocus: primaryProj || 'general'
          },
          {
            question: 'Describe a time you missed or nearly missed a tight deadline. What trade-offs did you make and what did you learn?',
            category: 'situational',
            difficulty: 'intermediate',
            topic: 'Deadline & Ownership',
            projectFocus: 'general'
          },
          {
            question: 'Tell me about a time a feature or approach you built failed or received critical feedback. How did you respond?',
            category: 'behavioral',
            difficulty: 'intermediate',
            topic: 'Handling Failure',
            projectFocus: 'general'
          },
          {
            question: primaryExp
              ? `During your role as ${primaryExp}, how did you collaborate across teammates to keep work moving smoothly?`
              : 'Give an example of how you helped a teammate who was blocked while still delivering your own tasks.',
            category: 'teamwork',
            difficulty: 'intermediate',
            topic: 'Team Collaboration',
            projectFocus: primaryExp || 'general'
          }
        );
      } else {
        // HR ADVANCED
        hrPool.push(
          {
            question: 'Describe an ethical or technical integrity dilemma where taking a shortcut would have met a deadline, and how you navigated that decision.',
            category: 'ethical',
            difficulty: 'advanced',
            topic: 'Ethical Judgment',
            projectFocus: 'general'
          },
          {
            question: 'Tell me about a time you had to align conflicting stakeholders or lead a team through sudden shifting priorities.',
            category: 'leadership',
            difficulty: 'advanced',
            topic: 'Leadership & Stakeholder Alignment',
            projectFocus: 'general'
          },
          {
            question: 'How have you handled mentoring an underperforming teammate or mediating a recurring conflict inside a team?',
            category: 'leadership',
            difficulty: 'advanced',
            topic: 'Managing Team Dynamics',
            projectFocus: 'general'
          },
          {
            question: 'Describe a strategic decision you owned where data was incomplete and the outcome carried high risk.',
            category: 'strategic',
            difficulty: 'advanced',
            topic: 'Strategic Decision-Making',
            projectFocus: 'general'
          }
        );
      }

      if (type === 'HR') {
        if (jobDescription && jobDescription.trim()) {
          hrPool.push({
            question: `Looking at the target role ("${jobDescription.trim().slice(0, 90)}..."), how do your interpersonal strengths and past teamwork prepare you for it?`,
            category: 'motivational',
            difficulty: diff,
            topic: 'Role Fit',
            projectFocus: 'job-description'
          });
        }
        for (const item of hrPool) {
          this._addUnique(questions, seenList, item);
        }
        return questions;
      }
    }

    // --- Build Technical Fundamentals & Practical Pools STRICTLY from Candidate Skill Map ---
    const langs = skillMap.programmingLanguages;
    const subjects = skillMap.technicalSubjects;
    const fws = skillMap.frameworksAndLibraries;

    if (!skillMap.hasPersonalizationData) {
      // Honest handling when neither resume nor GitHub is available
      techFundamentalsPool.push(
        {
          question: 'Since no resume or GitHub skills are linked yet, let us start with programming basics: how do you break down a problem before writing code in your preferred language?',
          category: 'fundamentals',
          difficulty: diff,
          topic: 'General Problem Solving',
          projectFocus: 'none'
        },
        {
          question: 'Can you explain the difference between an array/list and a hash map/dictionary, and when you would choose one over the other?',
          category: 'fundamentals',
          difficulty: diff,
          topic: 'Core Data Structures',
          projectFocus: 'none'
        },
        {
          question: 'Walk me through a programming task or assignment you completed recently and how you tested that it worked correctly.',
          category: 'practical',
          difficulty: diff,
          topic: 'Testing & Debugging',
          projectFocus: 'none'
        }
      );
    } else {
      // Language-specific fundamentals ONLY for declared/demonstrated languages
      if (langs.includes('Python')) {
        if (config.difficulty === 'BEGINNER') {
          techFundamentalsPool.push({
            question: 'In Python, what is the difference between mutable types like lists/dictionaries and immutable types like tuples/strings, and why does that matter when passing arguments to functions?',
            category: 'fundamentals',
            difficulty: 'beginner',
            topic: 'Python Fundamentals',
            projectFocus: 'general'
          });
        } else if (config.difficulty === 'INTERMEDIATE') {
          techFundamentalsPool.push({
            question: 'In Python, how do generators and decorators work under the hood, and when would you choose a generator over building a full list?',
            category: 'technical',
            difficulty: 'intermediate',
            topic: 'Python Practical Concepts',
            projectFocus: 'general'
          });
        } else {
          techFundamentalsPool.push({
            question: 'In Python, how does the Global Interpreter Lock (GIL) impact CPU-bound vs I/O-bound workloads, and how do asyncio, multiprocessing, and C-extensions navigate it?',
            category: 'technical',
            difficulty: 'advanced',
            topic: 'Python Internals & Concurrency',
            projectFocus: 'general'
          });
        }
      }

      if (langs.includes('Java')) {
        if (config.difficulty === 'BEGINNER') {
          techFundamentalsPool.push({
            question: 'In Java, how do abstract classes differ from interfaces, and how do encapsulation and polymorphism help organize object-oriented code?',
            category: 'fundamentals',
            difficulty: 'beginner',
            topic: 'Java OOP Fundamentals',
            projectFocus: 'general'
          });
        } else if (config.difficulty === 'INTERMEDIATE') {
          techFundamentalsPool.push({
            question: 'In Java, how does HashMap handle collisions internally, and why must equals() and hashCode() remain consistent?',
            category: 'technical',
            difficulty: 'intermediate',
            topic: 'Java Collections & Hashing',
            projectFocus: 'general'
          });
        } else {
          techFundamentalsPool.push({
            question: 'In Java, how do JVM garbage collection generations and thread-safe collections (such as ConcurrentHashMap) balance throughput and latency under concurrent load?',
            category: 'technical',
            difficulty: 'advanced',
            topic: 'Java Concurrency & JVM',
            projectFocus: 'general'
          });
        }
      }

      if (langs.includes('JavaScript') || langs.includes('TypeScript')) {
        if (config.difficulty === 'BEGINNER') {
          techFundamentalsPool.push({
            question: 'In JavaScript, how do let, const, and var differ in scope and hoisting, and what is a closure?',
            category: 'fundamentals',
            difficulty: 'beginner',
            topic: 'JavaScript Fundamentals',
            projectFocus: 'general'
          });
        } else if (config.difficulty === 'INTERMEDIATE') {
          techFundamentalsPool.push({
            question: 'In JavaScript/Node.js, how do the call stack, microtask queue, and macrotask queue interact in the event loop?',
            category: 'technical',
            difficulty: 'intermediate',
            topic: 'JS Event Loop & Async',
            projectFocus: 'general'
          });
        } else {
          techFundamentalsPool.push({
            question: 'In JavaScript/Node.js applications, how do you diagnose event-loop lag or memory leaks and scale CPU-heavy operations without blocking request handling?',
            category: 'technical',
            difficulty: 'advanced',
            topic: 'Node.js Performance & Scaling',
            projectFocus: 'general'
          });
        }
      }

      if (langs.includes('C++') || langs.includes('C')) {
        techFundamentalsPool.push({
          question: config.difficulty === 'BEGINNER'
            ? 'In C/C++, what is the difference between stack allocation and heap allocation, and why must dynamically allocated memory be freed?'
            : 'In C/C++, how do pointers, RAII/smart pointers, and memory layout affect safety and performance?',
          category: config.difficulty === 'BEGINNER' ? 'fundamentals' : 'technical',
          difficulty: diff,
          topic: 'C/C++ Memory & OOP',
          projectFocus: 'general'
        });
      }

      // Subject-specific questions ONLY when supported by skillMap.technicalSubjects
      if (subjects.includes('DBMS / SQL')) {
        practicalPool.push({
          question: config.difficulty === 'BEGINNER'
            ? 'In databases/SQL, what is a primary key vs a foreign key, and how does an INNER JOIN differ from a LEFT JOIN?'
            : config.difficulty === 'INTERMEDIATE'
            ? 'In SQL/DBMS, how do B-tree indexes speed up queries, and when can adding too many indexes hurt write performance?'
            : 'In relational databases, how do transaction isolation levels (e.g., Read Committed vs Serializable) and MVCC prevent anomalies under concurrent writes?',
          category: config.difficulty === 'BEGINNER' ? 'fundamentals' : 'technical',
          difficulty: diff,
          topic: 'DBMS / SQL',
          projectFocus: 'general'
        });
      }

      if (subjects.includes('AI / Machine Learning') || subjects.includes('Deep Learning / NLP')) {
        practicalPool.push({
          question: config.difficulty === 'BEGINNER'
            ? 'In machine learning, what is overfitting vs underfitting, and why do we split data into training, validation, and test sets?'
            : config.difficulty === 'INTERMEDIATE'
            ? 'In your AI/ML work, how do you handle class imbalance or feature scaling, and why might accuracy alone be misleading?'
            : 'In ML/deep learning systems, how do regularization, gradient behavior, and latency/quantization trade-offs guide production model deployment?',
          category: config.difficulty === 'BEGINNER' ? 'fundamentals' : 'technical',
          difficulty: diff,
          topic: 'AI / Machine Learning',
          projectFocus: 'general'
        });
      }

      if (subjects.includes('Operating Systems')) {
        practicalPool.push({
          question: config.difficulty === 'BEGINNER'
            ? 'In Operating Systems, what is the difference between a process and a thread?'
            : 'In Operating Systems, how do deadlock conditions arise and what strategies prevent or detect them in concurrent systems?',
          category: config.difficulty === 'BEGINNER' ? 'fundamentals' : 'technical',
          difficulty: diff,
          topic: 'Operating Systems',
          projectFocus: 'general'
        });
      }

      if (subjects.includes('Computer Networks')) {
        practicalPool.push({
          question: config.difficulty === 'BEGINNER'
            ? 'In Computer Networks, how do TCP and UDP differ, and what happens during an HTTP request?'
            : 'In networking/APIs, how do WebSockets or TLS handshakes differ from standard stateless HTTP requests in terms of latency and connection state?',
          category: config.difficulty === 'BEGINNER' ? 'fundamentals' : 'technical',
          difficulty: diff,
          topic: 'Computer Networks',
          projectFocus: 'general'
        });
      }

      if (subjects.includes('DSA') || subjects.includes('Programming Fundamentals & Problem Solving')) {
        const refLang = langs[0] || 'your primary language';
        practicalPool.push({
          question: config.difficulty === 'BEGINNER'
            ? `Using ${refLang}, how would you find duplicate elements in an array/list, and why is a hash set faster than nested loops?`
            : config.difficulty === 'INTERMEDIATE'
            ? `In ${refLang}, explain the time and space complexity trade-offs when choosing between a hash map, sorted array with binary search, or balanced tree for frequent lookups.`
            : `In ${refLang}, how would you design an LRU cache supporting O(1) get and put operations, and what edge cases must it handle?`,
          category: config.difficulty === 'BEGINNER' ? 'coding' : 'dsa',
          difficulty: diff,
          topic: 'DSA & Problem Solving',
          projectFocus: 'general'
        });
      }

      if (fws.some(f => /react/i.test(f))) {
        practicalPool.push({
          question: config.difficulty === 'BEGINNER'
            ? 'In React, how do props differ from state, and when does a component re-render?'
            : 'In React applications, how do useEffect cleanup functions, state colocation, and memoization prevent stale closures or unnecessary re-renders?',
          category: config.difficulty === 'BEGINNER' ? 'fundamentals' : 'practical',
          difficulty: diff,
          topic: 'React',
          projectFocus: 'general'
        });
      }
    }

    // --- Build Diverse Multi-Project / Repo Pool (balanced, not all from 1 repo) ---
    const combinedProjects = [];
    for (const repo of githubRepos.slice(0, 3)) {
      const langList = (repo.languages || []).slice(0, 2);
      const deps = (repo.dependencies || []).slice(0, 3);
      const hint = [...langList, ...deps].join(', ');
      combinedProjects.push({
        question: config.difficulty === 'BEGINNER'
          ? `In your GitHub repository "${repo.name}"${hint ? ` (${hint})` : ''}, what problem does it solve and what role does each main file or component play?`
          : config.difficulty === 'INTERMEDIATE'
          ? `In your GitHub repository "${repo.name}"${hint ? ` built with ${hint}` : ''}, explain the core architecture and one technical decision or bug you resolved.`
          : `In your GitHub repository "${repo.name}"${hint ? ` (${hint})` : ''}, what are its architectural bottlenecks or failure modes, and how would you harden it for scale?`,
        category: 'project',
        difficulty: diff,
        topic: `Repo: ${repo.name}`,
        projectFocus: repo.name
      });
    }
    for (const proj of projects.slice(0, 2)) {
      if (combinedProjects.some(cp => cp.projectFocus.toLowerCase() === String(proj.name).toLowerCase())) continue;
      const techText = Array.isArray(proj.technologies) && proj.technologies.length ? ` (${proj.technologies.join(', ')})` : '';
      combinedProjects.push({
        question: config.difficulty === 'BEGINNER'
          ? `Walk me through your project "${proj.name}"${techText} — what does it do and what part did you build yourself?`
          : `In your project "${proj.name}"${techText}, why did you choose that stack and how did you handle validation, errors, or edge cases?`,
        category: 'project',
        difficulty: diff,
        topic: `Project: ${proj.name}`,
        projectFocus: proj.name
      });
    }
    projectPool.push(...combinedProjects);

    if (jobDescription && jobDescription.trim()) {
      practicalPool.push({
        question: `Given the target job description ("${jobDescription.trim().slice(0, 90)}..."), which concrete skill or project in your background aligns best, and what technical gap would you address first?`,
        category: 'practical',
        difficulty: diff,
        topic: 'Job Alignment',
        projectFocus: 'job-description'
      });
    }

    // --- Interleave pools for balanced coverage (Fundamentals -> Practical/DSA -> Projects -> HR) ---
    const pools = type === 'COMPLETE'
      ? [techFundamentalsPool, hrPool, projectPool, practicalPool]
      : [techFundamentalsPool, practicalPool, projectPool];

    let progressed = true;
    while (progressed && questions.length < 12) {
      progressed = false;
      for (const pool of pools) {
        if (pool.length > 0) {
          const candidate = pool.shift();
          this._addUnique(questions, seenList, candidate);
          progressed = true;
        }
      }
    }

    return questions;
  }
}

module.exports = new MockAIProvider();
