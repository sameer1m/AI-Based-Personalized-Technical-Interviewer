/**
 * Defines and validates the 9 Interview Configurations:
 * 3 Interview Types (HR, TECHNICAL, COMPLETE) x 3 Difficulty Levels (BEGINNER, INTERMEDIATE, ADVANCED)
 */

const VALID_TYPES = ['HR', 'TECHNICAL', 'COMPLETE'];
const VALID_DIFFICULTIES = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

const DIFFICULTY_ALIASES = {
  EASY: 'BEGINNER',
  BEGINNER: 'BEGINNER',
  MEDIUM: 'INTERMEDIATE',
  INTERMEDIATE: 'INTERMEDIATE',
  HARD: 'ADVANCED',
  ADVANCED: 'ADVANCED'
};

function validateInterviewConfig(type, difficulty) {
  const normalizedType = String(type || 'COMPLETE').trim().toUpperCase();
  const rawDiff = String(difficulty || 'INTERMEDIATE').trim().toUpperCase();
  const normalizedDiff = DIFFICULTY_ALIASES[rawDiff];

  if (!VALID_TYPES.includes(normalizedType)) {
    return {
      valid: false,
      error: `Invalid interview type "${type}". Must be one of: ${VALID_TYPES.join(', ')}.`
    };
  }
  if (!normalizedDiff || !VALID_DIFFICULTIES.includes(normalizedDiff)) {
    return {
      valid: false,
      error: `Invalid difficulty "${difficulty}". Must be one of: ${VALID_DIFFICULTIES.join(', ')}.`
    };
  }

  return {
    valid: true,
    type: normalizedType,
    difficulty: normalizedDiff,
    config: getInterviewConfig(normalizedType, normalizedDiff)
  };
}

