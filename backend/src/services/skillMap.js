/**
 * Builds an evidence-grounded Candidate Skill Map from Resume + GitHub data
 * and provides topic-tracking & semantic duplicate detection helpers.
 */

const LANGUAGE_PATTERNS = [
  { name: 'Python', regex: /\bpython\b/i },
  { name: 'JavaScript', regex: /\b(javascript|js|ecmascript)\b/i },
  { name: 'TypeScript', regex: /\b(typescript|ts)\b/i },
  { name: 'Java', regex: /\bjava\b(?!script)/i },
  { name: 'C++', regex: /\bc\+\+\b|\bcpp\b/i },
  { name: 'C#', regex: /\bc#\b|\bcsharp\b/i },
  { name: 'C', regex: /(?:^|[\s,;/|])c(?:$|[\s,;/|])/i },
  { name: 'Go', regex: /\b(golang|\bgo\b)/i },
  { name: 'Rust', regex: /\brust\b/i },
  { name: 'SQL', regex: /\b(sql|postgres|postgresql|mysql|sqlite|oracle|pl\/sql|t-sql)\b/i },
  { name: 'HTML/CSS', regex: /\b(html|css|tailwind|scss|sass)\b/i }
];

const FRAMEWORK_PATTERNS = [
  'React', 'Next.js', 'Vue.js', 'Angular', 'Node.js', 'Express', 'Django', 'Flask', 'FastAPI',
  'Spring', 'Spring Boot', 'Prisma', 'TensorFlow', 'PyTorch', 'Scikit-learn', 'Pandas', 'NumPy',
  'Keras', 'LangChain', 'Redux', 'GraphQL', 'Socket.io', 'ws', 'Bootstrap', 'Tailwind CSS'
];

const SUBJECT_RULES = [
  { subject: 'DSA', regex: /\b(dsa|data structures|algorithms|leetcode|competitive programming|arrays|linked list|trees|graphs|dynamic programming)\b/i },
  { subject: 'DBMS / SQL', regex: /\b(dbms|database|sql|postgres|postgresql|mysql|sqlite|mongodb|redis|prisma|nosql|relational)\b/i },
  { subject: 'Operating Systems', regex: /\b(operating systems?|os\b|linux kernel|process scheduling|threads|deadlock|virtual memory|concurrency|posix)\b/i },
  { subject: 'Computer Networks', regex: /\b(computer networks?|tcp\/ip|http|dns|networking|sockets?|websocket|routing|osi model|tls)\b/i },
  { subject: 'AI / Machine Learning', regex: /\b(ai\b|artificial intelligence|machine learning|ml\b|scikit-learn|tensorflow|pytorch|keras|pandas|numpy|regression|classification|clustering|random forest|xgboost)\b/i },
  { subject: 'Deep Learning / NLP', regex: /\b(deep learning|neural networks?|cnn|rnn|transformer|nlp|natural language|pytorch|tensorflow|keras|llm)\b/i },
  { subject: 'Web & API Development', regex: /\b(rest|api|express|node\.js|react|django|flask|fastapi|spring|frontend|backend|jwt|oauth|html|css)\b/i },
  { subject: 'Cloud & DevOps', regex: /\b(aws|gcp|azure|docker|kubernetes|ci\/cd|github actions|terraform|nginx|cloud)\b/i },
  { subject: 'Software Testing', regex: /\b(jest|vitest|pytest|junit|mocha|cypress|playwright|unit test|testing)\b/i }
];

const TOOL_PATTERNS = [
  'Git', 'GitHub', 'Docker', 'Kubernetes', 'AWS', 'GCP', 'Azure', 'Linux', 'Postman',
  'Jest', 'Vitest', 'Pytest', 'JUnit', 'Redis', 'MongoDB', 'PostgreSQL', 'MySQL', 'SQLite', 'CI/CD'
];

function unique(arr) {
  const out = [];
  const seen = new Set();
  for (const item of arr || []) {
    const clean = String(item || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

function buildCandidateSkillMap(profileData = {}) {
  const cd = profileData.combinedData && typeof profileData.combinedData === 'object'
    ? profileData.combinedData
    : profileData;

  const skills = Array.isArray(cd.skills) ? cd.skills : (profileData.skills || []);
  const explicitLanguages = Array.isArray(cd.languages) ? cd.languages : [];
  const explicitFrameworks = Array.isArray(cd.frameworksAndTools) ? cd.frameworksAndTools : [];
  const experience = Array.isArray(cd.experience) ? cd.experience : (profileData.experience || []);
  const education = Array.isArray(cd.education) ? cd.education : (profileData.education || []);
  const projects = Array.isArray(cd.projects) ? cd.projects : (profileData.projects || []);
  const githubRepos = Array.isArray(cd.github?.repos) ? cd.github.repos : (profileData.github?.repos || []);
  const extractedText = cd.extractedText || profileData.extractedText || '';

  const corpusParts = [
    ...skills,
    ...explicitLanguages,
    ...explicitFrameworks,
    ...experience.map(e => `${e.title || ''} ${e.company || ''} ${e.description || ''}`),
    ...education.map(e => `${e.degree || ''} ${e.field || ''} ${e.institution || ''}`),
    ...projects.map(p => `${p.name || ''} ${p.description || ''} ${(p.technologies || []).join(' ')}`),
    ...githubRepos.map(r => [
      r.name,
      r.description,
      r.language,
      ...(r.languages || []),
      ...(r.topics || []),
      ...(r.dependencies || []),
      r.readme ? r.readme.slice(0, 1200) : ''
    ].join(' ')),
    extractedText ? extractedText.slice(0, 2500) : ''
  ];
  const fullEvidenceText = corpusParts.filter(Boolean).join(' \n ');

  const programmingLanguages = unique([
    ...explicitLanguages,
    ...githubRepos.flatMap(r => [r.language, ...(r.languages || [])]),
    ...LANGUAGE_PATTERNS.filter(p => p.regex.test(fullEvidenceText)).map(p => p.name)
  ]);

  const frameworksAndLibraries = unique([
    ...explicitFrameworks.filter(f => FRAMEWORK_PATTERNS.some(fp => fp.toLowerCase() === f.toLowerCase())),
    ...githubRepos.flatMap(r => r.dependencies || []),
    ...FRAMEWORK_PATTERNS.filter(fp => new RegExp(`\\b${fp.replace(/[.+]/g, '\\$&')}\\b`, 'i').test(fullEvidenceText))
  ]);

  const technicalSubjects = unique(
    SUBJECT_RULES
      .filter(rule => rule.regex.test(fullEvidenceText))
      .map(rule => rule.subject)
  );

  // If candidate demonstrates any programming language, basic DSA/problem-solving can be inferred at Beginner/Intermediate unless strictly absent of code
  if (programmingLanguages.length > 0 && !technicalSubjects.includes('DSA') &&
      /\b(python|java|c\+\+|c#|javascript|typescript|go|rust)\b/i.test(programmingLanguages.join(' '))) {
    technicalSubjects.push('Programming Fundamentals & Problem Solving');
  }

  const aiMlSkills = unique(
    [...skills, ...frameworksAndLibraries, ...githubRepos.flatMap(r => r.dependencies || [])]
      .filter(s => /\b(ai|ml|machine learning|deep learning|neural|nlp|tensorflow|pytorch|keras|scikit|pandas|numpy|opencv|llm|langchain)\b/i.test(s))
  );

  const toolsAndPlatforms = unique(
    TOOL_PATTERNS.filter(tp => new RegExp(`\\b${tp.replace(/[+/]/g, '\\$&')}\\b`, 'i').test(fullEvidenceText))
  );

  const projectTechnologies = unique([
    ...projects.flatMap(p => p.technologies || []),
    ...githubRepos.flatMap(r => [...(r.languages || []), ...(r.dependencies || []), ...(r.topics || [])])
  ]);

  const hasPersonalizationData = Boolean(
    programmingLanguages.length > 0 ||
    skills.length > 0 ||
    projects.length > 0 ||
    githubRepos.length > 0 ||
    experience.length > 0 ||
    education.length > 0
  );

  return {
    candidateName: cd.personal?.name || null,
    programmingLanguages,
    frameworksAndLibraries,
    technicalSubjects,
    aiMlSkills,
    toolsAndPlatforms,
    projectTechnologies,
    projects: projects.map(p => ({
      name: p.name,
      description: p.description || null,
      technologies: p.technologies || []
    })),
    githubRepos: githubRepos.map(r => ({
      name: r.name,
      description: r.description || null,
      languages: r.languages?.length ? r.languages : (r.language ? [r.language] : []),
      dependencies: r.dependencies || [],
      topics: r.topics || [],
      readmeExcerpt: r.readme ? r.readme.slice(0, 500) : null
    })),
    experience,
    education,
    hasPersonalizationData,
    missingContextNote: hasPersonalizationData
      ? null
      : 'No resume or GitHub profile data was provided; using general foundational assessment without inventing projects or skills.'
  };
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had',
  'do', 'does', 'did', 'can', 'could', 'would', 'should', 'will', 'you', 'your', 'yours',
  'me', 'my', 'we', 'how', 'what', 'why', 'when', 'where', 'which', 'that', 'this',
  'tell', 'walk', 'explain', 'describe', 'about', 'into', 'through', 'one', 'some'
]);

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2 && !STOP_WORDS.has(w));
}

function isSemanticallyDuplicate(candidateText, existingQuestions = []) {
  const clean = String(candidateText || '').trim().toLowerCase();
  if (!clean) return true;

  const candTokens = new Set(tokenize(clean));
  if (candTokens.size === 0) return false;

  for (const prev of existingQuestions) {
    const prevClean = String(typeof prev === 'string' ? prev : prev?.question || '').trim().toLowerCase();
    if (!prevClean) continue;
    if (clean === prevClean) return true;

    const prevTokens = new Set(tokenize(prevClean));
    if (prevTokens.size === 0) continue;

    let intersection = 0;
    for (const t of candTokens) {
      if (prevTokens.has(t)) intersection += 1;
    }
    const union = new Set([...candTokens, ...prevTokens]).size;
    const jaccard = union > 0 ? intersection / union : 0;
    const overlapRatio = intersection / Math.min(candTokens.size, prevTokens.size);

    if (jaccard >= 0.62 || overlapRatio >= 0.78) {
      return true;
    }
  }
  return false;
}

module.exports = {
  buildCandidateSkillMap,
  isSemanticallyDuplicate,
  tokenize
};
