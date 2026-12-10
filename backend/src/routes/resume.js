const express = require('express');
const multer = require('multer');
const path = require('path');
const os = require('os');
const fs = require('fs');
const prisma = require('../config/prisma');
const gemini = require('../config/gemini');
const {
  extractTextFromPDF,
  extractTextFromDocx,
  extractStructuredResumeDeterministic
} = require('../services/resumeParser');
const authenticate = require('../middleware/auth');

const uploadDir = process.env.VERCEL
  ? path.join(os.tmpdir(), 'uploads', 'resumes')
  : path.resolve(__dirname, '../../uploads/resumes');

function ensureUploadDir() {
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    ensureUploadDir();
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = file.originalname.split('.').pop().toLowerCase();
    cb(null, file.fieldname + '-' + uniqueSuffix + '.' + ext);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const isPDF = file.mimetype === 'application/pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf');
    const isDOCX = file.mimetype.includes('vnd.openxmlformats-officedocument.wordprocessingml.document') ||
      file.originalname.toLowerCase().endsWith('.docx');
    if (isPDF || isDOCX) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and DOCX files are allowed'), false);
    }
  }
});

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

function serializeCertificationsField(certifications, achievements) {
  const certs = Array.isArray(certifications) ? certifications : [];
  const achs = Array.isArray(achievements) ? achievements : [];
  return JSON.stringify({ certifications: certs, achievements: achs });
}

function formatResume(resume) {
  if (!resume) return null;
  const { certifications, achievements } = parseCertificationsField(resume.certifications);
  return {
    id: resume.id,
    fileUrl: resume.fileUrl,
    extractedText: resume.extractedText || '',
    name: resume.name || null,
    email: resume.email || null,
    phone: resume.phone || null,
    skills: safeJsonParse(resume.skills, []),
    experience: safeJsonParse(resume.experience, []),
    education: safeJsonParse(resume.education, []),
    projects: safeJsonParse(resume.projects, []),
    certifications,
    achievements,
    createdAt: resume.createdAt,
    updatedAt: resume.updatedAt
  };
}

async function extractResumeFieldsWithFallback(extractedText) {
  if (gemini.isConfigured()) {
    try {
      const parsed = await gemini.analyzeResume(extractedText);
      if (parsed && typeof parsed === 'object') {
        return {
          structured: {
            name: parsed.name || null,
            email: parsed.email || null,
            phone: parsed.phone || null,
            skills: Array.isArray(parsed.skills) ? parsed.skills : [],
            experience: Array.isArray(parsed.experience) ? parsed.experience : [],
            education: Array.isArray(parsed.education) ? parsed.education : [],
            projects: Array.isArray(parsed.projects) ? parsed.projects : [],
            certifications: Array.isArray(parsed.certifications) ? parsed.certifications : [],
            achievements: Array.isArray(parsed.achievements) ? parsed.achievements : []
          },
          provider: 'gemini'
        };
      }
    } catch (error) {
      console.warn('Gemini resume extraction failed, falling back to deterministic parser:', error.message);
    }
  }

  return {
    structured: extractStructuredResumeDeterministic(extractedText),
    provider: 'deterministic'
  };
}

const router = express.Router();

