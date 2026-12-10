/**
 * GitHub Service for analyzing user repositories
 * Uses GitHub REST API (public data only unless user passes a request-scoped token)
 */
const axios = require('axios');

class GitHubService {
  constructor() {
    this.baseUrl = 'https://api.github.com';
  }

  getHeaders(token = null) {
    const userToken = typeof token === 'string' ? token.trim() : '';
    const envToken = typeof process.env.GITHUB_TOKEN === 'string' ? process.env.GITHUB_TOKEN.trim() : '';
    const effectiveToken = userToken || envToken;
    const headers = {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'AI-Interviewer-App'
    };
    if (effectiveToken) {
      headers['Authorization'] = `token ${effectiveToken}`;
    }
    return headers;
  }

  _sanitizeGitHubError(error, fallbackMessage) {
    const status = error?.response?.status;
    if (status === 404) {
      return new Error('GitHub user or repository not found');
    }
    if (status === 403) {
      return new Error('GitHub API rate limit exceeded. Try again later or provide a personal access token.');
    }
    if (status === 401) {
      return new Error('GitHub authentication failed. Check the provided GitHub token.');
    }
    return new Error(error?.response?.data?.message || error?.message || fallbackMessage);
  }

  async getUserProfile(username, token = null) {
    try {
      const response = await axios.get(`${this.baseUrl}/users/${encodeURIComponent(username)}`, {
        headers: this.getHeaders(token)
      });
      return {
        username: response.data.login,
        avatarUrl: response.data.avatar_url,
        bio: response.data.bio || null,
        publicRepos: response.data.public_repos,
        followers: response.data.followers,
        following: response.data.following,
        company: response.data.company || null,
        blog: response.data.blog || null,
        location: response.data.location || null,
        createdAt: response.data.created_at
      };
    } catch (error) {
      if (error.response?.status === 404) {
        throw new Error('GitHub user not found');
      }
      throw this._sanitizeGitHubError(error, 'Failed to fetch GitHub user profile');
    }
  }

  async getUserRepos(username, token = null) {
    try {
      const response = await axios.get(`${this.baseUrl}/users/${encodeURIComponent(username)}/repos`, {
        headers: this.getHeaders(token),
        params: {
          per_page: 30,
          sort: 'updated',
          type: 'public'
        }
      });
      return response.data;
    } catch (error) {
      if (error.response?.status === 404) {
        throw new Error('GitHub user not found');
      }
      throw this._sanitizeGitHubError(error, 'Failed to fetch GitHub repositories');
    }
  }

  async _fetchFileContent(owner, repo, filePath, token = null) {
    try {
      const res = await axios.get(
        `${this.baseUrl}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${filePath}`,
        { headers: this.getHeaders(token) }
      );
      if (res.data?.content) {
        return Buffer.from(res.data.content, 'base64').toString('utf-8');
      }
    } catch (e) {
      // File may not exist or be inaccessible
    }
    return null;
  }

