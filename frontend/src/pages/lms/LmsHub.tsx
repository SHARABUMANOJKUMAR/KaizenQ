import React from 'react';
import { SEOHead } from '@/components/seo/SEOHead';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const LmsHub: React.FC = () => {
  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <SEOHead
        title="KaizenQ Learning Hub"
        description="Structured engineering courses, browser practice sandboxes, and verifiable digital certificates."
        ogType="article"
      />

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-4">
        <h1 className="text-2xl font-bold text-slate-950 dark:text-white tracking-tight">
          KaizenQ Learning Platform
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          KaizenQ combines structured technical curricula, interactive browser coding &amp; SQL sandboxes, AI-assisted tutoring, mentored virtual internships, and QR-verified digital certificates under one roof.
        </p>

        <div className="grid sm:grid-cols-2 gap-4 pt-2">
          {[
            { title: 'Structured Curricula', desc: 'Modular engineering tracks covering Linux, Git, DSA, DBMS, React, Java, and Python.' },
            { title: 'Browser Practice Labs', desc: 'Run code, SQL queries, and command exercises directly in your browser.' },
            { title: 'AI Technical Tutor', desc: 'Get clear explanations and debugging assistance on demand.' },
            { title: 'Verified Certificates', desc: 'Printable certificates backed by unique Verification IDs.' },
          ].map((feature) => (
            <div
              key={feature.title}
              className="flex gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800"
            >
              <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">{feature.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{feature.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2">
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors"
          >
            <span>Explore Courses</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
