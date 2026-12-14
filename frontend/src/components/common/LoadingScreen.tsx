import React, { useEffect } from 'react';

export const LoadingScreen: React.FC<{ onComplete?: () => void }> = ({ onComplete }) => {
  useEffect(() => {
    if (!onComplete) return;
    const t = setTimeout(onComplete, 150);
    return () => clearTimeout(t);
  }, [onComplete]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#f8fafc] dark:bg-slate-950 flex items-center justify-center p-6"
      aria-busy="true"
      aria-label="Loading KaizenQ"
    >
      <div className="w-full max-w-2xl grid grid-cols-[min-content_1fr_0.3fr_0.2fr] gap-4 items-center">
        <h3 className="kaizenq-skeleton col-span-full text-2xl font-bold m-0 max-w-sm">
          KaizenQ Learning Platform
        </h3>

        <div className="kaizenq-skeleton circle h-14 w-14 shrink-0" />

        <p className="col-span-3 m-0 max-w-md text-sm">
          <span className="kaizenq-skeleton multi-line">
            Preparing your engineering workspace, course modules, practice labs, and verified credentials.
          </span>
        </p>

        <div className="kaizenq-skeleton rectangle col-span-2 min-h-24" />
        <div className="kaizenq-skeleton min-h-24" />
        <div className="kaizenq-skeleton square min-h-24" />
      </div>
    </div>
  );
};

export default LoadingScreen;