  async getRepoDetails(owner, repo, token = null, baseRepoData = null) {
    const headers = this.getHeaders(token);
    const encodedOwner = encodeURIComponent(owner);
    const encodedRepo = encodeURIComponent(repo);

    let repoMeta = baseRepoData;
    if (!repoMeta) {
      try {
        const repoResponse = await axios.get(`${this.baseUrl}/repos/${encodedOwner}/${encodedRepo}`, { headers });
        repoMeta = repoResponse.data;
      } catch (error) {
        throw this._sanitizeGitHubError(error, 'Failed to fetch repository details');
      }
    }

    const [readmeRes, languagesRes, contentsRes, commitsRes] = await Promise.allSettled([
      axios.get(`${this.baseUrl}/repos/${encodedOwner}/${encodedRepo}/readme`, { headers }),
      axios.get(`${this.baseUrl}/repos/${encodedOwner}/${encodedRepo}/languages`, { headers }),
      axios.get(`${this.baseUrl}/repos/${encodedOwner}/${encodedRepo}/contents`, { headers }),
      axios.get(`${this.baseUrl}/repos/${encodedOwner}/${encodedRepo}/commits`, { headers, params: { per_page: 3 } })
    ]);

    let readme = null;
    if (readmeRes.status === 'fulfilled' && readmeRes.value.data?.content) {
      const decoded = Buffer.from(readmeRes.value.data.content, 'base64').toString('utf-8').trim();
      readme = decoded ? decoded.slice(0, 4000) : null;
    }

    let languages = [];
    if (languagesRes.status === 'fulfilled' && languagesRes.value.data) {
      languages = Object.keys(languagesRes.value.data);
    } else if (repoMeta.language) {
      languages = [repoMeta.language];
    }

    let files = [];
    const dependencies = [];
    if (contentsRes.status === 'fulfilled' && Array.isArray(contentsRes.value.data)) {
      files = contentsRes.value.data.map(entry => entry.name).slice(0, 30);

      if (files.includes('package.json')) {
        const pkgText = await this._fetchFileContent(owner, repo, 'package.json', token);
        if (pkgText) {
          try {
            const pkg = JSON.parse(pkgText);
            dependencies.push(...Object.keys(pkg.dependencies || {}).slice(0, 15));
          } catch (e) {
            // ignore invalid package.json
          }
        }
      } else if (files.includes('requirements.txt')) {
        const reqText = await this._fetchFileContent(owner, repo, 'requirements.txt', token);
        if (reqText) {
          const pkgs = reqText
            .split(/\r?\n/)
            .map(l => l.trim().split(/[=<>!~[]/)[0].trim())
            .filter(l => l && !l.startsWith('#'))
            .slice(0, 15);
          dependencies.push(...pkgs);
        }
      }
    }

    let lastCommit = null;
    if (commitsRes.status === 'fulfilled' && Array.isArray(commitsRes.value.data) && commitsRes.value.data[0]) {
      lastCommit = commitsRes.value.data[0].commit?.message?.split('\n')[0] || null;
    }

    return {
      name: repoMeta.name,
      description: repoMeta.description || null,
      url: repoMeta.html_url,
      language: repoMeta.language || null,
      languages,
      topics: Array.isArray(repoMeta.topics) ? repoMeta.topics : [],
      stars: repoMeta.stargazers_count || 0,
      forks: repoMeta.forks_count || 0,
      readme,
      files,
      dependencies: [...new Set(dependencies)],
      lastCommit,
      updatedAt: repoMeta.updated_at || null
    };
  }

  /**
   * Analyze multiple public repositories and extract project insights
   */
  async analyzeUser(username, token = null) {
    const [profileResult, reposResult] = await Promise.allSettled([
      this.getUserProfile(username, token),
      this.getUserRepos(username, token)
    ]);

    if (profileResult.status === 'rejected') {
      throw new Error(profileResult.reason?.message || 'Failed to get GitHub profile');
    }

    const rawRepos = reposResult.status === 'fulfilled' ? (reposResult.value || []) : [];
    const nonForks = rawRepos.filter(repo => !repo.fork && repo.name !== username);
    const candidates = (nonForks.length > 0 ? nonForks : rawRepos).slice(0, 6);

    const detailResults = await Promise.allSettled(
      candidates.map(repo => this.getRepoDetails(repo.owner.login, repo.name, token, repo))
    );

    const repositories = detailResults.map((result, idx) => {
      if (result.status === 'fulfilled') {
        return result.value;
      }
      const fallback = candidates[idx];
      return {
        name: fallback.name,
        description: fallback.description || null,
        url: fallback.html_url,
        language: fallback.language || null,
        languages: fallback.language ? [fallback.language] : [],
        topics: Array.isArray(fallback.topics) ? fallback.topics : [],
        stars: fallback.stargazers_count || 0,
        forks: fallback.forks_count || 0,
        readme: null,
        files: [],
        dependencies: [],
        lastCommit: null,
        updatedAt: fallback.updated_at || null
      };
    });

    return {
      profile: profileResult.value,
      repositories
    };
  }
}

module.exports = new GitHubService();
