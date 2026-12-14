import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Code2, Layers } from 'lucide-react';
import { ProfessionalIDE } from '../../components/practice/ProfessionalIDE';
import { PracticeLab } from '../../components/courses/PracticeLab';

export const PracticeLabPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const problemId = searchParams.get('problemId') || searchParams.get('challengeId') || undefined;
  const [mode, setMode] = useState<'ide' | 'classic'>('ide');

  return (
    <div className="space-y-4 text-slate-900 dark:text-zinc-100 max-w-6xl mx-auto pb-12">
      {/* Compact Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-zinc-800">
        <h1 className="font-heading font-bold text-xl text-slate-900 dark:text-white tracking-tight">
          Practice IDE
        </h1>

        <div className="flex items-center bg-slate-100 dark:bg-zinc-900 p-1 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode('ide')}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'ide'
                ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>IDE</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('classic')}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'classic'
                ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Sandbox</span>
          </button>
        </div>
      </div>

      {/* Main Professional IDE or Classic Sandbox */}
      {mode === 'ide' ? (
        <ProfessionalIDE initialProblemId={problemId} onBack={() => navigate('/dashboard')} />
      ) : (
        <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden h-[calc(100vh-200px)] min-h-180 p-2">
          <PracticeLab standalone={true} courseId="1" />
        </div>
      )}
    </div>
  );
};

export default PracticeLabPage;
