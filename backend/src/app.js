const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const authRoutes = require('./routes/auth');
const resumeRoutes = require('./routes/resume');
const githubRoutes = require('./routes/github');
const interviewRoutes = require('./routes/interview');
const profileRoutes = require('./routes/profile');

const app = express();
const PORT = process.env.PORT || 5000;

// Required behind Vercel / reverse proxies for rate limiting & IP resolution
app.set('trust proxy', 1);

function normalizeOrigin(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(withScheme).origin.toLowerCase();
  } catch (e) {
    return null;
  }
}

function buildAllowedOrigins() {
  const configuredFrontendOrigins = (process.env.FRONTEND_URL || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  const origins = [
    ...configuredFrontendOrigins,
    normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL),
    normalizeOrigin(process.env.VERCEL_URL),
    normalizeOrigin(process.env.VERCEL_BRANCH_URL)
  ];

  // Allow local frontend dev servers outside Vercel production
  if (!process.env.VERCEL && process.env.NODE_ENV !== 'production') {
    origins.push('http://localhost:5173', 'http://localhost:5174');
  }

  return new Set(origins.filter(Boolean));
}

function getRequestOrigin(req) {
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
  if (!hostHeader || typeof hostHeader !== 'string') return null;
  const host = hostHeader.split(',')[0].trim();
  if (!host) return null;
  const protoHeader = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const proto = String(protoHeader).split(',')[0].trim().toLowerCase() || 'https';
  return normalizeOrigin(`${proto}://${host}`);
}

const allowedOrigins = buildAllowedOrigins();

// Middleware
app.use(helmet());
app.use(cors((req, callback) => {
  const rawOrigin = req.headers.origin;
  if (!rawOrigin) {
    return callback(null, { origin: true, credentials: true });
  }

  const normalizedOrigin = normalizeOrigin(rawOrigin);
  const requestOrigin = getRequestOrigin(req);
  const isSameOrigin = Boolean(normalizedOrigin && requestOrigin && normalizedOrigin === requestOrigin);
  const isTrustedOrigin = Boolean(normalizedOrigin && (allowedOrigins.has(normalizedOrigin) || isSameOrigin));

  if (isTrustedOrigin) {
    return callback(null, { origin: normalizedOrigin, credentials: true });
  }

  return callback(null, { origin: false, credentials: false });
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: { error: 'Too many requests, please try again later.' }
});
app.use(limiter);

// Routes
app.get('/', (req, res) => {
  res.json({ message: 'AI Interviewer API', version: '1.0.0' });
});

app.use('/api/auth', authRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/github', githubRoutes);
app.use('/api/interview', interviewRoutes);
app.use('/api/profile', profileRoutes);

// Error handling
app.use((err, req, res, next) => {
  console.error('ERROR:', err.message);
  console.error('Stack:', err.stack);
  res.status(500).json({ error: err.message || 'Something went wrong!' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;