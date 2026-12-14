import React from 'react';

interface LoadingSkeletonProps {
  count?: number;
  variant?: 'card' | 'list' | 'detail';
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({ count = 6, variant = 'card' }) => {
  if (variant === 'detail') {
    return (
      <div className="space-y-8 font-['Sora']">
        <div className="kaizenq-skeleton h-64 rounded-3xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="kaizenq-skeleton h-40 rounded-3xl" />
            <div className="kaizenq-skeleton h-60 rounded-3xl" />
          </div>
          <div className="kaizenq-skeleton h-96 rounded-3xl" />
        </div>
      </div>
    );
  }

  return (
    <div className={variant === 'card' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6' : 'space-y-4'}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 space-y-4"
        >
          <div className="kaizenq-skeleton aspect-video rounded-2xl" />
          <div className="kaizenq-skeleton h-4 rounded w-3/4" />
          <div className="kaizenq-skeleton h-3 rounded w-full" />
          <div className="kaizenq-skeleton h-3 rounded w-2/3" />
          <div className="pt-4 flex justify-between">
            <div className="kaizenq-skeleton h-3 rounded w-1/4" />
            <div className="kaizenq-skeleton h-3 rounded w-1/4" />
          </div>
        </div>
      ))}
    </div>
  );
};
