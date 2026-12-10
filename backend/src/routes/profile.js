const express = require('express');
const authenticate = require('../middleware/auth');
const prisma = require('../config/prisma');
const gemini = require('../config/gemini');
const { sanitizeForPostgres } = require('../utils/sanitize');

const router = express.Router();

function safeJsonParse(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch (e) {
    return fallback;
  }
}

function parseCertificationsField(raw) {
  const parsed = safeJsonParse(raw, []);
  if (Array.isArray(parsed)) {
    return { certifications: parsed, achievements: [] };
  }
  return {
    certifications: Array.isArray(parsed?.certifications) ? parsed.certifications : [],
    achievements: Array.isArray(parsed?.achievements) ? parsed.achievements : []
  };
}

function uniqueStrings(items) {
  const result = [];
  const seen = new Set();
  for (const item of items) {
    if (!item || typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

const KNOWN_LANGUAGES = new Set([
  'javascript', 'typescript', 'python', 'java', 'c', 'c++', 'c#', 'go', 'rust',
  'ruby', 'php', 'swift', 'kotlin', 'scala', 'sql', 'html', 'css', 'html/css', 'shell', 'bash'
]);

function buildDeterministicInsights(combinedData) {
  const skills = combinedData.skills || [];
  const languages = combinedData.languages || [];
  const frameworks = combinedData.frameworksAndTools || [];
  const experience = combinedData.experience || [];
  const projects = combinedData.projects || [];
  const githubRepos = combinedData.github?.repos || [];

  const strengths = [];
  if (languages.length > 0) {
    strengths.push(`Programming languages evidenced in profile: ${languages.slice(0, 6).join(', ')}`);
  }
  if (frameworks.length > 0) {
    strengths.push(`Frameworks & tools used across resume/repos: ${frameworks.slice(0, 6).join(', ')}`);
  }
  if (projects.length > 0) {
    const projNames = projects.map(p => p.name).filter(Boolean).slice(0, 3);
    if (projNames.length > 0) {
      strengths.push(`Documented projects: ${projNames.join(', ')}`);
    }
  }
  if (githubRepos.length > 0) {
    strengths.push(`Public GitHub portfolio with ${githubRepos.length} analyzed ${githubRepos.length === 1 ? 'repository' : 'repositories'}`);
  }
  if (experience.length > 0) {
    strengths.push(`Practical work/internship experience (${experience.length} ${experience.length === 1 ? 'role' : 'roles'})`);
  }

  // Derive skill gaps strictly from verifiable omissions in the candidate's actual data
  const skillGaps = [];
  const allTechLower = new Set(uniqueStrings([...skills, ...languages, ...frameworks]).map(s => s.toLowerCase()));
  const hasTesting = [...allTechLower].some(t => /jest|pytest|junit|vitest|mocha|cypress|playwright|test/.test(t));
  if ((skills.length > 0 || githubRepos.length > 0) && !hasTesting) {
    skillGaps.push('Automated testing frameworks (not explicitly listed in resume or repository dependencies)');
  }
  const hasDevOps = [...allTechLower].some(t => /docker|kubernetes|ci\/cd|github actions|terraform|aws|gcp|azure/.test(t));
  if ((skills.length > 0 || githubRepos.length > 0) && !hasDevOps) {
    skillGaps.push('Containerization / CI-CD / cloud deployment details not evident in current profile');
  }
  const reposWithoutReadme = githubRepos.filter(r => !r.readme);
  if (githubRepos.length > 0 && reposWithoutReadme.length > 0) {
    skillGaps.push(`Missing README documentation on ${reposWithoutReadme.length} analyzed GitHub ${reposWithoutReadme.length === 1 ? 'repository' : 'repositories'}`);
  }
  if (githubRepos.length === 0 && projects.length > 0) {
    skillGaps.push('No public GitHub repositories linked yet to corroborate code implementations');
  }

  // Build personalized interview topics from real skills, projects, and GitHub repos
  const interviewTopics = [];
  for (const repo of githubRepos.slice(0, 4)) {
    const langLabel = repo.languages?.length ? repo.languages.slice(0, 2).join('/') : (repo.language || 'code');
    interviewTopics.push(`GitHub project "${repo.name}" (${langLabel}) architecture & implementation`);
  }
  for (const proj of projects.slice(0, 3)) {
    if (proj.name) {
      interviewTopics.push(`Resume project "${proj.name}" design decisions & challenges`);
    }
  }
  if (skills.some(s => /react|vue|angular|frontend/i.test(s))) {
    interviewTopics.push('Frontend component architecture & state management');
  }
  if (skills.some(s => /node|express|django|flask|spring|backend|api/i.test(s))) {
    interviewTopics.push('Backend API design, async handling & error management');
  }
  if (skills.some(s => /sql|postgres|mysql|mongo|redis|database/i.test(s))) {
    interviewTopics.push('Database schema design & query optimization');
  }

  return {
    strengths: uniqueStrings(strengths),
    skillGaps: uniqueStrings(skillGaps),
    interviewTopics: uniqueStrings(interviewTopics)
  };
}

// Get candidate profile
router.get('/', authenticate, async (req, res, next) => {
  try {
    const [resume, githubProfile, candidateProfile] = await Promise.all([
      prisma.resume.findUnique({ where: { userId: req.userId } }),
      prisma.gitHubProfile.findUnique({ where: { userId: req.userId } }),
      prisma.candidateProfile.findUnique({ where: { userId: req.userId } })
    ]);

    const certData = resume ? parseCertificationsField(resume.certifications) : { certifications: [], achievements: [] };

    res.json({
      resume: resume ? {
        name: resume.name,
        email: resume.email,
        phone: resume.phone,
        skills: safeJsonParse(resume.skills, []),
        experience: safeJsonParse(resume.experience, []),
        education: safeJsonParse(resume.education, []),
        projects: safeJsonParse(resume.projects, []),
        certifications: certData.certifications,
        achievements: certData.achievements,
        extractedText: resume.extractedText
      } : null,
      github: githubProfile ? {
        githubUsername: githubProfile.githubUsername,
        avatarUrl: githubProfile.avatarUrl,
        bio: githubProfile.bio,
        repos: safeJsonParse(githubProfile.repos, [])
      } : null,
      profile: candidateProfile ? {
        combinedData: safeJsonParse(candidateProfile.combinedData, {}),
        strengths: safeJsonParse(candidateProfile.strengths, []),
        skillGaps: safeJsonParse(candidateProfile.skillGaps, []),
        interviewTopics: safeJsonParse(candidateProfile.interviewTopics, [])
      } : null
    });
  } catch (error) {
    next(error);
  }
});

// Create or update candidate profile (user review/edits)
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { combinedData, strengths, skillGaps, interviewTopics } = req.body;
    const cleanCombined = sanitizeForPostgres(combinedData || {});
    const cleanStrengths = sanitizeForPostgres(Array.isArray(strengths) ? strengths : []);
    const cleanGaps = sanitizeForPostgres(Array.isArray(skillGaps) ? skillGaps : []);
    const cleanTopics = sanitizeForPostgres(Array.isArray(interviewTopics) ? interviewTopics : []);

    const profile = await prisma.candidateProfile.upsert({
      where: { userId: req.userId },
      update: {
        combinedData: JSON.stringify(cleanCombined),
        strengths: JSON.stringify(cleanStrengths),
        skillGaps: JSON.stringify(cleanGaps),
        interviewTopics: JSON.stringify(cleanTopics)
      },
      create: {
        userId: req.userId,
        combinedData: JSON.stringify(cleanCombined),
        strengths: JSON.stringify(cleanStrengths),
        skillGaps: JSON.stringify(cleanGaps),
        interviewTopics: JSON.stringify(cleanTopics)
      }
    });

    res.json({
      message: 'Profile saved successfully',
      profile: {
        combinedData: safeJsonParse(profile.combinedData, {}),
        strengths: safeJsonParse(profile.strengths, []),
        skillGaps: safeJsonParse(profile.skillGaps, []),
        interviewTopics: safeJsonParse(profile.interviewTopics, [])
      }
    });
  } catch (error) {
    next(error);
  }
});

