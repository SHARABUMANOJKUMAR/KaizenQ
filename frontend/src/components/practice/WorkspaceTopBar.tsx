import React from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sun,
  Moon,
  PanelLeftOpen,
  Square,
  Loader2,
  User,
  Code2,
  BookOpenCheck,
  Wand2,
  Search,
  Check,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { LanguageLogo } from './LanguageLogo';
import { SUPPORTED_LANGUAGES } from '../../services/compiler/compilerService';

export type WorkspaceMode = 'problem' | 'free';

interface WorkspaceTopBarProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onBack?: () => void;
  mode: WorkspaceMode;
  onModeChange: (mode: WorkspaceMode) => void;
  problemTitle?: string;
  problemIndex?: number;
  problemCount?: number;
  onPrevProblem?: () => void;
  onNextProblem?: () => void;
  isProblemCollapsed?: boolean;
  onExpandProblem?: () => void;
  elapsedSeconds: number;
  timerRunning: boolean;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  isRunning: boolean;
  isSubmitting: boolean;
  onRun: () => void;
  onStop: () => void;
  onSubmit: () => void;
  userName?: string;
  userPhotoUrl?: string | null;
  currentLanguage: string;
  autoDetect: boolean;
  detectionUncertain?: boolean;
  onSelectAutoDetect: () => void;
  onSelectLanguage: (langKey: string) => void;
}

