const fs = require('fs');
const pdf = require('pdf-parse');
const mammoth = require('mammoth');
const { stripNullBytes } = require('../utils/sanitize');
let pdf2json = null;
try {
  pdf2json = require('pdf2json');
} catch (e) {
  console.warn('pdf2json not available, using pdf-parse only');
}

/**
 * Extract text from PDF file using pdf-parse with pdf2json fallback
 * @param {string} filePath - Path to PDF file
 * @returns {Promise<string>} - Extracted text
 */
async function extractTextFromPDF(filePath) {
  try {
    const dataBuffer = fs.readFileSync(filePath);

    try {
      const data = await pdf(new Uint8Array(dataBuffer));
      if (data.text && data.text.trim().length > 0) {
        return stripNullBytes(data.text || '');
      }
    } catch (e) {
      console.warn('pdf-parse failed:', e.message);
    }

    if (pdf2json) {
      try {
        const pdfParser = new pdf2json();
        const parsed = await new Promise((resolve, reject) => {
          pdfParser.on('pdfParser_dataReady', (pdfData) => resolve(pdfData));
          pdfParser.on('pdfParser_dataError', (err) => reject(err.parserError));
          pdfParser.loadPDF(filePath);
        });

        let text = '';
        if (parsed.formImage && parsed.formImage.Pages) {
          for (const page of parsed.formImage.Pages) {
            if (page.Texts) {
              for (const textItem of page.Texts) {
                if (textItem.R) {
                  for (const r of textItem.R) {
                    if (r.T) {
                      text += decodeURIComponent(r.T) + ' ';
                    }
                  }
                }
              }
            }
          }
        }
        if (text.trim().length > 0) {
          return stripNullBytes(text);
        }
      } catch (e) {
        console.warn('pdf2json failed:', e.message);
      }
    }

    throw new Error('Failed to extract text from PDF - both pdf-parse and pdf2json failed');
  } catch (error) {
    console.error('PDF extraction error:', error.message);
    throw new Error('Failed to extract text from PDF');
  }
}

/**
 * Extract text from DOCX file
 * @param {string} filePath - Path to DOCX file
 * @returns {Promise<string>} - Extracted text
 */
async function extractTextFromDocx(filePath) {
  try {
    const result = await mammoth.extractRawText({ path: filePath });
    return stripNullBytes(result.value || '');
  } catch (error) {
    console.error('DOCX extraction error:', error.message);
    throw new Error('Failed to extract text from DOCX');
  }
}

/**
 * Clean and normalize extracted text
 * @param {string} text - Raw extracted text
 * @returns {string} - Cleaned text
 */
function normalizeText(text) {
  return text
    .replace(/\s+/g, ' ')
    .replace(/[^\x20-\x7E\n]/g, '')
    .trim();
}

const SECTION_PATTERNS = [
  { key: 'summary', regex: /^(professional\s+summary|summary|profile|objective|about(\s+me)?)$/i },
  { key: 'skills', regex: /^(technical\s+skills|skills|core\s+competencies|technologies|tech\s+stack)$/i },
  { key: 'experience', regex: /^(work\s+experience|professional\s+experience|experience|internships?|employment(\s+history)?)$/i },
  { key: 'education', regex: /^(education|academic\s+background|academics|qualifications)$/i },
  { key: 'projects', regex: /^(projects|personal\s+projects|academic\s+projects|key\s+projects)$/i },
  { key: 'certifications', regex: /^(certifications?|licenses?\s*(&|and)\s*certifications?)$/i },
  { key: 'achievements', regex: /^(achievements?|awards?|honors?(\s*(&|and)\s*awards?)?|accomplishments?)$/i },
  { key: 'cert_ach', regex: /^(achievements?\s*(&|and)\s*certifications?|certifications?\s*(&|and)\s*achievements?)$/i }
];

function detectSectionHeading(line) {
  const cleaned = line.replace(/[:\-–—_]+$/g, '').trim();
  if (!cleaned || cleaned.length > 45) return null;
  for (const { key, regex } of SECTION_PATTERNS) {
    if (regex.test(cleaned)) {
      return key;
    }
  }
  return null;
}

function cleanBullet(line) {
  return line.replace(/^[\s•\-\*▪◦●]+/, '').trim();
}

function parseSkillsLines(lines) {
  const skills = [];
  const seen = new Set();
  for (const rawLine of lines) {
    const line = cleanBullet(rawLine);
    if (!line) continue;
    // Strip category prefix like "Programming: JavaScript, Python"
    const withoutPrefix = line.includes(':') ? line.split(':').slice(1).join(':') : line;
    const parts = withoutPrefix.split(/[,|;]+/);
    for (const part of parts) {
      const item = part.trim();
      if (item && item.length <= 50) {
        const lower = item.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          skills.push(item);
        }
      }
    }
  }
  return skills;
}

