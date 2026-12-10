/**
 * Gemini API Configuration Module
 * Provider adapter for Google Gemini AI
 */
const { getInterviewConfig } = require('../services/interviewConfig');
const { buildCandidateSkillMap } = require('../services/skillMap');

class GeminiProvider {
  constructor() {
    this.baseUrl = 'https://generativelanguage.googleapis.com/v1beta/models';
  }

  getApiKey() {
    return process.env.GEMINI_API_KEY || '';
  }

  getModel() {
    return process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
  }

  isConfigured() {
    const key = this.getApiKey().trim();
    return Boolean(key && key !== 'your-gemini-api-key');
  }

  extractJson(response) {
    const rawText = response?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Empty response from Gemini API');
    }
    const cleaned = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    return JSON.parse(cleaned);
  }

  async generateContent(prompt, options = {}) {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('Gemini API key not configured');
    }

    const generationConfig = {
      temperature: options.temperature ?? 0.6,
      maxOutputTokens: options.maxTokens ?? 4096,
      topP: options.topP ?? 0.95,
      topK: options.topK ?? 40,
    };

    if (options.json) {
      generationConfig.responseMimeType = 'application/json';
    }

    const url = `${this.baseUrl}/${this.getModel()}:generateContent`;
    const body = JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig
    });

    const maxAttempts = 2;
    let lastError = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body
      });

      if (response.ok) {
        return response.json();
      }

      let message = response.statusText;
      try {
        const error = await response.json();
        message = error.error?.message || message;
      } catch (e) {
        // ignore JSON parse failure on error body
      }
      lastError = new Error(`Gemini API error (${response.status}): ${message}`);

      if (response.status === 503 && attempt < maxAttempts) {
        await new Promise(r => setTimeout(r, 1500));
        continue;
      }
      throw lastError;
    }

    throw lastError;
  }

  async analyzeResume(resumeText) {
    const prompt = `
Analyze this resume and extract the following information into structured JSON format:

Resume text:
${resumeText}

Return JSON with this exact structure:
{
  "name": string or null,
  "email": string or null,
  "phone": string or null,
  "skills": [string],
  "experience": [
    {
      "company": string,
      "title": string,
      "duration": string,
      "description": string
    }
  ],
  "education": [
    {
      "institution": string,
      "degree": string,
      "field": string,
      "graduationYear": number
    }
  ],
  "projects": [
    {
      "name": string,
      "description": string,
      "technologies": [string],
      "duration": string
    }
  ],
  "certifications": [string],
  "achievements": [string]
}

Never invent information not in the resume. Use null for missing scalar fields and [] for missing arrays.
`;
    const response = await this.generateContent(prompt, { json: true });
    return this.extractJson(response);
  }

  // Generate personalized interview questions using Skill Map + Configuration Matrix
  async generateQuestions(candidateProfile, jobDescription, interviewType, difficulty, numQuestions = 6, options = {}) {
    const config = getInterviewConfig(interviewType, difficulty);
    const skillMap = options.skillMap || buildCandidateSkillMap(candidateProfile);

    const existingList = Array.isArray(options.existingQuestions) && options.existingQuestions.length > 0
      ? `\nDo NOT repeat or paraphrase any of these already-asked questions:\n${options.existingQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n`
      : '';

    const prompt = `
You are an expert technical and behavioral interviewer designing a personalized ${config.label} interview.

CONFIGURATION REQUIREMENTS:
- Interview Type: ${config.type}
- Difficulty Level: ${config.difficulty}
- Allowed Categories: ${config.allowedCategories.join(', ')}
- Configuration Instructions: ${config.instructions}
- Expected Candidate Depth: ${config.expectedDepth}
- Question Count: ${numQuestions}

STRUCTURED CANDIDATE SKILL MAP (ONLY EVIDENCE PERMITTED):
${JSON.stringify({
  hasPersonalizationData: skillMap.hasPersonalizationData,
  missingContextNote: skillMap.missingContextNote,
  programmingLanguages: skillMap.programmingLanguages,
  frameworksAndLibraries: skillMap.frameworksAndLibraries,
  technicalSubjects: skillMap.technicalSubjects,
  aiMlSkills: skillMap.aiMlSkills,
  toolsAndPlatforms: skillMap.toolsAndPlatforms,
  projects: skillMap.projects,
  githubRepos: skillMap.githubRepos,
  experience: skillMap.experience,
  education: skillMap.education
}, null, 2)}

Target Job Description (optional):
${jobDescription || 'Not provided'}
${existingList}

STRICT RULES:
1. ${config.disallowTechnical
    ? 'THIS IS AN HR-ONLY INTERVIEW. Do NOT include coding, algorithm, database, or technical implementation questions. Focus exclusively on HR, cultural fit, motivation, communication, teamwork, leadership, or behavioral scenarios grounded in the candidate background.'
    : 'STRICT SUBJECT RELEVANCE RULE: Only ask about programming languages, frameworks, CS subjects (e.g., Operating Systems, DBMS/SQL, Computer Networks, DSA, AI/ML) that appear in or are directly supported by the Candidate Skill Map above. NEVER invent absent subjects (e.g., if Operating Systems is not in technicalSubjects, do NOT ask OS questions).'}
2. ${config.disallowTechnical
    ? 'Personalize HR questions using actual education, roles, or project teamwork context when available.'
    : 'BALANCE TOPICS: Do NOT focus all questions on one project or only on projects. Cover BOTH fundamentals of declared languages/skills (e.g., Python/Java/JS fundamentals when listed) AND multiple projects/GitHub repositories AND practical problem-solving.'}
3. If hasPersonalizationData is false, ask honest, general ${config.difficulty.toLowerCase()} ${config.type.toLowerCase()} questions without inventing fake projects or skills.
4. Ensure every question is distinct, covers a different topic/subject, and strictly matches ${config.difficulty} complexity.
5. Do NOT include any self-introduction question (it is already handled separately).

Return a JSON array of ${numQuestions} objects:
[
  {
    "question": "single focused question text",
    "category": "${config.allowedCategories.join('|')}",
    "difficulty": "${config.difficulty.toLowerCase()}",
    "topic": "short topic label (e.g. Python OOP, SQL Indexing, RepoName, Teamwork)",
    "projectFocus": "specific project/repo name or 'general'"
  }
]
`;
    const response = await this.generateContent(prompt, { json: true });
    const parsed = this.extractJson(response);
    const questions = Array.isArray(parsed) ? parsed : (parsed.questions || []);
    return { questions, mock: false, provider: 'gemini' };
  }

  _rubricCategoryForQuestion(questionCategory, interviewType) {
    const cat = String(questionCategory || '').toLowerCase();
    if (interviewType === 'HR' || ['behavioral', 'motivational', 'leadership', 'situational', 'teamwork', 'ethical', 'strategic', 'introduction'].includes(cat)) {
      return 'hr';
    }
    if (cat === 'project' || cat === 'follow-up') {
      return 'project';
    }
    return 'technical';
  }

  normalizeEvaluation(evaluation, { questionCategory = 'technical', interviewType = 'TECHNICAL' } = {}) {
    if (!evaluation || typeof evaluation !== 'object') return evaluation;
    if (evaluation.skipped) {
      return {
        ...evaluation,
        skipped: true,
        scores: null,
        totalScore: null
      };
    }

    const rubricType = evaluation.rubricUsed || this._rubricCategoryForQuestion(questionCategory, interviewType);
    const rawScores = evaluation.scores || {};
    const clamp10 = (v) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return null;
      return Math.round(Math.min(10, Math.max(0, n)) * 10) / 10;
    };

    const correctness = clamp10(rawScores.correctness ?? rawScores.technical ?? rawScores.relevance);
    const conceptual = clamp10(rawScores.conceptual ?? rawScores.behavioralReasoning ?? rawScores.technical);
    const practical = clamp10(rawScores.problemSolving ?? rawScores.practical ?? rawScores.projectUnderstanding);
    const communication = clamp10(rawScores.communication ?? rawScores.clarity);

    const scores = {};
    if (correctness !== null) scores.correctness = correctness;
    if (conceptual !== null) scores.conceptual = conceptual;
    if (practical !== null) scores.problemSolving = practical;
    if (communication !== null) scores.communication = communication;
    if (rawScores.technical != null) scores.technical = clamp10(rawScores.technical);
    if (rawScores.relevance != null) scores.relevance = clamp10(rawScores.relevance);

    // Weighted overall calculation matching Section 9 rubric
    let totalScore;
    if (evaluation.isUnknown) {
      totalScore = 0;
    } else if (correctness !== null && conceptual !== null && practical !== null && communication !== null) {
      if (rubricType === 'hr') {
        totalScore = Math.round((correctness * 0.4 + conceptual * 0.35 + communication * 0.25) * 10) / 10;
      } else {
        totalScore = Math.round((correctness * 0.4 + conceptual * 0.25 + practical * 0.2 + communication * 0.15) * 10) / 10;
      }
    } else {
      const rawTotal = Number(evaluation.totalScore);
      const vals = Object.values(scores).filter(v => v !== null);
      if (Number.isFinite(rawTotal) && rawTotal >= 0 && rawTotal <= 10) {
        totalScore = Math.round(rawTotal * 10) / 10;
      } else {
        totalScore = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : 0;
      }
    }

    const correctPoints = Array.isArray(evaluation.correctPoints)
      ? evaluation.correctPoints
      : (Array.isArray(evaluation.correctConcepts) ? evaluation.correctConcepts : []);
    const missingConcepts = Array.isArray(evaluation.missingConcepts)
      ? evaluation.missingConcepts
      : (Array.isArray(evaluation.missingOrIncorrectConcepts) ? evaluation.missingOrIncorrectConcepts : []);
    const expectedConcepts = Array.isArray(evaluation.expectedConcepts)
      ? evaluation.expectedConcepts
      : [...correctPoints, ...missingConcepts].slice(0, 5);
    const idealAnswer = evaluation.idealAnswer || evaluation.sampleAnswer || '';
    const improvementSuggestion = evaluation.improvementSuggestion ||
      (Array.isArray(evaluation.improvements) ? evaluation.improvements[0] : '') || '';

    return {
      ...evaluation,
      rubricUsed: rubricType,
      scores,
      totalScore,
      correctPoints,
      correctConcepts: correctPoints,
      missingConcepts,
      expectedConcepts,
      idealAnswer,
      sampleAnswer: idealAnswer,
      improvementSuggestion,
      strengths: Array.isArray(evaluation.strengths) ? evaluation.strengths : correctPoints,
      improvements: Array.isArray(evaluation.improvements)
        ? evaluation.improvements
        : (improvementSuggestion ? [improvementSuggestion] : [])
    };
  }

  async evaluateAnswer(question, answer, candidateProfile, options = {}) {
    const interviewType = (options.interviewType || 'TECHNICAL').toUpperCase();
    const questionCategory = options.questionCategory || 'technical';
    const rubricType = this._rubricCategoryForQuestion(questionCategory, interviewType);

    const rubricText = rubricType === 'hr'
      ? 'HR RUBRIC: Relevance & STAR Behavioral Reasoning (40%), Self-Awareness/Teamwork/Decision-Making (35%), Communication Clarity (25%).'
      : rubricType === 'project'
      ? 'PROJECT RUBRIC: Project Understanding & Architecture (40%), Implementation & Tech Choices (25%), Limitations/Trade-offs/Problem-Solving (20%), Communication Clarity (15%).'
      : 'TECHNICAL RUBRIC: Technical Correctness (40%), Conceptual Understanding (25%), Practical Application & Problem-Solving (20%), Clarity & Communication (15%).';

    const historySnippet = Array.isArray(options.conversationHistory) && options.conversationHistory.length > 0
      ? `\nRecent Conversation Context:\n${options.conversationHistory.slice(-6).map(h => `${h.role}: ${h.content}`).join('\n')}\n`
      : '';

    const askedAlready = Array.isArray(options.askedQuestions) && options.askedQuestions.length > 0
      ? `\nAlready asked questions (do not repeat these in followUp):\n${options.askedQuestions.join(' | ')}\n`
      : '';

    const prompt = `
You are an expert interviewer evaluating a candidate's response.

${rubricText}

STRICT EVALUATION RULES:
- Correct answers expressed in different wording MUST receive high credit.
- Concise but accurate answers MUST NOT be penalized for brevity.
- Vague or off-topic lengthy answers MUST receive low scores (<= 4) and be flagged isIrrelevant: true if unrelated.
- Incorrect answers MUST receive low scores (0-3) with missing/incorrect concepts clearly explained.
- Partially correct answers receive proportional partial credit (4.5-7.4).
- Do NOT judge accent, dialect, or speech-to-text typos.
- Current difficulty: ${options.currentDifficulty || 'INTERMEDIATE'}.
- Follow-up rule: Only set shouldAskFollowUp: true if IsFollowUp is false (${Boolean(options.isFollowUp)}) AND the answer genuinely needs clarification or deeper probing; otherwise set shouldAskFollowUp: false and followUp: null.

Question (${questionCategory}): ${question}
Candidate Answer: ${answer}
Candidate Profile Context: ${JSON.stringify({
  skills: candidateProfile?.skills || [],
  projects: (candidateProfile?.projects || []).map(p => p.name),
  githubRepos: (candidateProfile?.github?.repos || []).map(r => r.name)
})}
${historySnippet}${askedAlready}

Return JSON with this exact structure:
{
  "scores": {
    "correctness": number (0-10),
    "conceptual": number (0-10),
    "problemSolving": number (0-10),
    "communication": number (0-10),
    "technical": number (0-10),
    "relevance": number (0-10)
  },
  "totalScore": number (0-10, 1 decimal),
  "isIrrelevant": boolean,
  "explanation": string,
  "correctPoints": [string],
  "missingConcepts": [string],
  "expectedConcepts": [string],
  "idealAnswer": string,
  "improvementSuggestion": string,
  "shouldAskFollowUp": boolean,
  "followUp": string | null,
  "recommendedDifficulty": "beginner|intermediate|advanced"
}
`;
    const response = await this.generateContent(prompt, { json: true });
    const evaluation = this.extractJson(response);
    return {
      ...this.normalizeEvaluation(evaluation, { questionCategory, interviewType }),
      mock: false,
      provider: 'gemini'
    };
  }

  async generateProfileInsights(combinedData) {
    const prompt = `
Analyze the candidate's combined resume and GitHub data below.
Only cite skills, projects, technologies, and repositories that actually appear in the input. Never fabricate experience or repositories.

Combined Data:
${JSON.stringify({
  personal: combinedData.personal,
  skills: combinedData.skills,
  languages: combinedData.languages,
  frameworksAndTools: combinedData.frameworksAndTools,
  experience: combinedData.experience,
  education: combinedData.education,
  projects: combinedData.projects,
  certifications: combinedData.certifications,
  achievements: combinedData.achievements,
  github: combinedData.github ? {
    username: combinedData.github.username,
    bio: combinedData.github.bio,
    repos: (combinedData.github.repos || []).map(r => ({
      name: r.name,
      description: r.description,
      languages: r.languages,
      topics: r.topics,
      dependencies: r.dependencies,
      readmeExcerpt: r.readme ? r.readme.slice(0, 600) : null
    }))
  } : null
}, null, 2)}

Return JSON:
{
  "strengths": [string],
  "skillGaps": [string],
  "interviewTopics": [string]
}
`;
    const response = await this.generateContent(prompt, { json: true });
    const parsed = this.extractJson(response);
    return {
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
      skillGaps: Array.isArray(parsed.skillGaps) ? parsed.skillGaps : [],
      interviewTopics: Array.isArray(parsed.interviewTopics) ? parsed.interviewTopics : []
    };
  }

  async generateFinalReport(interviewData, candidateProfile) {
    const config = getInterviewConfig(interviewData.type, interviewData.difficulty);
    const prompt = `
Generate a structured final interview assessment strictly based on the candidate's actual answers and question evaluations below.
Do not invent scores, fabricate experience, or assess untested categories.

Configuration: ${config.label}
Interview Type: ${config.type}
Difficulty: ${config.difficulty}
Computed Overall Score: ${interviewData.overallScore ?? 'Not assessed'}
Category Averages (null means untested — do NOT invent scores for null categories): ${JSON.stringify(interviewData.categoryScores)}
Questions Asked: ${interviewData.questionsAsked}
Questions Answered: ${interviewData.questionsAnswered}
Questions Evaluated: ${interviewData.questionsEvaluated}
Questions Skipped: ${interviewData.skippedCount}

Question Evaluations:
${JSON.stringify(interviewData.questionEvaluations, null, 2)}

Candidate Skills/Projects Context:
${JSON.stringify({
  skills: candidateProfile?.skills || [],
  projects: (candidateProfile?.projects || []).map(p => p.name),
  repos: (candidateProfile?.github?.repos || []).map(r => r.name)
})}

Return JSON:
{
  "summary": string,
  "technicalAssessment": string,
  "problemSolvingAssessment": string,
  "communicationAssessment": string,
  "projectUnderstandingAssessment": string,
  "strengths": [string],
  "weaknesses": [string],
  "revisionTopics": [string],
  "recommendedPractice": [string],
  "learningRoadmap": [
    {
      "phase": string,
      "focus": string,
      "actions": string
    }
  ],
  "learningResources": [
    {
      "topic": string,
      "resource": string,
      "reason": string
    }
  ],
  "recommendations": [string]
}
`;
    const response = await this.generateContent(prompt, { json: true });
    const parsed = this.extractJson(response);
    return { ...parsed, provider: 'gemini' };
  }

  async processConversationalTurn({
    transcript,
    currentQuestion,
    currentQuestionCategory,
    interviewType,
    nextPlannedQuestion,
    previousQuestion,
    previousAnswer,
    candidateProfile,
    conversationHistory,
    currentDifficulty,
    isFollowUp,
    askedQuestions,
    coveredTopics
  }) {
    const recentHistory = (conversationHistory || [])
      .slice(-8)
      .map(h => `${h.role}${h.type ? ` (${h.type})` : ''}: ${h.content}`)
      .join('\n');

    const prompt = `
You are a real, experienced interviewer conducting a ${interviewType || 'COMPLETE'} interview at ${currentDifficulty || 'INTERMEDIATE'} difficulty.

CONVERSATION RULES:
- Act like a perceptive, engaged human technical interviewer having a live two-way conversation.
- Ground "spokenReaction" in a specific detail or concept the candidate just said (1 crisp sentence, under 22 words), without quoting robotic labels.
- Check RECENT CONVERSATION and NEVER repeat the same opening phrase or acknowledgment used in your previous 2 turns.
- Do NOT include the next question or follow-up inside "spokenReaction" — put follow-ups only in evaluation.followUp so they are spoken cleanly once.
- NEVER use repetitive filler praise like "That's interesting", "Great answer!", "Awesome!", or robotic numbering.
- Ask ONE clear question at a time; make follow-ups explore WHY/HOW the mechanism they just described works.
- Do NOT judge accent, dialect, filler words ("um", "uh"), or minor STT typos.
- NEVER fabricate projects or skills not in the candidate profile.

STATE:
- Current Question (${currentQuestionCategory || 'general'}): ${currentQuestion}
- Is Already Follow-Up: ${Boolean(isFollowUp)}
- Previous Question: ${previousQuestion || 'None'}
- Previous Answer: ${previousAnswer || 'None'}
- Next Planned Question: ${nextPlannedQuestion || 'None'}
- Topics Already Covered: ${(coveredTopics || []).join(', ') || 'None'}
- Already Asked Questions (never repeat): ${(askedQuestions || []).join(' | ')}

CANDIDATE PROFILE:
${JSON.stringify({
  name: candidateProfile?.combinedData?.personal?.name || null,
  skills: candidateProfile?.skills || [],
  projects: (candidateProfile?.projects || []).map(p => p.name),
  githubRepos: (candidateProfile?.github?.repos || []).map(r => ({
    name: r.name,
    languages: r.languages,
    dependencies: r.dependencies
  }))
}, null, 2)}

RECENT CONVERSATION:
${recentHistory || 'Just started'}

CANDIDATE UTTERANCE:
"${transcript}"

INTENT CLASSIFICATION:
- "end_interview": candidate asks to end/stop/finish the interview (e.g., "end interview", "let's stop", "finish interview", "that's enough").
- "unknown": candidate states they don't know, aren't sure, haven't studied this, or haven't worked on this project/tech.
- "repeat": candidate asks to repeat the current question.
- "clarification": candidate asks to explain or clarify what the current question means.
- "incomplete": candidate is mid-sentence or asking for a moment to think.
- "correction": candidate explicitly asks to expand or correct their PREVIOUS answer.
- "skip": candidate asks to skip/pass.
- "answer": candidate gave a substantive response.

REQUIRED OUTPUT PER INTENT:
- "end_interview": evaluation = null, spokenReaction = "Understood. Let's wrap up the interview now and generate your report."
- "unknown": acknowledge briefly & warmly without repeating the same question! evaluation = honest assessment with totalScore: 0, isUnknown: true, shouldAskFollowUp: false, followUp: null, missingConcepts listing the core topic.
- "repeat": evaluation = null, spokenReaction = natural restatement of currentQuestion.
- "clarification": evaluation = null, spokenReaction = clear rephrasing of currentQuestion without giving away the answer.
- "incomplete": evaluation = null, spokenReaction = "".
- "skip": evaluation = null, spokenReaction = brief reassuring transition.
- "answer" or "correction": evaluate using weighted rubric (40% correctness/relevance, 25% conceptual, 20% practical, 15% clarity; HR focuses on behavioral/STAR/communication). Set shouldAskFollowUp: true ONLY if Is Already Follow-Up is false AND the response genuinely needs deeper probing on this topic. Never repeat asked questions.

Return JSON:
{
  "intent": "answer|unknown|end_interview|clarification|repeat|incomplete|correction|skip",
  "spokenReaction": string,
  "evaluation": null | {
    "scores": {
      "correctness": number,
      "conceptual": number,
      "problemSolving": number,
      "communication": number,
      "technical": number,
      "relevance": number
    },
    "totalScore": number,
    "isUnknown": boolean,
    "isIrrelevant": boolean,
    "explanation": string,
    "correctPoints": [string],
    "missingConcepts": [string],
    "expectedConcepts": [string],
    "idealAnswer": string,
    "improvementSuggestion": string,
    "shouldAskFollowUp": boolean,
    "followUp": string | null,
    "recommendedDifficulty": "beginner|intermediate|advanced"
  }
}
`;
    const response = await this.generateContent(prompt, { json: true });
    const parsed = this.extractJson(response);
    if (parsed.evaluation) {
      parsed.evaluation = this.normalizeEvaluation(parsed.evaluation, {
        questionCategory: currentQuestionCategory || 'technical',
        interviewType: interviewType || 'TECHNICAL'
      });
    }
    return { ...parsed, provider: 'gemini' };
  }
}

module.exports = new GeminiProvider();