// Upload resume (creates or replaces user's resume)
router.post('/upload', authenticate, upload.single('resume'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    if (!fs.existsSync(req.file.path)) {
      return res.status(500).json({ error: 'Uploaded file not found on server' });
    }

    const { email, name, phone } = req.body;
    let extractedText = '';

    const isPDF = req.file.mimetype === 'application/pdf' ||
      req.file.originalname.toLowerCase().endsWith('.pdf');
    const isDOCX = req.file.mimetype.includes('vnd.openxmlformats-officedocument.wordprocessingml.document') ||
      req.file.originalname.toLowerCase().endsWith('.docx');

    try {
      if (isPDF) {
        extractedText = await extractTextFromPDF(req.file.path);
      } else if (isDOCX) {
        extractedText = await extractTextFromDocx(req.file.path);
      }
    } catch (extractError) {
      try { fs.unlinkSync(req.file.path); } catch (e) {}
      return res.status(500).json({ error: 'Failed to extract text from resume: ' + extractError.message });
    }

    const { structured, provider } = await extractResumeFieldsWithFallback(extractedText);

    const existing = await prisma.resume.findUnique({
      where: { userId: req.userId }
    });

    const dataPayload = {
      fileUrl: req.file.path,
      extractedText,
      name: (name && name.trim()) || structured.name || null,
      email: (email && email.trim()) || structured.email || null,
      phone: (phone && phone.trim()) || structured.phone || null,
      skills: JSON.stringify(structured.skills || []),
      experience: JSON.stringify(structured.experience || []),
      education: JSON.stringify(structured.education || []),
      projects: JSON.stringify(structured.projects || []),
      certifications: serializeCertificationsField(
        structured.certifications,
        structured.achievements
      )
    };

    const resume = await prisma.resume.upsert({
      where: { userId: req.userId },
      update: dataPayload,
      create: {
        userId: req.userId,
        ...dataPayload
      }
    });

    if (existing?.fileUrl && existing.fileUrl !== req.file.path && fs.existsSync(existing.fileUrl)) {
      try { fs.unlinkSync(existing.fileUrl); } catch (e) {}
    }

    res.status(201).json({
      message: existing ? 'Resume updated successfully' : 'Resume uploaded successfully',
      provider,
      resume: formatResume(resume)
    });
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch (e) {}
    }
    next(error);
  }
});

// Get current user's resume
router.get('/', authenticate, async (req, res, next) => {
  try {
    const resume = await prisma.resume.findUnique({
      where: { userId: req.userId }
    });
    res.json({ resume: formatResume(resume) });
  } catch (error) {
    next(error);
  }
});

// Update extracted resume fields while preserving original extractedText
router.put('/', authenticate, async (req, res, next) => {
  try {
    const existing = await prisma.resume.findUnique({
      where: { userId: req.userId }
    });

    if (!existing) {
      return res.status(404).json({ error: 'No resume found to update. Please upload a resume first.' });
    }

    const {
      name,
      email,
      phone,
      skills,
      experience,
      education,
      projects,
      certifications,
      achievements
    } = req.body;

    const currentCerts = parseCertificationsField(existing.certifications);

    const updated = await prisma.resume.update({
      where: { userId: req.userId },
      data: {
        name: name !== undefined ? (name || null) : existing.name,
        email: email !== undefined ? (email || null) : existing.email,
        phone: phone !== undefined ? (phone || null) : existing.phone,
        skills: skills !== undefined ? JSON.stringify(Array.isArray(skills) ? skills : []) : existing.skills,
        experience: experience !== undefined ? JSON.stringify(Array.isArray(experience) ? experience : []) : existing.experience,
        education: education !== undefined ? JSON.stringify(Array.isArray(education) ? education : []) : existing.education,
        projects: projects !== undefined ? JSON.stringify(Array.isArray(projects) ? projects : []) : existing.projects,
        certifications: serializeCertificationsField(
          certifications !== undefined ? certifications : currentCerts.certifications,
          achievements !== undefined ? achievements : currentCerts.achievements
        )
      }
    });

    res.json({
      message: 'Resume details updated successfully',
      resume: formatResume(updated)
    });
  } catch (error) {
    next(error);
  }
});

// Delete resume
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const resume = await prisma.resume.findFirst({
      where: { id: req.params.id, userId: req.userId }
    });
    if (!resume) {
      return res.status(404).json({ error: 'Resume not found' });
    }
    await prisma.resume.delete({ where: { id: resume.id } });
    if (resume.fileUrl && fs.existsSync(resume.fileUrl)) {
      try { fs.unlinkSync(resume.fileUrl); } catch (e) {}
    }
    res.json({ message: 'Resume deleted' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
