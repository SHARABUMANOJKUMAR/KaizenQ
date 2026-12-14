import React from 'react';
import { VerifyEmailCard } from '@/components/auth/VerifyEmailCard';

export const VerifyEmail: React.FC = () => {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs text-center">
      <VerifyEmailCard />
    </div>
  );
};

export default VerifyEmail;
