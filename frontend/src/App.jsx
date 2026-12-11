import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { ThemeProvider } from './hooks/useTheme';
import { AuthProvider } from './hooks/useAuth';
import { InterviewsProvider } from './hooks/useInterviews';
import { ToastProvider } from './components/ui/toast.jsx';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const ResumeUpload = lazy(() => import('./pages/resume/ResumeUpload'));
const GitHubConnect = lazy(() => import('./pages/github/GitHubConnect'));
const ProfileBuilder = lazy(() => import('./pages/profile/ProfileBuilder'));
const InterviewRoom = lazy(() => import('./pages/interview/InterviewRoom'));
const InterviewSetup = lazy(() => import('./pages/interview/InterviewSetup'));
const Report = lazy(() => import('./pages/report/Report'));
const NotFound = lazy(() => import('./pages/NotFound'));

const queryClient = new QueryClient();

function PageLoader() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center gap-3">
      <div className="animate-spin rounded-full h-9 w-9 border-2 border-accent border-t-transparent" />
      <p className="text-xs text-ink-muted">Loading workspace...</p>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <InterviewsProvider>
              <ToastProvider>
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/dashboard" element={
                      <ProtectedRoute>
                        <Dashboard />
                      </ProtectedRoute>
                    } />
                    <Route path="/resume" element={
                      <ProtectedRoute>
                        <ResumeUpload />
                      </ProtectedRoute>
                    } />
                    <Route path="/github" element={
                      <ProtectedRoute>
                        <GitHubConnect />
                      </ProtectedRoute>
                    } />
                    <Route path="/profile" element={
                      <ProtectedRoute>
                        <ProfileBuilder />
                      </ProtectedRoute>
                    } />
                    <Route path="/interview/setup" element={
                      <ProtectedRoute>
                        <InterviewSetup />
                      </ProtectedRoute>
                    } />
                    <Route path="/interview/:id" element={
                      <ProtectedRoute>
                        <InterviewRoom />
                      </ProtectedRoute>
                    } />
                    <Route path="/report/:id" element={
                      <ProtectedRoute>
                        <Report />
                      </ProtectedRoute>
                    } />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </ToastProvider>
            </InterviewsProvider>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