const CONFIG_MATRIX = {
  HR: {
    BEGINNER: {
      key: 'HR_BEGINNER',
      label: 'HR Interview — Beginner',
      durationGuidance: '15–20 minutes',
      allowedCategories: ['behavioral', 'motivational', 'introduction'],
      disallowTechnical: true,
      maxFollowUpsPerQuestion: 1,
      instructions:
        'Ask introductory HR questions: background, resume walkthrough, career goals, motivation, why this role, strengths and weaknesses, and basic professional conduct. Keep tone encouraging and straightforward. Do NOT ask coding or technical questions.',
      expectedDepth: 'Clear personal motivation, basic self-awareness, and coherent communication.',
      applicableReportCategories: ['communication', 'motivation', 'selfAwareness', 'professionalBehaviour']
    },
    INTERMEDIATE: {
      key: 'HR_INTERMEDIATE',
      label: 'HR Interview — Intermediate',
      durationGuidance: '30–45 minutes',
      allowedCategories: ['behavioral', 'situational', 'teamwork'],
      disallowTechnical: true,
      maxFollowUpsPerQuestion: 1,
      instructions:
        'Ask STAR-format behavioral questions focused on teamwork, collaboration, resolving disagreements, meeting tight deadlines, handling failure, and workplace ownership. Ground questions in the candidate resume education, internships, or projects without testing technical implementation.',
      expectedDepth: 'Structured Situation-Task-Action-Result examples showing accountability and teamwork.',
      applicableReportCategories: ['communication', 'behavioralReasoning', 'teamwork', 'problemOwnership']
    },
    ADVANCED: {
      key: 'HR_ADVANCED',
      label: 'HR Interview — Advanced',
      durationGuidance: '45–60 minutes',
      allowedCategories: ['leadership', 'behavioral', 'ethical', 'strategic'],
      disallowTechnical: true,
      maxFollowUpsPerQuestion: 1,
      instructions:
        'Ask senior behavioral and situational questions: leadership and ownership, ethical dilemmas, managing difficult team dynamics, stakeholder disagreements, shifting priorities, and strategic trade-offs. Do NOT ask technical coding questions.',
      expectedDepth: 'Nuanced stakeholder empathy, conflict resolution, ethical judgment, and leadership ownership.',
      applicableReportCategories: ['communication', 'leadership', 'behavioralReasoning', 'strategicDecisionMaking']
    }
  },
  TECHNICAL: {
    BEGINNER: {
      key: 'TECHNICAL_BEGINNER',
      label: 'Technical Interview — Beginner',
      durationGuidance: '30–45 minutes',
      allowedCategories: ['fundamentals', 'conceptual', 'coding', 'project'],
      disallowTechnical: false,
      maxFollowUpsPerQuestion: 1,
      instructions:
        'Focus on core fundamentals of the candidate declared programming languages and technologies (syntax, data types, loops/functions, basic OOP, basic data structures, fundamental SQL/framework concepts if present in profile), plus basic understanding of their listed projects. Keep coding/logic questions entry-level.',
      expectedDepth: 'Accurate foundational definitions, clean basic logic, and clear explanation of what their projects do.',
      applicableReportCategories: ['technical', 'conceptual', 'problemSolving', 'projectUnderstanding']
    },
    INTERMEDIATE: {
      key: 'TECHNICAL_INTERMEDIATE',
      label: 'Technical Interview — Intermediate',
      durationGuidance: '45–60 minutes',
      allowedCategories: ['technical', 'practical', 'dsa', 'project', 'debugging'],
      disallowTechnical: false,
      maxFollowUpsPerQuestion: 1,
      instructions:
        'Balance practical application of listed technologies, relevant DSA/complexity reasoning (only where supported), debugging and optimization, and project architecture/technical decisions across multiple projects/repos. Avoid speculative esoteric theory absent from profile.',
      expectedDepth: 'Sound practical reasoning, trade-offs, time/space awareness where relevant, and concrete debugging/design choices.',
      applicableReportCategories: ['technical', 'conceptual', 'problemSolving', 'projectUnderstanding']
    },
    ADVANCED: {
      key: 'TECHNICAL_ADVANCED',
      label: 'Technical Interview — Advanced',
      durationGuidance: '60–90 minutes',
      allowedCategories: ['technical', 'architecture', 'optimization', 'project', 'problemSolving'],
      disallowTechnical: false,
      maxFollowUpsPerQuestion: 1,
      instructions:
        'Probe deep internals of the candidate demonstrated technologies, complex problem-solving, performance optimization, concurrency/scalability (only where supported by their stack/projects), and rigorous architectural trade-offs across their repositories. NEVER ask unrelated specialized domains like Linux kernel, PCB, or DSP unless evidenced.',
      expectedDepth: 'Deep mastery of internals, failure modes, scalability/performance trade-offs, and production-grade engineering decisions.',
      applicableReportCategories: ['technical', 'conceptual', 'problemSolving', 'projectUnderstanding']
    }
  },
  COMPLETE: {
    BEGINNER: {
      key: 'COMPLETE_BEGINNER',
      label: 'Complete Interview — Beginner',
      durationGuidance: '45–60 minutes',
      allowedCategories: ['motivational', 'behavioral', 'fundamentals', 'coding', 'project'],
      disallowTechnical: false,
      maxFollowUpsPerQuestion: 1,
      instructions:
        'Combine introductory HR questions (motivation, career goals, basic teamwork) with entry-level technical fundamentals of technologies in the candidate profile, simple relevant coding logic, and basic project walkthroughs.',
      expectedDepth: 'Clear motivation, foundational technical accuracy, and honest explanation of starter projects.',
      applicableReportCategories: ['technical', 'conceptual', 'problemSolving', 'communication', 'projectUnderstanding']
    },
    INTERMEDIATE: {
      key: 'COMPLETE_INTERMEDIATE',
      label: 'Complete Interview — Intermediate',
      durationGuidance: '60–90 minutes',
      allowedCategories: ['behavioral', 'technical', 'practical', 'project', 'dsa'],
      disallowTechnical: false,
      maxFollowUpsPerQuestion: 1,
      instructions:
        'Combine STAR behavioral questions (teamwork, communication, ownership) with practical technical fundamentals, medium-level problem solving, and architecture/implementation deep dives across resume projects and GitHub repositories.',
      expectedDepth: 'Balanced communication/teamwork examples alongside solid engineering implementation and trade-off reasoning.',
      applicableReportCategories: ['technical', 'conceptual', 'problemSolving', 'communication', 'projectUnderstanding']
    },
    ADVANCED: {
      key: 'COMPLETE_ADVANCED',
      label: 'Complete Interview — Advanced',
      durationGuidance: '2–4 hours simulation',
      allowedCategories: ['leadership', 'behavioral', 'technical', 'architecture', 'project'],
      disallowTechnical: false,
      maxFollowUpsPerQuestion: 1,
      instructions:
        'Combine senior HR/leadership scenarios (ownership, ethical dilemmas, stakeholder alignment) with advanced technical problem-solving, deep architectural trade-offs, and optimization grounded in the candidate demonstrated stack and repositories.',
      expectedDepth: 'Executive-ready communication, leadership judgment, and deep technical trade-off/architecture mastery.',
      applicableReportCategories: ['technical', 'conceptual', 'problemSolving', 'communication', 'projectUnderstanding', 'leadership']
    }
  }
};

function getInterviewConfig(type, difficulty) {
  const t = VALID_TYPES.includes(String(type).toUpperCase()) ? String(type).toUpperCase() : 'COMPLETE';
  const d = DIFFICULTY_ALIASES[String(difficulty).toUpperCase()] || 'INTERMEDIATE';
  return {
    type: t,
    difficulty: d,
    ...CONFIG_MATRIX[t][d]
  };
}

module.exports = {
  VALID_TYPES,
  VALID_DIFFICULTIES,
  validateInterviewConfig,
  getInterviewConfig
};
