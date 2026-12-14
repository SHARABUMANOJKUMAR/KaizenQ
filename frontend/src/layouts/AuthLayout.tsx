import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { SEOHead } from '@/components/seo/SEOHead';

export const AuthLayout: React.FC = () => {
  return (
    <div className="min-h-screen w-full bg-[#f8fafc] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-['Sora']">
      <SEOHead title="Account Access" description="Sign in or create a KaizenQ account" noindex={true} />

      <header className="h-16 px-4 sm:px-8 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950 flex items-center justify-between">
        <Link to="/" className="shrink-0">
          <BrandLogo size="sm" showSubtitle={false} />
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-6xl flex justify-center">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AuthLayout;
