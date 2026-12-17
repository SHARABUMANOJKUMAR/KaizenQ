import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FilePlus2,
  HelpCircle,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  courseAiService,
  type CourseOutline,
  type LessonAction,
} from '@/services/courseAiService';
import { parseTextCourse } from '@/utils/textCourseParser';
import { TextCourseMarkdown } from '@/components/textCourses/TextCourseMarkdown';
import { textCourseService } from '@/services/textCourseService';

interface AICourseGeneratorModalProps {
  isOpen: boolean;
  userId?: string;
  onClose: () => void;
  onSavedDraft: () => Promise<void>;
}

type Stage = 'form' | 'outline' | 'generating' | 'review';

interface GeneratedLessonState {
  id: string;
  moduleId: string;
  moduleTitle: string;
  title: string;
  summary: string;
  markdown: string;
  status: 'pending' | 'loading' | 'done' | 'error';
  error?: string;
}

export const AICourseGeneratorModal: React.FC<AICourseGeneratorModalProps> = ({
  isOpen,
  userId,
  onClose,
  onSavedDraft,
}) => {
  const [stage, setStage] = useState<Stage>('form');

  // Stage 1: Form
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState('Beginner');
  const [language, setLanguage] = useState('Python');
  const [lessonCount, setLessonCount] = useState(5);
  const [notes, setNotes] = useState('');
  const [loadingOutline, setLoadingOutline] = useState(false);
  const [remainingToday, setRemainingToday] = useState<number | null>(null);

  // Stage 2: Editable Outline
  const [outline, setOutline] = useState<CourseOutline | null>(null);

  // Stage 3 & 4: Sequential Generation + Review
  const [lessons, setLessons] = useState<GeneratedLessonState[]>([]);
  const [activeLessonId, setActiveLessonId] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<LessonAction | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);

  const activeLesson = useMemo(
    () => lessons.find((l) => l.id === activeLessonId) || lessons[0] || null,
    [lessons, activeLessonId]
  );

  // Compile current lessons into .txt Markdown format
  const compiledRawText = useMemo(() => {
    if (!outline) return '';
    const lines: string[] = [
      '---',
      `title: ${outline.title || topic || 'AI Course'}`,
      `description: ${outline.description || ''}`,
      `level: ${level}`,
      'thumbnail: ',
      '---',
      '',
    ];

    for (const mod of outline.modules) {
      lines.push(`# ${mod.title}`);
      lines.push('');
      const modLessons = lessons.filter((l) => l.moduleId === mod.id);
      for (const les of modLessons) {
        lines.push(`## ${les.title}`);
        lines.push(les.markdown || 'Content pending.');
        lines.push('');
      }
    }

    return lines.join('\n');
  }, [outline, lessons, topic, level]);

  const validation = useMemo(() => parseTextCourse(compiledRawText), [compiledRawText]);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setStage('form');
    setOutline(null);
    setLessons([]);
    setActiveLessonId('');
    onClose();
  };

  const handleGenerateOutline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      toast.error('Please enter a course topic.');
      return;
    }

    setLoadingOutline(true);
    try {
      const res = await courseAiService.generateOutline({
        topic: topic.trim(),
        level,
        language,
        lessonCount,
        notes: notes.trim(),
      });
      setOutline(res.outline);
      if (typeof res.remainingToday === 'number') {
        setRemainingToday(res.remainingToday);
      }
      setStage('outline');
      toast.success('Outline generated! Review and edit before generating lessons.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to generate outline.');
    } finally {
      setLoadingOutline(false);
    }
  };

  const updateModuleTitle = (modId: string, newTitle: string) => {
    if (!outline) return;
    setOutline({
      ...outline,
      modules: outline.modules.map((m) => (m.id === modId ? { ...m, title: newTitle } : m)),
    });
  };

  const updateLessonTitle = (modId: string, lessonId: string, newTitle: string) => {
    if (!outline) return;
    setOutline({
      ...outline,
      modules: outline.modules.map((m) =>
        m.id === modId
          ? {
              ...m,
              lessons: m.lessons.map((l) =>
                l.id === lessonId ? { ...l, title: newTitle } : l
              ),
            }
          : m
      ),
    });
  };

  const addLessonToModule = (modId: string) => {
    if (!outline) return;
    setOutline({
      ...outline,
      modules: outline.modules.map((m) =>
        m.id === modId
          ? {
              ...m,
              lessons: [
                ...m.lessons,
                {
                  id: `l_custom_${Date.now()}`,
                  title: 'New Lesson',
                  summary: '',
                },
              ],
            }
          : m
      ),
    });
  };

  const removeLessonFromModule = (modId: string, lessonId: string) => {
    if (!outline) return;
    setOutline({
      ...outline,
      modules: outline.modules.map((m) =>
        m.id === modId
          ? { ...m, lessons: m.lessons.filter((l) => l.id !== lessonId) }
          : m
      ),
    });
  };

  const moveLessonInModule = (modId: string, idx: number, dir: -1 | 1) => {
    if (!outline) return;
    setOutline({
      ...outline,
      modules: outline.modules.map((m) => {
        if (m.id !== modId) return m;
        const target = idx + dir;
        if (target < 0 || target >= m.lessons.length) return m;
        const next = [...m.lessons];
        const [item] = next.splice(idx, 1);
        next.splice(target, 0, item);
        return { ...m, lessons: next };
      }),
    });
  };

  // Stage 3: Sequential generation one lesson at a time
  const handleApproveAndGenerate = async () => {
    if (!outline) return;
    const flat: GeneratedLessonState[] = outline.modules.flatMap((mod) =>
      mod.lessons.map((les) => ({
        id: les.id,
        moduleId: mod.id,
        moduleTitle: mod.title,
        title: les.title,
        summary: les.summary,
        markdown: '',
        status: 'pending',
      }))
    );

    if (flat.length === 0) {
      toast.error('Add at least one lesson before generating.');
      return;
    }

    setLessons(flat);
    setActiveLessonId(flat[0].id);
    setStage('generating');

    for (let i = 0; i < flat.length; i++) {
      const target = flat[i];
      setLessons((prev) =>
        prev.map((item) =>
          item.id === target.id ? { ...item, status: 'loading', error: undefined } : item
        )
      );

      try {
        const res = await courseAiService.generateLesson({
          topic: outline.title || topic,
          level,
          language,
          moduleTitle: target.moduleTitle,
          lessonTitle: target.title,
          lessonSummary: target.summary,
          notes,
          action: 'generate',
        });
        if (typeof res.remainingToday === 'number') {
          setRemainingToday(res.remainingToday);
        }
        setLessons((prev) =>
          prev.map((item) =>
            item.id === target.id
              ? { ...item, status: 'done', markdown: res.markdown }
              : item
          )
        );
      } catch (err: any) {
        setLessons((prev) =>
          prev.map((item) =>
            item.id === target.id
              ? {
                  ...item,
                  status: 'error',
                  error: err?.message || 'Generation failed',
                }
              : item
          )
        );
      }
    }

    setStage('review');
  };

  const handleLessonAction = async (lesson: GeneratedLessonState, action: LessonAction) => {
    setActionLoading(action);
    try {
      const res = await courseAiService.generateLesson({
        topic: outline?.title || topic,
        level,
        language,
        moduleTitle: lesson.moduleTitle,
        lessonTitle: lesson.title,
        lessonSummary: lesson.summary,
        notes,
        action,
        existingMarkdown: lesson.markdown,
      });
      if (typeof res.remainingToday === 'number') {
        setRemainingToday(res.remainingToday);
      }
      setLessons((prev) =>
        prev.map((item) =>
          item.id === lesson.id
            ? { ...item, status: 'done', markdown: res.markdown, error: undefined }
            : item
        )
      );
      toast.success(`Updated "${lesson.title}" (${action.replace('_', ' ')}).`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update lesson.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleSaveAsDraft = async () => {
    if (!validation.isValid) {
      toast.error('Please resolve the course title/heading errors before saving.');
      return;
    }

    setSavingDraft(true);
    try {
      await textCourseService.saveCourse({
        rawText: compiledRawText,
        status: 'Draft',
        createdBy: userId,
      });
      await onSavedDraft();
      toast.success('AI course saved as Draft. Review and publish whenever ready.');
      resetAndClose();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save draft.');
    } finally {
      setSavingDraft(false);
    }
  };

  const doneCount = lessons.filter((l) => l.status === 'done').length;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-course-gen-title"
    >
      <div className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0284c7]/15 text-[#0284c7] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 id="ai-course-gen-title" className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Generate Course with AI
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Always saved as a Draft — never auto-published.
                {remainingToday !== null && ` · ${remainingToday} AI calls left today`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close AI generator"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {stage === 'form' && (
            <form id="ai-outline-form" onSubmit={handleGenerateOutline} className="space-y-4 max-w-2xl mx-auto">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Topic *
                </label>
                <input
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Python Functions & Recursion"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-[#0284c7]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Level
                  </label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Programming Language
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="Python">Python</option>
                    <option value="JavaScript">JavaScript</option>
                    <option value="TypeScript">TypeScript</option>
                    <option value="Java">Java</option>
                    <option value="C++">C++</option>
                    <option value="SQL">SQL</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Lesson Count (3–15)
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={15}
                    value={lessonCount}
                    onChange={(e) => setLessonCount(Math.min(15, Math.max(3, Number(e.target.value) || 3)))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Optional Notes for AI
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Target audience, key projects, or specific concepts to emphasize..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-[#0284c7]"
                />
              </div>
            </form>
          )}

          {stage === 'outline' && outline && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Course Title</label>
                  <input
                    type="text"
                    value={outline.title}
                    onChange={(e) => setOutline({ ...outline, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Description</label>
                  <input
                    type="text"
                    value={outline.description}
                    onChange={(e) => setOutline({ ...outline, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-3">
                {outline.modules.map((mod) => (
                  <div
                    key={mod.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 bg-slate-50/60 dark:bg-slate-950/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={mod.title}
                        onChange={(e) => updateModuleTitle(mod.id, e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-extrabold"
                      />
                      <button
                        type="button"
                        onClick={() => addLessonToModule(mod.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#0284c7]" />
                        <span>Add Lesson</span>
                      </button>
                    </div>

                    <div className="space-y-1.5 pl-2">
                      {mod.lessons.map((les, idx) => (
                        <div key={les.id} className="flex items-center gap-2">
                          <span className="text-[11px] font-mono text-slate-400 w-5">{idx + 1}.</span>
                          <input
                            type="text"
                            value={les.title}
                            onChange={(e) => updateLessonTitle(mod.id, les.id, e.target.value)}
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => moveLessonInModule(mod.id, idx, -1)}
                            disabled={idx === 0}
                            className="p-1 rounded border border-slate-200 dark:border-slate-800 disabled:opacity-30 cursor-pointer"
                            title="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveLessonInModule(mod.id, idx, 1)}
                            disabled={idx === mod.lessons.length - 1}
                            className="p-1 rounded border border-slate-200 dark:border-slate-800 disabled:opacity-30 cursor-pointer"
                            title="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeLessonFromModule(mod.id, les.id)}
                            className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="Remove lesson"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {stage === 'generating' && (
            <div className="max-w-xl mx-auto py-6 space-y-4">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Generating lessons one by one...</span>
                <span className="text-[#0284c7]">
                  {doneCount} / {lessons.length} complete
                </span>
              </div>

              <div className="space-y-2">
                {lessons.map((les, idx) => (
                  <div
                    key={les.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold block truncate">
                        {idx + 1}. {les.title}
                      </span>
                      <span className="text-slate-400">{les.moduleTitle}</span>
                    </div>
                    <div>
                      {les.status === 'loading' && (
                        <Loader2 className="w-4 h-4 animate-spin text-[#0284c7]" />
                      )}
                      {les.status === 'done' && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      )}
                      {les.status === 'error' && (
                        <span className="text-rose-500 font-bold">Error</span>
                      )}
                      {les.status === 'pending' && (
                        <span className="text-slate-400">Queued</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {stage === 'review' && activeLesson && (
            <div className="space-y-4">
              {/* Lesson Selector Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {lessons.map((les, idx) => (
                  <button
                    key={les.id}
                    type="button"
                    onClick={() => setActiveLessonId(les.id)}
                    className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 ${
                      activeLesson.id === les.id
                        ? 'bg-[#0284c7] border-[#0284c7] text-white'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span>
                      {idx + 1}. {les.title}
                    </span>
                    {les.status === 'error' && <AlertTriangle className="w-3 h-3 text-amber-300" />}
                  </button>
                ))}
              </div>

              {/* Per-Lesson AI Actions */}
              <div className="flex flex-wrap items-center gap-2">
                {([
                  { action: 'regenerate', label: 'Regenerate', icon: RefreshCw },
                  { action: 'simplify', label: 'Simplify', icon: Wand2 },
                  { action: 'add_example', label: 'Add example', icon: FilePlus2 },
                  { action: 'add_quiz', label: 'Add quiz', icon: HelpCircle },
                ] as const).map(({ action, label, icon: Icon }) => (
                  <button
                    key={action}
                    type="button"
                    disabled={actionLoading !== null}
                    onClick={() => handleLessonAction(activeLesson, action)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-[#0284c7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {actionLoading === action ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0284c7]" />
                    ) : (
                      <Icon className="w-3.5 h-3.5 text-[#0284c7]" />
                    )}
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {activeLesson.error && (
                <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-500">
                  {activeLesson.error} — click <strong>Regenerate</strong> to retry this lesson.
                </div>
              )}

              {/* Split Editor + Live Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <textarea
                  value={activeLesson.markdown}
                  onChange={(e) =>
                    setLessons((prev) =>
                      prev.map((item) =>
                        item.id === activeLesson.id
                          ? { ...item, markdown: e.target.value }
                          : item
                      )
                    )
                  }
                  spellCheck={false}
                  className="w-full h-80 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono text-xs leading-6 focus:outline-none focus:border-[#0284c7] resize-none"
                />
                <div className="h-80 overflow-y-auto p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                  <TextCourseMarkdown
                    markdown={activeLesson.markdown}
                    isDark={document.documentElement.classList.contains('dark')}
                  />
                </div>
              </div>

              {!validation.isValid && (
                <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-600 dark:text-amber-300 space-y-1">
                  {validation.issues.map((issue, idx) => (
                    <div key={idx}>
                      Line {issue.line}: {issue.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={resetAndClose}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {stage === 'form' && (
              <button
                type="submit"
                form="ai-outline-form"
                disabled={loadingOutline}
                className="px-4 py-2 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {loadingOutline ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>Generate Outline</span>
              </button>
            )}

            {stage === 'outline' && (
              <>
                <button
                  type="button"
                  onClick={() => setStage('form')}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleApproveAndGenerate}
                  className="px-4 py-2 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Approve & Generate Lessons</span>
                </button>
              </>
            )}

            {stage === 'review' && (
              <button
                type="button"
                disabled={savingDraft}
                onClick={handleSaveAsDraft}
                className="px-4 py-2 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {savingDraft ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Save as Draft</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
