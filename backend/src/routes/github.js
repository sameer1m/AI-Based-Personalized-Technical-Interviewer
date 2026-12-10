const express = require('express');
const authenticate = require('../middleware/auth');
const githubService = require('../services/github');
const prisma = require('../config/prisma');
const { sanitizeForPostgres } = require('../utils/sanitize');

const router = express.Router();

// Connect GitHub account and analyze multiple repositories
router.post('/connect', authenticate, async (req, res, next) => {
  try {
    const { username, token } = req.body;

    if (!username || !username.trim()) {
      return res.status(400).json({ error: 'GitHub username is required' });
    }

    const cleanUsername = username.trim();
    const requestToken = token && typeof token === 'string' && token.trim() ? token.trim() : null;

    const rawAnalysis = await githubService.analyzeUser(cleanUsername, requestToken);
    const analysis = sanitizeForPostgres(rawAnalysis);

    await prisma.gitHubProfile.upsert({
      where: { userId: req.userId },
      update: {
        githubUsername: analysis.profile.username,
        avatarUrl: analysis.profile.avatarUrl,
        bio: analysis.profile.bio,
        repos: JSON.stringify(analysis.repositories)
      },
      create: {
        userId: req.userId,
        githubUsername: analysis.profile.username,
        avatarUrl: analysis.profile.avatarUrl,
        bio: analysis.profile.bio,
        repos: JSON.stringify(analysis.repositories)
      }
    });

    res.json({
      message: 'GitHub connected and repositories analyzed successfully',
      profile: analysis.profile,
      repositories: analysis.repositories
    });
  } catch (error) {
    if (error.message === 'GitHub user not found') {
      return res.status(404).json({ error: error.message });
    }
    next(error);
  }
});

// Get GitHub analysis
router.get('/analysis', authenticate, async (req, res, next) => {
  try {
    const githubProfile = await prisma.gitHubProfile.findUnique({
      where: { userId: req.userId }
    });

    if (!githubProfile) {
      return res.status(404).json({ error: 'No GitHub profile connected' });
    }

    let repositories = [];
    if (githubProfile.repos) {
      try {
        repositories = JSON.parse(githubProfile.repos);
      } catch (e) {
        repositories = [];
      }
    }

    res.json({
      profile: {
        username: githubProfile.githubUsername,
        avatarUrl: githubProfile.avatarUrl,
        bio: githubProfile.bio
      },
      repositories
    });
  } catch (error) {
    next(error);
  }
});

// Get specific repository details
router.get('/repos/:owner/:repo', authenticate, async (req, res, next) => {
  try {
    const { owner, repo } = req.params;
    const details = await githubService.getRepoDetails(owner, repo);
    res.json({ repository: details });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
