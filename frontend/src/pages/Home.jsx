import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { Button } from '../components/ui/button.jsx';

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <section className="py-20 px-4 text-center">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
            AI-Powered Personalized Technical Interview
          </h1>
          <p className="text-lg text-gray-600 mb-8">
            Upload your resume, connect your GitHub, and experience an interview that knows your background.
            Practice with AI that asks questions tailored to your actual projects and skills.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/register">
              <Button size="lg" className="w-full sm:w-auto">Get Started</Button>
            </Link>
            <Link to="/login">
              <Button variant="outline" size="lg" className="w-full sm:w-auto">Sign In</Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}