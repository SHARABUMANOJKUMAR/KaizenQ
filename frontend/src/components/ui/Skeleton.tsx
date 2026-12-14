import React from 'react';

interface SkeletonProps {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = '' }) => {
  return (
    <div
      className={['kaizenq-skeleton rounded-2xl', className].filter(Boolean).join(' ')}
    />
  );
};
