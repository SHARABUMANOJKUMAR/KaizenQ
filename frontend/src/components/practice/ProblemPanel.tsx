import React, { useState } from 'react';
import {
  BookOpen,
  Lightbulb,
  History,
  PanelLeftClose,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  Code2,
  ChevronRight,
} from 'lucide-react';
import type { Challenge, Attempt } from '../../services/practice/practiceEngine';

export type ProblemTab = 'description' | 'hints' | 'submissions';

interface ProblemPanelProps {
  challenge: Challenge;
  isDark: boolean;
  activeTab: ProblemTab;
  onTabChange: (tab: ProblemTab) => void;
  submissions: Attempt[];
  onCollapse?: () => void;
  onLoadSubmissionCode?: (code: string, language: string) => void;
}

const DIFFICULTY_STYLES: Record<string, { dark: string; light: string }> = {
  Easy: {
    dark: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    light: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  Medium: {
    dark: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    light: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  Hard: {
    dark: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    light: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export const ProblemPanel: React.FC<ProblemPanelProps> = ({
  challenge,
  isDark,
  activeTab,
  onTabChange,
  submissions,
  onCollapse,
  onLoadSubmissionCode,
}) => {
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});

  const diffStyle = DIFFICULTY_STYLES[challenge.difficulty] || DIFFICULTY_STYLES.Easy;
  const publicExamples = challenge.testCases.filter((tc) => !tc.isPrivate);

  const toggleHint = (idx: number) => {
    setRevealedHints((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <section
      aria-label="Problem Details"
      className={`h-full flex flex-col min-w-0 overflow-hidden select-text ${
        isDark ? 'bg-[#0f172a] text-slate-200' : 'bg-white text-slate-800'
      }`}
    >
      {/* Panel Tabs Header */}
      <div
        className={`h-10 px-2.5 flex items-center justify-between gap-2 border-b shrink-0 ${
          isDark ? 'bg-[#0b1120] border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div role="tablist" aria-label="Problem sections" className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'description', label: 'Description', icon: BookOpen },
              { id: 'hints', label: `Hints (${challenge.hints.length})`, icon: Lightbulb },
              { id: 'submissions', label: `Submissions (${submissions.length})`, icon: History },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#0284c7] ${
                  isActive
                    ? isDark
                      ? 'bg-[#0284c7]/20 text-[#38bdf8]'
                      : 'bg-sky-50 text-[#0284c7]'
                    : isDark
                    ? 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0284c7] ${
              isDark ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/70'
            }`}
            title="Collapse Problem Panel"
            aria-label="Collapse Problem Panel"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Panel Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
        {activeTab === 'description' && (
          <>
            {/* Title & Badges */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    isDark ? diffStyle.dark : diffStyle.light
                  }`}
                >
                  {challenge.difficulty}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                    isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {challenge.topic}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  {challenge.estimatedTime}
                </span>
              </div>

              <h2 className={`text-lg font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {challenge.title}
              </h2>
            </div>

            {/* Problem Statement */}
            <div className="space-y-2.5 text-sm leading-relaxed">
              <p className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                {challenge.explanation}
              </p>

              <div
                className={`rounded-xl p-3 border text-xs space-y-1.5 ${
                  isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div>
                  <span className="font-bold text-[#0284c7]">Input Format: </span>
                  <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{challenge.inputFormat}</span>
                </div>
                <div>
                  <span className="font-bold text-[#0284c7]">Output Format: </span>
                  <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{challenge.outputFormat}</span>
                </div>
              </div>

              {challenge.learningObjectives.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <h3 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Objectives
                  </h3>
                  <ul className="space-y-1 text-xs list-disc pl-4">
                    {challenge.learningObjectives.map((obj, i) => (
                      <li key={i} className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                        {obj}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Examples */}
            <div className="space-y-3">
              <h3 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Examples
              </h3>

              <div
                className={`rounded-xl p-3.5 border font-mono text-xs space-y-2 ${
                  isDark ? 'bg-[#0b1120] border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className={`font-sans text-[11px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Example 1
                </div>
                <div>
                  <span className="font-bold text-[#0284c7]">Input: </span>
                  <span className="whitespace-pre-wrap break-all">{challenge.sampleInput}</span>
                </div>
                <div>
                  <span className="font-bold text-emerald-500">Output: </span>
                  <span className="whitespace-pre-wrap break-all">{challenge.sampleOutput}</span>
                </div>
              </div>

              {publicExamples.slice(0, 2).map((tc, idx) => (
                <div
                  key={tc.id}
                  className={`rounded-xl p-3.5 border font-mono text-xs space-y-1.5 ${
                    isDark ? 'bg-[#0b1120] border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className={`font-sans text-[11px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Sample Case {idx + 2}
                  </div>
                  <div>
                    <span className="font-bold text-[#0284c7]">Input: </span>
                    <span className="whitespace-pre-wrap break-all">{tc.input}</span>
                  </div>
                  <div>
                    <span className="font-bold text-emerald-500">Output: </span>
                    <span className="whitespace-pre-wrap break-all">{tc.expectedOutput}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Constraints */}
            <div className="space-y-2">
              <h3 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Constraints
              </h3>
              <ul className="space-y-1.5">
                {challenge.constraints.map((c, idx) => (
                  <li
                    key={idx}
                    className={`px-3 py-1.5 rounded-lg font-mono text-xs border ${
                      isDark ? 'bg-slate-900/60 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}

        {activeTab === 'hints' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Problem Hints</h3>
              <button
                type="button"
                onClick={() => {
                  const all: Record<number, boolean> = {};
                  challenge.hints.forEach((_, idx) => {
                    all[idx] = true;
                  });
                  setRevealedHints(all);
                }}
                className="text-xs font-semibold text-[#0284c7] hover:underline cursor-pointer"
              >
                Reveal all
              </button>
            </div>

            {challenge.hints.length === 0 ? (
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                No hints available for this problem.
              </p>
            ) : (
              challenge.hints.map((hint, idx) => {
                const isRevealed = Boolean(revealedHints[idx]);
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border overflow-hidden ${
                      isDark ? 'bg-[#0b1120] border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleHint(idx)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold cursor-pointer text-left"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                        Hint {idx + 1}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#0284c7]">
                        <Eye className="w-3 h-3" />
                        {isRevealed ? 'Hide' : 'Show'}
                      </span>
                    </button>
                    {isRevealed && (
                      <div
                        className={`px-3.5 pb-3 pt-1 text-xs leading-relaxed border-t ${
                          isDark ? 'border-slate-800 text-slate-300' : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        {hint}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'submissions' && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold">Submission History</h3>
            {submissions.length === 0 ? (
              <div
                className={`rounded-xl border p-6 text-center space-y-2 ${
                  isDark ? 'bg-[#0b1120] border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                <History className="w-6 h-6 mx-auto opacity-50" />
                <p className="text-xs">No submissions yet. Click Submit when you are ready!</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {submissions.map((sub) => {
                  const passed = sub.result === 'Passed';
                  return (
                    <div
                      key={sub.id}
                      className={`rounded-xl border p-3 space-y-2 ${
                        isDark ? 'bg-[#0b1120] border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                            passed ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                          {sub.result}
                        </span>
                        <span className={`text-[11px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          {sub.passedCount}/{sub.totalCount} cases • {sub.runTimeMs}ms
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                          {sub.language} • {new Date(sub.timestamp).toLocaleString()}
                        </span>
                        {onLoadSubmissionCode && (
                          <button
                            type="button"
                            onClick={() => onLoadSubmissionCode(sub.code, sub.language)}
                            className="inline-flex items-center gap-1 font-semibold text-[#0284c7] hover:underline cursor-pointer"
                          >
                            <Code2 className="w-3 h-3" />
                            Load
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
