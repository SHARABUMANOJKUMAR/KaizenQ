import React, { useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export const LoadingScreen: React.FC<{ onComplete?: () => void }> = ({ onComplete }) => {
  useEffect(() => {
    if (!onComplete) return;
    const t = setTimeout(onComplete, 150);
    return () => clearTimeout(t);
  }, [onComplete]);

  return (
    <div className="fixed inset-0 z-50 bg-[#f8fafc] dark:bg-slate-950 flex items-center justify-center p-6">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Loading KaizenQ...</p>
      </div>
    </div>
  );
};

export default LoadingScreen;