function parseExperienceLines(lines) {
  const entries = [];
  let current = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const isBullet = /^[•\-\*▪◦●]/.test(trimmed);
    if (!isBullet && trimmed.includes('|')) {
      const parts = trimmed.split('|').map(p => p.trim()).filter(Boolean);
      current = {
        title: parts[0] || '',
        company: parts[1] || '',
        duration: parts[2] || '',
        description: ''
      };
      entries.push(current);
    } else if (!isBullet && (!current || current.description)) {
      current = {
        title: trimmed,
        company: '',
        duration: '',
        description: ''
      };
      entries.push(current);
    } else if (current) {
      const text = cleanBullet(trimmed);
      current.description = current.description ? `${current.description}\n${text}` : text;
    }
  }

  return entries.filter(e => e.title || e.company || e.description);
}

function parseEducationLines(lines) {
  const entries = [];
  let current = null;

  for (const rawLine of lines) {
    const trimmed = cleanBullet(rawLine);
    if (!trimmed) continue;

    const yearMatch = trimmed.match(/\b(19\d{2}|20\d{2})\b/g);
    const graduationYear = yearMatch ? Number(yearMatch[yearMatch.length - 1]) : null;

    if (trimmed.includes('|')) {
      const parts = trimmed.split('|').map(p => p.trim()).filter(Boolean);
      if (current && !current.institution && parts.length >= 2) {
        current.institution = parts[0];
        if (!current.graduationYear && graduationYear) {
          current.graduationYear = graduationYear;
        }
      } else {
        current = {
          institution: parts[0] || '',
          degree: parts[1] || '',
          field: '',
          graduationYear
        };
        entries.push(current);
      }
    } else if (/bachelor|master|b\.?tech|m\.?tech|b\.?sc|m\.?sc|ph\.?d|diploma|associate|degree/i.test(trimmed)) {
      const fieldMatch = trimmed.match(/\bin\s+(.+)$/i);
      current = {
        institution: '',
        degree: trimmed,
        field: fieldMatch ? fieldMatch[1].trim() : '',
        graduationYear
      };
      entries.push(current);
    } else if (current && !current.institution) {
      current.institution = trimmed.replace(/\s*\|\s*.*$/, '').trim();
      if (!current.graduationYear && graduationYear) {
        current.graduationYear = graduationYear;
      }
    } else {
      current = {
        institution: trimmed,
        degree: '',
        field: '',
        graduationYear
      };
      entries.push(current);
    }
  }

  return entries.filter(e => e.institution || e.degree);
}

function parseProjectLines(lines) {
  const entries = [];
  let current = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const isBullet = /^[•\-\*▪◦●]/.test(trimmed);
    if (!isBullet) {
      const techMatch = trimmed.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
      const name = techMatch ? techMatch[1].trim() : trimmed;
      const technologies = techMatch
        ? techMatch[2].split(/[,|/;]+/).map(t => t.trim()).filter(Boolean)
        : [];
      current = {
        name,
        description: '',
        technologies,
        duration: ''
      };
      entries.push(current);
    } else if (current) {
      const text = cleanBullet(trimmed);
      current.description = current.description ? `${current.description}\n${text}` : text;
    }
  }

  return entries.filter(e => e.name);
}

function parseSimpleList(lines) {
  return lines
    .map(l => cleanBullet(l))
    .filter(Boolean);
}

/**
 * Deterministically extract structured fields from raw resume text.
 * Never fabricates missing information.
 * @param {string} rawText
 */
function extractStructuredResumeDeterministic(rawText) {
  const text = (rawText || '').replace(/\r\n/g, '\n');
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

  const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneMatch = text.match(/(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);

  const email = emailMatch ? emailMatch[0].trim() : null;
  const phone = phoneMatch ? phoneMatch[0].trim() : null;

  let name = null;
  for (const line of lines.slice(0, 6)) {
    if (email && line.includes(email)) continue;
    if (phone && line.includes(phone)) continue;
    if (/https?:\/\/|github\.com|linkedin\.com/i.test(line)) continue;
    if (detectSectionHeading(line)) continue;
    if (line.length >= 2 && line.length <= 60 && /^[a-zA-Z][a-zA-Z\s.'-]+$/.test(line)) {
      name = line;
      break;
    }
  }

  const sections = {
    skills: [],
    experience: [],
    education: [],
    projects: [],
    certifications: [],
    achievements: []
  };

  let activeSection = null;
  for (const line of lines) {
    const heading = detectSectionHeading(line);
    if (heading) {
      activeSection = heading;
      continue;
    }
    if (!activeSection || activeSection === 'summary') continue;
    if (activeSection === 'cert_ach') {
      if (/certif|license|aws|azure|gcp|coursera|udemy/i.test(line)) {
        sections.certifications.push(line);
      } else {
        sections.achievements.push(line);
      }
    } else if (sections[activeSection]) {
      sections[activeSection].push(line);
    }
  }

  return {
    name,
    email,
    phone,
    skills: parseSkillsLines(sections.skills),
    experience: parseExperienceLines(sections.experience),
    education: parseEducationLines(sections.education),
    projects: parseProjectLines(sections.projects),
    certifications: parseSimpleList(sections.certifications),
    achievements: parseSimpleList(sections.achievements)
  };
}

module.exports = {
  extractTextFromPDF,
  extractTextFromDocx,
  normalizeText,
  extractStructuredResumeDeterministic
};