function formatTimer(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const WorkspaceTopBar: React.FC<WorkspaceTopBarProps> = ({
  isDark,
  onToggleTheme,
  onBack,
  mode,
  onModeChange,
  problemTitle,
  problemIndex = 0,
  problemCount = 0,
  onPrevProblem,
  onNextProblem,
  isProblemCollapsed = false,
  onExpandProblem,
  elapsedSeconds,
  timerRunning,
  onToggleTimer,
  onResetTimer,
  isRunning,
  isSubmitting,
  onRun,
  onStop,
  onSubmit,
  userName,
  userPhotoUrl,
  currentLanguage,
  autoDetect,
  detectionUncertain = false,
  onSelectAutoDetect,
  onSelectLanguage,
}) => {
  const [langOpen, setLangOpen] = React.useState(false);
  const [langSearch, setLangSearch] = React.useState('');
  const langRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, []);

  const allLanguages = React.useMemo(() => Object.values(SUPPORTED_LANGUAGES), []);
  const filteredLanguages = React.useMemo(() => {
    const q = langSearch.trim().toLowerCase();
    if (!q) return allLanguages;
    return allLanguages.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.key.toLowerCase().includes(q) ||
        l.version.toLowerCase().includes(q)
    );
  }, [allLanguages, langSearch]);

  const currentLangObj = SUPPORTED_LANGUAGES[currentLanguage] || SUPPORTED_LANGUAGES.python;
  const iconBtn = `h-8 w-8 rounded-lg border inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0284c7] ${
    isDark
      ? 'border-slate-700/80 bg-slate-800/70 hover:bg-slate-700 text-slate-300 hover:text-white'
      : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-950'
  }`;

  return (
    <header
      className={`h-13 px-2.5 sm:px-4 flex items-center justify-between gap-2 border-b shrink-0 z-30 ${
        isDark ? 'bg-[#0b1120] border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
      }`}
    >
      {/* Left: Back + Brand + Mode Switcher + Problem Navigation */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className={iconBtn}
            title="Back to Dashboard"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          <BrandLogo size="sm" layout="icon" showSubtitle={false} />
        </div>

        {/* Mode Toggle: Practice Problem vs Free Practice */}
        <div
          role="group"
          aria-label="Workspace mode"
          className={`hidden sm:inline-flex items-center p-0.5 rounded-lg border text-[11px] font-semibold shrink-0 ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => onModeChange('problem')}
            className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'problem'
                ? 'bg-[#0284c7] text-white shadow-xs'
                : isDark
                ? 'text-slate-400 hover:text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpenCheck className="w-3.5 h-3.5" />
            <span>Practice Problem</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange('free')}
            className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'free'
                ? 'bg-[#0284c7] text-white shadow-xs'
                : isDark
                ? 'text-slate-400 hover:text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Free Practice</span>
          </button>
        </div>

        {/* Problem Title + Prev/Next (Practice Problem Mode) */}
        {mode === 'problem' && (
          <div className="flex items-center gap-1 min-w-0">
            {isProblemCollapsed && onExpandProblem && (
              <button
                type="button"
                onClick={onExpandProblem}
                className={iconBtn}
                title="Show Problem Panel"
                aria-label="Show Problem Panel"
              >
                <PanelLeftOpen className="w-4 h-4 text-[#0284c7]" />
              </button>
            )}

            <div
              className={`flex items-center rounded-lg border overflow-hidden ${
                isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={onPrevProblem}
                disabled={problemCount <= 1}
                className={`h-8 w-7 inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
                  isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-200 text-slate-700'
                }`}
                title="Previous Problem"
                aria-label="Previous Problem"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span
                className="px-2.5 text-xs font-semibold truncate max-w-[130px] sm:max-w-[220px] md:max-w-[280px]"
                title={problemTitle}
              >
                {problemCount > 0 ? `${problemIndex + 1}. ` : ''}
                {problemTitle || 'Practice Problem'}
              </span>
              <button
                type="button"
                onClick={onNextProblem}
                disabled={problemCount <= 1}
                className={`h-8 w-7 inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
                  isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-200 text-slate-700'
                }`}
                title="Next Problem"
                aria-label="Next Problem"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Center: Run / Stop / Submit + Timer */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {isRunning ? (
          <button
            type="button"
            onClick={onStop}
            className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0284c7]"
            title="Stop execution"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>Stop</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onRun}
            disabled={isSubmitting}
            className={`h-8 px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#0284c7] ${
              isDark
                ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100'
                : 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-900'
            }`}
            title="Run Code (Ctrl + Enter)"
          >
            <Play className="w-3.5 h-3.5 text-[#0284c7] fill-current" />
            <span>Run</span>
          </button>
        )}

        {mode === 'problem' && (
          <button
            type="button"
            onClick={onSubmit}
            disabled={isRunning || isSubmitting}
            className="h-8 px-3 sm:px-3.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284c7]"
            title="Submit Solution (Ctrl + Shift + Enter)"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>{isSubmitting ? 'Judging...' : 'Submit'}</span>
          </button>
        )}

        {/* Timer (Practice Problem Mode only) */}
        {mode === 'problem' && (
          <div
            className={`hidden md:inline-flex items-center gap-1 h-8 px-2 rounded-lg border font-mono text-xs ${
              isDark ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
            title="Practice Problem Timer"
          >
            <Clock className="w-3.5 h-3.5 text-[#0284c7]" />
            <span className="tabular-nums">{formatTimer(elapsedSeconds)}</span>
            <button
              type="button"
              onClick={onToggleTimer}
              className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
              title={timerRunning ? 'Pause timer' : 'Resume timer'}
              aria-label={timerRunning ? 'Pause timer' : 'Resume timer'}
            >
              {timerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={onResetTimer}
              className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
              title="Reset timer"
              aria-label="Reset timer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Right: Language Selector + Mode Toggle (Mobile) + Theme Toggle + Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Language Selector ("Auto Detect" + all 31 backend-supported languages) */}
        <div ref={langRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setLangOpen((o) => !o);
              setLangSearch('');
            }}
            className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0284c7] ${
              detectionUncertain && autoDetect
                ? isDark
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                  : 'border-amber-400 bg-amber-50 text-amber-800'
                : isDark
                ? 'border-slate-700 bg-slate-900 hover:border-[#0284c7] text-slate-100'
                : 'border-slate-200 bg-slate-50 hover:border-[#0284c7] text-slate-800'
            }`}
            title={
              autoDetect
                ? `Auto Detect active (${currentLangObj.name})`
                : `Locked to ${currentLangObj.name}`
            }
          >
            <LanguageLogo langKey={currentLangObj.key} size="sm" />
            {autoDetect && <Wand2 className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />}
            <span className="max-w-[115px] truncate">
              {autoDetect ? `Auto: ${currentLangObj.name}` : currentLangObj.name}
            </span>
            <ChevronDown className="w-3.5 h-3.5 opacity-60 shrink-0" />
          </button>

          {langOpen && (
            <div
              className={`fixed left-3 right-3 top-14 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-1.5 sm:w-72 rounded-xl border shadow-2xl z-50 overflow-hidden ${
                isDark
                  ? 'bg-[#0f172a] border-slate-700 text-slate-100'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="p-2 border-b border-inherit space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectAutoDetect();
                    setLangOpen(false);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg text-left text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                    autoDetect
                      ? 'bg-[#0284c7] text-white'
                      : isDark
                      ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Auto Detect (Recommended)</span>
                  </span>
                  {autoDetect && <Check className="w-3.5 h-3.5" />}
                </button>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={langSearch}
                    onChange={(e) => setLangSearch(e.target.value)}
                    placeholder={`Search ${allLanguages.length} languages...`}
                    autoFocus
                    className={`w-full h-8 pl-8 pr-2.5 rounded-lg text-xs border focus:outline-none focus:border-[#0284c7] ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
                {filteredLanguages.map((lang) => {
                  const selected = !autoDetect && lang.key === currentLanguage;
                  return (
                    <button
                      key={lang.key}
                      type="button"
                      onClick={() => {
                        onSelectLanguage(lang.key);
                        setLangOpen(false);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0284c7]/20 text-[#0284c7] font-semibold'
                          : isDark
                          ? 'hover:bg-slate-800 text-slate-200'
                          : 'hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <LanguageLogo langKey={lang.key} size="md" />
                        <span className="truncate">{lang.name}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 shrink-0 text-[10px] opacity-65">
                        <span>{lang.version}</span>
                        {selected && <Check className="w-3 h-3 text-[#0284c7]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onModeChange(mode === 'problem' ? 'free' : 'problem')}
          className={`sm:hidden h-8 px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
            isDark ? 'border-slate-700 bg-slate-800 text-slate-200' : 'border-slate-200 bg-slate-100 text-slate-800'
          }`}
          title="Switch Practice Mode"
        >
          {mode === 'problem' ? <Code2 className="w-3.5 h-3.5 text-[#0284c7]" /> : <BookOpenCheck className="w-3.5 h-3.5 text-[#0284c7]" />}
          <span>{mode === 'problem' ? 'Free' : 'Problem'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className={iconBtn}
          title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
          aria-label={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <div
          className={`h-8 pl-1 pr-2 rounded-lg border hidden sm:inline-flex items-center gap-1.5 text-xs font-medium ${
            isDark ? 'border-slate-800 bg-slate-900 text-slate-200' : 'border-slate-200 bg-slate-50 text-slate-700'
          }`}
          title={userName || 'Student Profile'}
        >
          {userPhotoUrl ? (
            <img src={userPhotoUrl} alt={userName || 'User'} className="w-6 h-6 rounded-md object-cover" />
          ) : (
            <span className="w-6 h-6 rounded-md bg-[#0284c7]/20 text-[#0284c7] inline-flex items-center justify-center">
              <User className="w-3.5 h-3.5" />
            </span>
          )}
          <span className="max-w-[90px] truncate hidden lg:inline">{userName || 'Student'}</span>
        </div>
      </div>
    </header>
  );
};
