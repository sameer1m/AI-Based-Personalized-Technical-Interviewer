# AI-Powered Personalized Technical Interviewer

A zero-cost, AI-powered web application that acts as a personalized technical and HR interviewer.

## Features

- Resume analysis and skill extraction
- GitHub repository analysis
- AI-powered personalized interview questions
- Voice and text interview modes
- Detailed performance reports
- Score-based evaluation

## Free-Tier Services Used

| Service | Free Tier | Limit |
|---------|-----------|-------|
| Google Gemini API | Free | 1M tokens/month |
| GitHub API | Free | 5,000 requests/hour |
| Web Speech API | Free | Browser-native |

## Prerequisites

- Node.js 18+ or Python 3.8+
- npm or yarn
- Git

## Setup

### 1. Clone and Install

```bash
cd C:/finalproject
npm install          # or yarn install
```

### 2. Environment Configuration

```bash
# Copy example environment file
cp .env.example .env    # Windows: copy .env.example .env

# Edit .env with your credentials
notepad .env            # Windows: edit your .env file
```

### 3. AI Provider Setup (Required)

**Google Gemini API Key**:
1. Visit https://aistudio.google.com/app/apikey
2. Sign in with your Google account
3. Create a new API key
4. Note: **No credit card required for free tier**

Add to your `.env` file:
```
GEMINI_API_KEY=your-api-key-here
GEMINI_MODEL=gemini-1.5-flash
```

### 4. GitHub Token (Optional)

Get a personal access token for higher rate limits:
1. Go to https://github.com/settings/tokens
2. Generate new token (no scopes needed for public repos)
3. Add to `.env`:
```
GITHUB_TOKEN=your-github-token
```

### 5. Initialize Database

```bash
cd backend
npx prisma migrate dev --name init
```

### 6. Run Development Servers

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

### 7. Open in Browser

Visit http://localhost:5173

## Project Structure

```
C:/finalproject/
├── backend/                 # Node.js/Express API
│   ├── src/
│   │   ├── config/         # AI provider, database config
│   │   ├── middleware/     # Auth, rate limiting
│   │   ├── routes/         # API endpoints
│   │   ├── services/       # Resume parsing, GitHub analysis
│   │   └── app.js
│   ├── prisma/             # Database schema
│   └── package.json
├── frontend/              # React/Vite
│   ├── src/
│   │   ├── components/    # Reusable UI
│   │   ├── pages/         # Main pages
│   │   ├── hooks/         # Custom hooks
│   │   ├── stores/        # State management
│   │   └── App.jsx
│   ├── vite.config.js
│   └── package.json
├── .env.example            # Environment template
├── CLAUDE.md              # Project documentation
└── README.md              # This file
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Create account
- `POST /api/auth/login` - Sign in
- `GET /api/auth/me` - Get current user

### Resume
- `POST /api/resume/upload` - Upload resume (PDF/DOCX)
- `GET /api/resume` - Get resume data

### GitHub
- `POST /api/github/connect` - Connect GitHub account
- `GET /api/github/analysis` - Get repository analysis

### Interview
- `POST /api/interview` - Start interview
- `POST /api/interview/questions` - Generate questions
- `POST /api/interview/answer` - Submit answer
- `GET /api/interview/:id` - Get results

## Production Build

```bash
cd frontend
npm run build
```

## Security Notes

- All API keys stored in `.env` (never in frontend code)
- Passwords hashed with bcrypt
- JWT authentication with 7-day expiry
- Rate limiting enabled

## Troubleshooting

**API key errors**: Verify your Gemini API key at https://aistudio.google.com/app/apikey

**Database issues**: Delete `dev.db` and run `npx prisma migrate dev --name reset`

**CORS errors**: Ensure `FRONTEND_URL` matches your port in `.env`

## License

MIT - Free to use and modify