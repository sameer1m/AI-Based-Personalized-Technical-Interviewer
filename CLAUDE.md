# AI-Powered Personalized Technical Interviewer

## Project Overview

Build a complete, modern, AI-powered web application that acts as a personalized technical and HR interviewer.

## Core Requirements

- Zero-cost implementation using free-tier services only
- No paid APIs or subscriptions
- Modular architecture for future provider changes

## Free-Tier Services Verified ✅

1. **Google Gemini 1.5 Flash API**
   - Free tier: 1 million tokens per month
   - No credit card required
   - Sign up at: https://aistudio.google.com/app/apikey

2. **GitHub REST API**
   - 5,000 requests per hour
   - No authentication required for public data
   - Optional token for higher limits

3. **Web Speech API (Browser-native)**
   - Speech-to-text and text-to-speech
   - No cost, built into browsers

## Architecture

### Backend (Node.js/Express)
- Authentication: JWT with bcrypt
- Database: SQLite via Prisma
- AI: Gemini API adapter (configurable)
- File Processing: pdf-parse, mammoth

### Frontend (React/Vite)
- UI: Tailwind CSS
- State: Zustand (planned)
- Voice: Web Speech API

## Key Files

- `backend/src/config/gemini.js` - AI provider adapter
- `backend/src/services/resumeParser.js` - PDF/DOCX extraction
- `backend/src/services/github.js` - GitHub analysis
- `backend/prisma/schema.prisma` - Database schema
- `frontend/src/App.jsx` - Main router

## Implementation Status

### Phase 1: Infrastructure ✅
- [x] Project structure created
- [x] Package.json files
- [x] Prisma schema
- [x] Express app setup
- [x] Auth routes
- [x] Resume parser service
- [x] GitHub service
- [x] .env.example with placeholders

### Phase 2: UI Components ✅
- [x] Navbar component
- [x] ProtectedRoute component
- [x] Button, Input, Label, Card components
- [x] Home, Login, Register pages
- [x] Dashboard page

### Phase 3: Remaining Pages
- [ ] ProfileBuilder
- [ ] ResumeUpload
- [ ] GitHubConnect
- [ ] InterviewSetup
- [ ] InterviewRoom
- [ ] Report

## API Key Management

When credentials are needed:
1. Go to the official provider website
2. Create account (no payment method required)
3. Generate API key
4. Store in backend `.env` file only
5. Never paste keys in chat

## Key Endpoints

```
POST   /api/auth/register    Register new user
POST   /api/auth/login       Login
GET    /api/auth/me          Current user

POST   /api/resume/upload    Upload PDF/DOCX
GET    /api/resume           Get resume

POST   /api/github/connect   Connect GitHub
GET    /api/github/analysis  Get analysis

POST   /api/interview        Start interview
POST   /api/interview/questions Generate questions
POST   /api/interview/answer  Submit answer
GET    /api/interview/:id    Get results
```

## Development Commands

```bash
cd backend && npm run dev      # Start backend
cd backend && npm run db:migrate  # Run migrations
cd frontend && npm run dev     # Start frontend
cd frontend && npm run build   # Production build
```

## Next Steps

1. Install dependencies and initialize database
2. Get Gemini API key when ready to test AI features
3. Run frontend and start building remaining pages