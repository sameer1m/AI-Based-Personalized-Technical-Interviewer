import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import { Button } from '../components/ui/button.jsx';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-20 text-center">
        <div className="max-w-md mx-auto space-y-4">
          <p className="text-6xl font-bold tracking-tight text-edge-strong font-mono">404</p>
          <h1 className="text-2xl font-semibold text-ink">Page not found</h1>
          <p className="text-sm text-ink-muted">
            The route you requested does not exist or has moved.
          </p>
          <div className="pt-2">
            <Link to="/dashboard">
              <Button>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Return to Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