// Generate combined profile from resume and GitHub
router.post('/generate', authenticate, async (req, res, next) => {
  try {
    const [resume, githubProfile] = await Promise.all([
      prisma.resume.findUnique({ where: { userId: req.userId } }),
      prisma.gitHubProfile.findUnique({ where: { userId: req.userId } })
    ]);

    if (!resume && !githubProfile) {
      return res.status(400).json({ error: 'No resume or GitHub data available. Upload a resume or connect GitHub first.' });
    }

    const resumeSkills = resume ? safeJsonParse(resume.skills, []) : [];
    const resumeExperience = resume ? safeJsonParse(resume.experience, []) : [];
    const resumeEducation = resume ? safeJsonParse(resume.education, []) : [];
    const resumeProjects = resume ? safeJsonParse(resume.projects, []) : [];
    const certData = resume ? parseCertificationsField(resume.certifications) : { certifications: [], achievements: [] };

    const githubRepos = githubProfile ? safeJsonParse(githubProfile.repos, []) : [];
    const repoLanguages = githubRepos.flatMap(r => [
      ...(Array.isArray(r.languages) ? r.languages : []),
      r.language
    ]);
    const repoDependencies = githubRepos.flatMap(r => Array.isArray(r.dependencies) ? r.dependencies : []);
    const repoTopics = githubRepos.flatMap(r => Array.isArray(r.topics) ? r.topics : []);
    const projectTechnologies = resumeProjects.flatMap(p => Array.isArray(p.technologies) ? p.technologies : []);

    const languages = uniqueStrings([
      ...repoLanguages,
      ...resumeSkills.filter(s => KNOWN_LANGUAGES.has(s.toLowerCase()))
    ]);

    const frameworksAndTools = uniqueStrings([
      ...resumeSkills.filter(s => !KNOWN_LANGUAGES.has(s.toLowerCase())),
      ...projectTechnologies,
      ...repoDependencies,
      ...repoTopics
    ]);

    const allSkills = uniqueStrings([
      ...resumeSkills,
      ...languages,
      ...repoDependencies
    ]);

    const combinedData = {
      personal: {
        name: resume?.name || null,
        email: resume?.email || null,
        phone: resume?.phone || null
      },
      skills: allSkills,
      languages,
      frameworksAndTools,
      experience: resumeExperience,
      education: resumeEducation,
      projects: resumeProjects,
      certifications: certData.certifications,
      achievements: certData.achievements,
      github: githubProfile ? {
        username: githubProfile.githubUsername,
        avatarUrl: githubProfile.avatarUrl,
        bio: githubProfile.bio,
        repos: githubRepos
      } : null,
      extractedText: resume?.extractedText || null
    };

    let insights = null;
    let provider = 'deterministic';

    if (gemini.isConfigured()) {
      try {
        insights = await gemini.generateProfileInsights(combinedData);
        provider = 'gemini';
      } catch (err) {
        console.warn('Gemini profile insights failed, falling back to deterministic synthesis:', err.message);
      }
    }

    if (!insights) {
      insights = buildDeterministicInsights(combinedData);
    }

    const sanitizedCombinedData = sanitizeForPostgres(combinedData);
    const sanitizedInsights = sanitizeForPostgres(insights);

    await prisma.candidateProfile.upsert({
      where: { userId: req.userId },
      update: {
        combinedData: JSON.stringify(sanitizedCombinedData),
        strengths: JSON.stringify(sanitizedInsights.strengths),
        skillGaps: JSON.stringify(sanitizedInsights.skillGaps),
        interviewTopics: JSON.stringify(sanitizedInsights.interviewTopics)
      },
      create: {
        userId: req.userId,
        combinedData: JSON.stringify(sanitizedCombinedData),
        strengths: JSON.stringify(sanitizedInsights.strengths),
        skillGaps: JSON.stringify(sanitizedInsights.skillGaps),
        interviewTopics: JSON.stringify(sanitizedInsights.interviewTopics)
      }
    });

    res.json({
      message: 'Profile generated successfully',
      provider,
      profile: {
        combinedData: sanitizedCombinedData,
        strengths: sanitizedInsights.strengths,
        skillGaps: sanitizedInsights.skillGaps,
        interviewTopics: sanitizedInsights.interviewTopics
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
