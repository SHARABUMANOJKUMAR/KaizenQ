import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Menu,
  Moon,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { parseTextCourse } from '@/utils/textCourseParser';
import { SAMPLE_TEXT_COURSE } from '@/data/sampleTextCourse';
import { TextCourseMarkdown } from '@/components/textCourses/TextCourseMarkdown';
import { textCourseService } from '@/services/textCourseService';
import { useAuth } from '@/contexts/AuthContext';

const IDLE_LANG_ALIASES: Record<string, string> = {
  py: 'python',
  python3: 'python',
  js: 'javascript',
  node: 'javascript',
  ts: 'typescript',
  'c++': 'cpp',
  cc: 'cpp',
  'c#': 'csharp',
  cs: 'csharp',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  rb: 'ruby',
  rs: 'rust',
  kt: 'kotlin',
  yml: 'yaml',
};

function normalizeIdleLanguage(lang: string): string {
  const clean = (lang || 'python').trim().toLowerCase();
  return IDLE_LANG_ALIASES[clean] || clean || 'python';
}

interface TextCourseViewerPageProps {
  rawText?: string;
}

export const TextCourseViewerPage: React.FC<TextCourseViewerPageProps> = ({
  rawText: propRawText,
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { courseId } = useParams<{ courseId?: string }>();
  const effectiveCourseId = courseId || 'demo';
  const [loadedRawText, setLoadedRawText] = useState<string>(propRawText || SAMPLE_TEXT_COURSE);
  const [loadingCourse, setLoadingCourse] = useState<boolean>(Boolean(courseId && courseId !== 'demo'));

  useEffect(() => {
    if (propRawText) {
      setLoadedRawText(propRawText);
      setLoadingCourse(false);
      return;
    }
    if (!courseId || courseId === 'demo') {
      setLoadedRawText(SAMPLE_TEXT_COURSE);
      setLoadingCourse(false);
      return;
    }
    let active = true;
    setLoadingCourse(true);
    textCourseService
      .getCourseById(courseId)
      .then((rec) => {
        if (active && rec?.rawText) {
          setLoadedRawText(rec.rawText);
        }
      })
      .finally(() => {
        if (active) setLoadingCourse(false);
      });
    return () => {
      active = false;
    };
  }, [courseId, propRawText]);

  const parsed = useMemo(() => parseTextCourse(loadedRawText), [loadedRawText]);

  const flatLessons = useMemo(
    () =>
      parsed.modules.flatMap((mod) =>
        mod.lessons.map((lesson) => ({
          ...lesson,
          moduleTitle: mod.title,
        }))
      ),
    [parsed]
  );

  const [activeLessonId, setActiveLessonId] = useState<string>(() => flatLessons[0]?.id || '');
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('kaizenq_text_viewer_theme');
      if (saved === 'dark' || saved === 'light') return saved === 'dark';
    } catch {
      // ignore
    }
    return typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : true;
  });
  const [fontSize, setFontSize] = useState<'sm' | 'base' | 'lg'>(() => {
    try {
      const saved = localStorage.getItem('kaizenq_text_viewer_fontsize');
      if (saved === 'sm' || saved === 'base' || saved === 'lg') return saved;
    } catch {
      // ignore
    }
    return 'base';
  });
  const [showLineNumbers, setShowLineNumbers] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('kaizenq_text_viewer_linenos');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [codeWrap, setCodeWrap] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kaizenq_text_viewer_codewrap') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('kaizenq_text_viewer_theme', isDark ? 'dark' : 'light');
      localStorage.setItem('kaizenq_text_viewer_fontsize', fontSize);
      localStorage.setItem('kaizenq_text_viewer_linenos', showLineNumbers ? '1' : '0');
      localStorage.setItem('kaizenq_text_viewer_codewrap', codeWrap ? '1' : '0');
    } catch {
      // ignore
    }
  }, [isDark, fontSize, showLineNumbers, codeWrap]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [settingsOpen]);

  useEffect(() => {
    let active = true;
    textCourseService.getProgress(user?.uid, effectiveCourseId).then((progress) => {
      if (!active || !progress) return;
      const map: Record<string, boolean> = {};
      for (const id of progress.completedLessonIds || []) {
        map[id] = true;
      }
      setCompletedIds(map);
      if (progress.lastLessonId && flatLessons.some((l) => l.id === progress.lastLessonId)) {
        setActiveLessonId(progress.lastLessonId);
      }
    });
    return () => {
      active = false;
    };
  }, [effectiveCourseId, user?.uid, flatLessons]);

  const currentIdx = Math.max(
    0,
    flatLessons.findIndex((l) => l.id === activeLessonId)
  );
  const activeLesson = flatLessons[currentIdx] || flatLessons[0];
  const completedCount = flatLessons.filter((l) => completedIds[l.id]).length;
  const progressPct = flatLessons.length > 0 ? Math.round((completedCount / flatLessons.length) * 100) : 0;

  const persistProgress = (nextMap: Record<string, boolean>, nextLessonId?: string) => {
    const completedLessonIds = Object.keys(nextMap).filter((k) => nextMap[k]);
    void textCourseService.saveProgress({
      userId: user?.uid,
      courseId: effectiveCourseId,
      completedLessonIds,
      lastLessonId: nextLessonId ?? activeLesson?.id,
    });
  };

  const selectLesson = (lessonId: string) => {
    if (!lessonId) return;
    setActiveLessonId(lessonId);
    persistProgress(completedIds, lessonId);
  };

  const toggleComplete = (id: string) => {
    setCompletedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      persistProgress(next, activeLesson?.id);
      return next;
    });
  };

  const handleTryInIdle = (code: string, language: string) => {
    navigate('/dashboard/practice-lab', {
      state: {
        code,
        language: normalizeIdleLanguage(language),
        fromTextCourse: courseId ? effectiveCourseId : undefined,
      },
    });
  };

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors ${
        isDark ? 'bg-[#070b14] text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Top Bar */}
      <header
        className={`h-14 px-3 sm:px-5 border-b flex items-center justify-between gap-3 sticky top-0 z-30 ${
          isDark ? 'bg-[#0b1120]/95 border-slate-800' : 'bg-white/95 border-slate-200'
        } backdrop-blur-md`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className={`lg:hidden p-2 rounded-lg border cursor-pointer ${
              isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-700'
            }`}
            aria-label="Toggle modules sidebar"
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => navigate(-1)}
            className={`p-2 rounded-lg border cursor-pointer ${
              isDark ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
            title="Go back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold truncate">{parsed.meta.title || 'Text Course'}</h1>
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <span>{parsed.meta.level || 'All Levels'}</span>
              <span>&bull;</span>
              <span>
                {completedCount}/{flatLessons.length} lessons ({progressPct}%)
              </span>
            </div>
          </div>
        </div>

        <div className="relative" ref={settingsRef}>
          <button
            type="button"
            onClick={() => setSettingsOpen((o) => !o)}
            aria-expanded={settingsOpen}
            aria-label="Viewer settings"
            className={`px-2.5 py-2 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              isDark
                ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                : 'border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Settings</span>
          </button>

          {settingsOpen && (
            <div
              role="dialog"
              aria-label="Reader settings"
              className={`absolute right-0 top-full mt-2 w-64 rounded-2xl border shadow-xl p-4 space-y-4 z-40 ${
                isDark
                  ? 'bg-[#0b1120] border-slate-800 text-slate-100'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              {/* Theme */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Theme</span>
                <button
                  type="button"
                  onClick={() => setIsDark((d) => !d)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-100'
                  }`}
                >
                  {isDark ? <Moon className="w-3.5 h-3.5 text-[#38bdf8]" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
                  <span>{isDark ? 'Dark' : 'Light'}</span>
                </button>
              </div>

              {/* Font Size */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold block">Font Size</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'sm', label: 'Small' },
                    { id: 'base', label: 'Medium' },
                    { id: 'lg', label: 'Large' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFontSize(opt.id)}
                      className={`py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        fontSize === opt.id
                          ? 'bg-[#0284c7] border-[#0284c7] text-white'
                          : isDark
                          ? 'border-slate-700 text-slate-300'
                          : 'border-slate-200 text-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Line Numbers */}
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-bold">Line Numbers</span>
                <input
                  type="checkbox"
                  checked={showLineNumbers}
                  onChange={(e) => setShowLineNumbers(e.target.checked)}
                  className="accent-[#0284c7] w-4 h-4 cursor-pointer"
                />
              </label>

              {/* Code Wrap */}
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-bold">Code Wrap</span>
                <input
                  type="checkbox"
                  checked={codeWrap}
                  onChange={(e) => setCodeWrap(e.target.checked)}
                  className="accent-[#0284c7] w-4 h-4 cursor-pointer"
                />
              </label>
            </div>
          )}
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-slate-950/60 lg:hidden"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 w-72 border-r flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } ${isDark ? 'bg-[#0b1120] border-slate-800' : 'bg-white border-slate-200'}`}
        >
          <div className="p-4 border-b border-inherit space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0284c7]">
                <BookOpen className="w-3.5 h-3.5" />
                Course Outline
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-1 rounded hover:bg-slate-800/40 cursor-pointer"
                aria-label="Close sidebar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#0284c7] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto p-3 space-y-4">
            {parsed.modules.map((mod) => (
              <div key={mod.id} className="space-y-1.5">
                <div className="px-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  {mod.title}
                </div>
                <div className="space-y-1">
                  {mod.lessons.map((lesson) => {
                    const isActive = activeLesson?.id === lesson.id;
                    const isDone = Boolean(completedIds[lesson.id]);
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => {
                          selectLesson(lesson.id);
                          setSidebarOpen(false);
                        }}
                        className={`w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#0284c7]/15 text-[#0284c7] font-semibold'
                            : isDark
                            ? 'text-slate-300 hover:bg-slate-800/60'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 opacity-40 shrink-0" />
                        )}
                        <span className="truncate">{lesson.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        {/* Lesson Content */}
        <main className="flex-1 min-w-0 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
            {loadingCourse ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Loading course content...
              </div>
            ) : activeLesson ? (
              <>
                <div className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-semibold text-[#0284c7]">{activeLesson.moduleTitle}</div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                      {activeLesson.title}
                    </h2>
                    <button
                      type="button"
                      onClick={() => toggleComplete(activeLesson.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                        completedIds[activeLesson.id]
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500'
                          : isDark
                          ? 'border-slate-700 hover:border-[#0284c7] text-slate-300'
                          : 'border-slate-300 hover:border-[#0284c7] text-slate-700'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{completedIds[activeLesson.id] ? 'Completed' : 'Mark Complete'}</span>
                    </button>
                  </div>
                </div>

                <TextCourseMarkdown
                  markdown={activeLesson.content}
                  isDark={isDark}
                  fontSize={fontSize}
                  showLineNumbers={showLineNumbers}
                  codeWrap={codeWrap}
                  onTryInIdle={handleTryInIdle}
                />

                {/* Previous / Next Navigation */}
                <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={currentIdx <= 0}
                    onClick={() => selectLesson(flatLessons[currentIdx - 1]?.id || '')}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                      isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>

                  <button
                    type="button"
                    disabled={currentIdx >= flatLessons.length - 1}
                    onClick={() => selectLesson(flatLessons[currentIdx + 1]?.id || '')}
                    className="px-4 py-2 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <span>Next Lesson</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-sm text-slate-400">
                No lessons found in this course.
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
