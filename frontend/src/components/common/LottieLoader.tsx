import React from 'react';
import { Loader2 } from 'lucide-react';

export interface LottieLoaderProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'fullscreen';
  message?: string;
  className?: string;
  fullScreen?: boolean;
  animationData?: unknown;
  src?: unknown;
  [key: string]: unknown;
}

export const LottieLoader: React.FC<LottieLoaderProps> = ({
  size = 'md',
  message,
  className = '',
  fullScreen = false,
}) => {
  const isFullScreen = fullScreen || size === 'fullscreen';

  const content = (
    <div className={`flex flex-col items-center justify-center gap-2.5 py-6 ${className}`}>
      <Loader2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400 animate-spin" />
      {message && (
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 text-center">
          {message}
        </p>
      )}
    </div>
  );

  if (isFullScreen) {
    return (
      <div className="min-h-[60vh] w-full flex items-center justify-center p-4">
        {content}
      </div>
    );
  }

  return content;
};

export default LottieLoader;
