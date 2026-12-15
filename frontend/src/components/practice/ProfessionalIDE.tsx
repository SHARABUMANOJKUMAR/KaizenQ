import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Editor from '@monaco-editor/react';
import {
  Play,
  Square,
  Plus,
  Trash2,
  Copy,
  Check,
  Sun,
  Moon,
  Terminal as TerminalIcon,
  FileCode2,
  FolderOpen,
  PanelLeft,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  RotateCcw,
  X,
  Clock,
  Cpu,
  Zap,
  Wand2,
  FileOutput,
  Keyboard,
  Search,
  ChevronRight,
  GitBranch,
  Repeat,
  AlertTriangle,
  Maximize2,
  Minimize2,
  HelpCircle,
  CheckCircle2,
  Sparkles,
  Loader2,
  MoreVertical,
  Save,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandLogo } from '../common/BrandLogo';
import {
  compileAndExecute,
  detectLanguage,
  SUPPORTED_LANGUAGES,
  type CompilationResult,
  type DetectedLanguage,
} from '../../services/compiler/compilerService';
import { generateCodeFlowSteps, type CodeFlowKind } from '../../utils/codeFlowGenerator';
import { setupCodeAssist, type CodeAssistMode } from '../../utils/setupCodeAssist';

interface WorkspaceFile {
  id: string;
  name: string;
  language: string;
  content: string;
}

interface TerminalEntry {
  id: string;
  cmd?: string;
  output: string;
  tone?: 'normal' | 'success' | 'error' | 'info';
}

interface ProfessionalIDEProps {
  initialProblemId?: string;
  onBack?: () => void;
  isAssessment?: boolean;
}

const STORAGE_KEY = 'kaizenq_antigravity_ide_files_v3';
const SCRATCH_CODE_KEY = 'kaizenq_ide_scratch_code_v1';
const SCRATCH_LANG_KEY = 'kaizenq_ide_scratch_lang_v1';
const ASSIST_MODE_KEY = 'kaizenq_ide_assist_mode_v1';
const THEME_KEY = 'kaizenq_ide_theme_v1';
const SIDEBAR_WIDTH_KEY = 'kaizenq_ide_sidebar_w_v1';
const BOTTOM_HEIGHT_KEY = 'kaizenq_ide_bottom_h_v1';
const ONBOARD_KEY = 'kaizenq_ide_onboarded_v1';

const EXT_TO_LANG: Record<string, string> = {
  py: 'python',
  js: 'javascript',
  ts: 'typescript',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  go: 'go',
  rs: 'rust',
  cs: 'csharp',
  php: 'php',
  rb: 'ruby',
  sh: 'bash',
  kt: 'kotlin',
  swift: 'swift',
  dart: 'dart',
  sql: 'sql',
  scala: 'scala',
  pl: 'perl',
  lua: 'lua',
  r: 'r',
  hs: 'haskell',
  ex: 'elixir',
  clj: 'clojure',
  groovy: 'groovy',
  ml: 'ocaml',
  pas: 'pascal',
  f90: 'fortran',
  asm: 'assembly',
  html: 'html',
  htm: 'html',
  css: 'css',
  jsx: 'react',
};

const LANG_TO_MONACO: Record<string, string> = {
  python: 'python',
  javascript: 'javascript',
  typescript: 'typescript',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  go: 'go',
  rust: 'rust',
  csharp: 'csharp',
  php: 'php',
  ruby: 'ruby',
  bash: 'shell',
  kotlin: 'kotlin',
  swift: 'swift',
  dart: 'dart',
  sql: 'sql',
  scala: 'scala',
  perl: 'perl',
  lua: 'lua',
  r: 'r',
  haskell: 'haskell',
  elixir: 'elixir',
  clojure: 'clojure',
  groovy: 'groovy',
  ocaml: 'ocaml',
  pascal: 'pascal',
  fortran: 'fortran',
  assembly: 'plaintext',
  html: 'html',
  css: 'css',
  react: 'javascript',
};

const LANG_LOGO_MAP: Record<string, { icon: string; short: string; bg: string }> = {
  python: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/python/python-original.svg', short: 'PY', bg: 'bg-sky-500/20 text-sky-300' },
  javascript: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/javascript/javascript-original.svg', short: 'JS', bg: 'bg-amber-500/20 text-amber-300' },
  typescript: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg', short: 'TS', bg: 'bg-blue-500/20 text-blue-300' },
  java: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/java/java-original.svg', short: 'JV', bg: 'bg-orange-500/20 text-orange-300' },
  c: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/c/c-original.svg', short: 'C', bg: 'bg-indigo-500/20 text-indigo-300' },
  cpp: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/cplusplus/cplusplus-original.svg', short: 'C++', bg: 'bg-blue-600/20 text-blue-300' },
  go: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/go/go-original-wordmark.svg', short: 'GO', bg: 'bg-cyan-500/20 text-cyan-300' },
  rust: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/rust/rust-original.svg', short: 'RS', bg: 'bg-orange-600/20 text-orange-300' },
  csharp: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/csharp/csharp-original.svg', short: 'C#', bg: 'bg-violet-500/20 text-violet-300' },
  php: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/php/php-original.svg', short: 'PHP', bg: 'bg-indigo-500/20 text-indigo-300' },
  ruby: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/ruby/ruby-original.svg', short: 'RB', bg: 'bg-rose-500/20 text-rose-300' },
  bash: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/bash/bash-original.svg', short: 'SH', bg: 'bg-emerald-500/20 text-emerald-300' },
  kotlin: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/kotlin/kotlin-original.svg', short: 'KT', bg: 'bg-purple-500/20 text-purple-300' },
  swift: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/swift/swift-original.svg', short: 'SW', bg: 'bg-orange-500/20 text-orange-300' },
  dart: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/dart/dart-original.svg', short: 'DT', bg: 'bg-teal-500/20 text-teal-300' },
  sql: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/sqlite/sqlite-original.svg', short: 'SQL', bg: 'bg-emerald-500/20 text-emerald-300' },
  scala: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/scala/scala-original.svg', short: 'SC', bg: 'bg-rose-500/20 text-rose-300' },
  perl: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/perl/perl-original.svg', short: 'PL', bg: 'bg-indigo-500/20 text-indigo-300' },
  lua: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/lua/lua-original.svg', short: 'LUA', bg: 'bg-blue-500/20 text-blue-300' },
  r: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/r/r-original.svg', short: 'R', bg: 'bg-sky-500/20 text-sky-300' },
  haskell: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/haskell/haskell-original.svg', short: 'HS', bg: 'bg-purple-500/20 text-purple-300' },
  elixir: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/elixir/elixir-original.svg', short: 'EX', bg: 'bg-violet-500/20 text-violet-300' },
  clojure: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/clojure/clojure-original.svg', short: 'CLJ', bg: 'bg-emerald-500/20 text-emerald-300' },
  groovy: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/groovy/groovy-original.svg', short: 'GV', bg: 'bg-cyan-500/20 text-cyan-300' },
  ocaml: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/ocaml/ocaml-original.svg', short: 'ML', bg: 'bg-amber-500/20 text-amber-300' },
  pascal: { icon: '', short: 'PAS', bg: 'bg-slate-500/25 text-slate-200' },
  fortran: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/fortran/fortran-original.svg', short: 'F90', bg: 'bg-indigo-500/20 text-indigo-300' },
  assembly: { icon: '', short: 'ASM', bg: 'bg-zinc-500/25 text-zinc-200' },
  html: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/html5/html5-original.svg', short: 'HTML', bg: 'bg-orange-500/20 text-orange-300' },
  css: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/css3/css3-original.svg', short: 'CSS', bg: 'bg-sky-500/20 text-sky-300' },
  react: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg', short: 'JSX', bg: 'bg-cyan-500/20 text-cyan-300' },
};

const LanguageLogo: React.FC<{ langKey: string; size?: 'sm' | 'md' }> = ({ langKey, size = 'sm' }) => {
  const [imgErr, setImgErr] = useState(false);
  const meta = LANG_LOGO_MAP[langKey] || {
    icon: '',
    short: langKey.slice(0, 3).toUpperCase(),
    bg: 'bg-sky-500/20 text-sky-300',
  };
  const dim = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  if (meta.icon && !imgErr) {
    return (
      <img
        src={meta.icon}
        alt={langKey}
        onError={() => setImgErr(true)}
        className={`${dim} object-contain shrink-0`}
      />
    );
  }
  return (
    <span className={`${dim} rounded text-[8px] font-black inline-flex items-center justify-center shrink-0 ${meta.bg}`}>
      {meta.short}
    </span>
  );
};

const getPlainLanguageErrorHint = (rawError: string): string => {
  const lower = rawError.toLowerCase();
  if (lower.includes('eoferror') || lower.includes('eof when reading a line') || lower.includes('nosuchelementexception')) {
    return 'Your program is waiting for user input (such as input() or Scanner). Type your input value below in the Output console (or in the Input tab) and press Enter.';
  }
  if (lower.includes('syntaxerror') || lower.includes('expected') || lower.includes('unexpected token')) {
    return 'Check for a missing colon (:), semicolon (;), quote, or unclosed bracket/parenthesis near the highlighted line.';
  }
  if (lower.includes('indentationerror') || lower.includes('unexpected indent')) {
    return 'Python relies on consistent indentation (4 spaces per block). Align your spaces cleanly.';
  }
  if (lower.includes('nameerror') || lower.includes('is not defined') || lower.includes('cannot find symbol')) {
    return 'A variable or function name is being used before it is declared, or there is a spelling mismatch.';
  }
  if (lower.includes('typeerror')) {
    return 'You may be combining incompatible data types (for example, adding a number and text without converting).';
  }
  if (lower.includes('zerodivisionerror') || lower.includes('division by zero')) {
    return 'Division by zero is not allowed. Ensure the divisor is non-zero before dividing.';
  }
  if (lower.includes('indexerror') || lower.includes('out of bounds') || lower.includes('arrayindexoutofbounds')) {
    return 'You tried to access a list/array index that does not exist. Remember indexing starts at 0.';
  }
  return 'Review the highlighted line and verify syntax, variable names, and matching brackets.';
};

const DEFAULT_FILES: WorkspaceFile[] = [];

const inferLanguageFromName = (filename: string, fallback = 'python'): string => {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  return EXT_TO_LANG[ext] || fallback;
};

const isMeaningfulCode = (code: string): boolean => {
  const stripped = code
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('//') && !line.startsWith('#'))
    .join('');
  return stripped.length >= 6;
};

const extractInputPrompts = (code: string): string[] => {
  const prompts: string[] = [];
  for (const rawLine of code.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    const pyMatches = line.matchAll(/\binput\s*\(\s*(?:(['"`])(.*?)\1)?\s*\)/g);
    let found = false;
    for (const m of pyMatches) {
      found = true;
      prompts.push((m[2] || `Input #${prompts.length + 1}`).trim());
    }
    if (!found && /(scanf\s*\(|cin\s*>>|readline\s*\(|scanner\.next)/i.test(line)) {
      prompts.push(`Input #${prompts.length + 1}`);
    }
  }
  return prompts;
};

export const ProfessionalIDE: React.FC<ProfessionalIDEProps> = ({ onBack, isAssessment = false }) => {
  const [files, setFiles] = useState<WorkspaceFile[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_FILES;
  });

  const [activeFileId, setActiveFileId] = useState<string>(() => files[0]?.id || '');
  const [openTabIds, setOpenTabIds] = useState<string[]>(() =>
    files.slice(0, 4).map((f) => f.id)
  );

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
    } catch {
      return true;
    }
  });

  const [showExplorer, setShowExplorer] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem(SIDEBAR_WIDTH_KEY));
    return Number.isFinite(saved) && saved >= 180 && saved <= 360 ? saved : 230;
  });
  const [bottomHeight, setBottomHeight] = useState<number>(() => {
    const saved = Number(localStorage.getItem(BOTTOM_HEIGHT_KEY));
    return Number.isFinite(saved) && saved >= 140 && saved <= 440 ? saved : 220;
  });

  const [terminalOpen, setTerminalOpen] = useState<boolean>(true);
  const [activeBottomTab, setActiveBottomTab] = useState<'output' | 'errors' | 'flow' | 'terminal' | 'stdin'>('output');
  const [hasTerminalTab, setHasTerminalTab] = useState<boolean>(false);
  const [terminalCmd, setTerminalCmd] = useState<string>('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [cmdHistoryIdx, setCmdHistoryIdx] = useState<number>(-1);
  const [terminalHistory, setTerminalHistory] = useState<TerminalEntry[]>([
    {
      id: 'init-1',
      output: 'KaizenQ Interactive Shell ready. Type "help" for available commands.',
      tone: 'info',
    },
  ]);

  const [stdin, setStdin] = useState<string>('');
  const [inlineInputVal, setInlineInputVal] = useState<string>('');
  const [multiInputs, setMultiInputs] = useState<string[]>([]);
  const multiInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [result, setResult] = useState<CompilationResult | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [creatingFile, setCreatingFile] = useState<boolean>(false);
  const [newFileName, setNewFileName] = useState<string>('');
  const [cursorPos, setCursorPos] = useState<{ line: number; col: number }>({ line: 1, col: 1 });
  const [fontSize, setFontSize] = useState<number>(14);
  const [savedLabel, setSavedLabel] = useState<string>('Saved just now');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !localStorage.getItem(ONBOARD_KEY));

  const [openMenu, setOpenMenu] = useState<'file' | 'edit' | 'view' | 'run' | 'terminal' | null>(null);
  const [mobileMoreOpen, setMobileMoreOpen] = useState<boolean>(false);
  const [langPickerOpen, setLangPickerOpen] = useState<boolean>(false);
  const [langSearch, setLangSearch] = useState<string>('');

  const [scratchCode, setScratchCode] = useState<string>(() => {
    try {
      return localStorage.getItem(SCRATCH_CODE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [scratchLanguage, setScratchLanguage] = useState<string>(() => {
    try {
      return localStorage.getItem(SCRATCH_LANG_KEY) || 'python';
    } catch {
      return 'python';
    }
  });
  const [saveAsModalOpen, setSaveAsModalOpen] = useState<boolean>(false);
  const [saveAsName, setSaveAsName] = useState<string>('');

  const [autoDetect, setAutoDetect] = useState<boolean>(true);
  const [autoCompile, setAutoCompile] = useState<boolean>(true);
  const [assistMode, setAssistMode] = useState<CodeAssistMode>(() => {
    try {
      return localStorage.getItem(ASSIST_MODE_KEY) === 'pro' ? 'pro' : 'beginner';
    } catch {
      return 'beginner';
    }
  });
  const [detectedInfo, setDetectedInfo] = useState<DetectedLanguage | null>(null);
  const [activeFlowIndex, setActiveFlowIndex] = useState<number>(0);
  const [selectedFlowNodeId, setSelectedFlowNodeId] = useState<string | null>(null);
  const [xpAwardedForRun, setXpAwardedForRun] = useState<boolean>(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const newFileInputRef = useRef<HTMLInputElement>(null);
  const terminalInputRef = useRef<HTMLInputElement>(null);
  const terminalScrollRef = useRef<HTMLDivElement>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);
  const mobileMoreRef = useRef<HTMLDivElement>(null);
  const langPickerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<any>(null);
  const assistHandleRef = useRef<ReturnType<typeof setupCodeAssist> | null>(null);
  const decorationsRef = useRef<string[]>([]);
  const lastCompiledHashRef = useRef<string>('');
  const runSeqRef = useRef<number>(0);
  const compileAbortRef = useRef<AbortController | null>(null);

  const activeFile = files.find((f) => f.id === activeFileId) || null;
  const currentContent = activeFile ? activeFile.content : scratchCode;
  const currentLanguage = activeFile ? activeFile.language : scratchLanguage;
  const currentFileName = activeFile ? activeFile.name : 'Untitled';

  const inputPrompts = useMemo(() => extractInputPrompts(currentContent), [currentContent]);

  const isWaitingForInput = Boolean(
    result &&
      !result.success &&
      /eoferror|eof when reading a line|nosuchelementexception|end of file/i.test(result.stderr || '')
  );

  const flowSteps = useMemo(
    () =>
      generateCodeFlowSteps(
        currentContent,
        currentLanguage,
        isWaitingForInput
          ? { success: true, stdout: result?.stdout, executionTimeMs: result?.executionTimeMs }
          : result
      ),
    [currentContent, currentLanguage, result, isWaitingForInput]
  );

  const languageMismatch = useMemo(() => {
    if (autoDetect || currentContent.trim().length < 10) return null;
    const detected = detectLanguage(currentContent);
    if (detected.confidence >= 40 && detected.languageKey !== currentLanguage) {
      return detected;
    }
    return null;
  }, [autoDetect, currentContent, currentLanguage]);

  const selectedFlowNode = useMemo(
    () => flowSteps.find((n) => n.id === selectedFlowNodeId) || null,
    [flowSteps, selectedFlowNodeId]
  );

  const errorDetailText = useMemo(() => {
    if (!result || result.success) return '';
    return [result.compileOutput, result.stderr].filter(Boolean).join('\n').trim();
  }, [result]);

  useEffect(() => {
    setMultiInputs((prev) => inputPrompts.map((_, i) => prev[i] ?? ''));
  }, [inputPrompts.length]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_WIDTH_KEY, String(sidebarWidth));
    } catch {
      // ignore
    }
  }, [sidebarWidth]);

  useEffect(() => {
    try {
      localStorage.setItem(SCRATCH_CODE_KEY, scratchCode);
    } catch {
      // ignore
    }
  }, [scratchCode]);

  useEffect(() => {
    try {
      localStorage.setItem(SCRATCH_LANG_KEY, scratchLanguage);
    } catch {
      // ignore
    }
  }, [scratchLanguage]);

  useEffect(() => {
    try {
      localStorage.setItem(ASSIST_MODE_KEY, assistMode);
    } catch {
      // ignore
    }
    assistHandleRef.current?.updateOptions({ mode: assistMode, isAssessment });
  }, [assistMode, isAssessment]);

  useEffect(() => {
    return () => {
      assistHandleRef.current?.dispose();
      assistHandleRef.current = null;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(BOTTOM_HEIGHT_KEY, String(bottomHeight));
    } catch {
      // ignore
    }
  }, [bottomHeight]);

  // Highlight error line in Monaco editor
  useEffect(() => {
    const ed = editorRef.current;
    if (!ed) return;
    const errNode = flowSteps.find((n) => n.kind === 'error' && n.lineNum);
    if (errNode?.lineNum && result && !result.success) {
      decorationsRef.current = ed.deltaDecorations(decorationsRef.current, [
        {
          range: {
            startLineNumber: errNode.lineNum,
            startColumn: 1,
            endLineNumber: errNode.lineNum,
            endColumn: 1,
          },
          options: {
            isWholeLine: true,
            className: 'kq-ide-error-line',
          },
        },
      ]);
    } else {
      decorationsRef.current = ed.deltaDecorations(decorationsRef.current, []);
    }
  }, [flowSteps, result]);

  const handleSelectFlowNode = (nodeId: string, lineNum?: number) => {
    setSelectedFlowNodeId((prev) => (prev === nodeId ? null : nodeId));
    if (lineNum && editorRef.current) {
      editorRef.current.revealLineInCenter(lineNum);
      editorRef.current.setPosition({ lineNumber: lineNum, column: 1 });
      editorRef.current.focus();
    }
  };

  useEffect(() => {
    if (activeBottomTab !== 'flow' || flowSteps.length === 0) return;
    setActiveFlowIndex(0);
    const timer = setInterval(() => {
      setActiveFlowIndex((prev) => (prev + 1) % flowSteps.length);
    }, 900);
    return () => clearInterval(timer);
  }, [activeBottomTab, flowSteps]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
      setSavedLabel('Saved just now');
    } catch {
      // ignore storage errors
    }
  }, [files]);

  useEffect(() => {
    if (creatingFile) {
      newFileInputRef.current?.focus();
    }
  }, [creatingFile]);

  useEffect(() => {
    const closeMenus = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
      if (mobileMoreRef.current && !mobileMoreRef.current.contains(e.target as Node)) {
        setMobileMoreOpen(false);
      }
      if (langPickerRef.current && !langPickerRef.current.contains(e.target as Node)) {
        setLangPickerOpen(false);
      }
    };
    window.addEventListener('mousedown', closeMenus);
    return () => window.removeEventListener('mousedown', closeMenus);
  }, []);

  useEffect(() => {
    if (activeBottomTab === 'terminal' && terminalOpen) {
      setTimeout(() => {
        terminalInputRef.current?.focus();
        terminalScrollRef.current?.scrollTo({
          top: terminalScrollRef.current.scrollHeight,
          behavior: 'smooth',
        });
      }, 40);
    }
  }, [activeBottomTab, terminalOpen, terminalHistory.length]);

  const executeSource = useCallback(
    async (source: string, langKey: string, silent = false, overrideStdin?: string) => {
      if (!source.trim()) return;
      const effectiveStdin = overrideStdin !== undefined ? overrideStdin : stdin;
      const seq = ++runSeqRef.current;
      compileAbortRef.current?.abort();
      const controller = new AbortController();
      compileAbortRef.current = controller;

      const hash = `${langKey}::${effectiveStdin}::${source}`;
      lastCompiledHashRef.current = hash;
      setIsRunning(true);
      setTerminalOpen(true);
      if (!silent) setActiveBottomTab('output');

      try {
        const res = await compileAndExecute(source, langKey, effectiveStdin, controller.signal);
        if (seq !== runSeqRef.current) return;
        setResult(res);
        if (!silent) {
          const isEof =
            !res.success &&
            /eoferror|eof when reading a line|nosuchelementexception|end of file/i.test(res.stderr || '');
          if (res.success) {
            toast.success(
              xpAwardedForRun
                ? `Run succeeded (${Math.round(res.executionTimeMs)}ms)`
                : `Great job! +10 XP earned (${Math.round(res.executionTimeMs)}ms)`
            );
            setXpAwardedForRun(true);
          } else if (isEof) {
            setActiveBottomTab('output');
          } else {
            toast.error('Execution finished with errors — check Errors tab');
            setActiveBottomTab('errors');
          }
        }
      } catch (err: any) {
        if (controller.signal.aborted || seq !== runSeqRef.current) return;
        if (!silent) toast.error(err?.message || 'Execution failed');
      } finally {
        if (seq === runSeqRef.current) {
          setIsRunning(false);
        }
      }
    },
    [stdin, xpAwardedForRun]
  );

  const handleStopRun = () => {
    runSeqRef.current++;
    compileAbortRef.current?.abort();
    setIsRunning(false);
    toast.info('Execution stopped');
  };

  const handleCodeChange = (val: string | undefined) => {
    const next = val ?? '';
    setSavedLabel('Saving...');

    if (!activeFile) {
      setScratchCode(next);
      if (autoDetect && next.trim().length >= 6) {
        const detected = detectLanguage(next);
        setDetectedInfo(detected);
        if (detected.confidence >= 20 && detected.languageKey !== scratchLanguage) {
          setScratchLanguage(detected.languageKey);
        }
      } else if (!next.trim()) {
        setDetectedInfo(null);
      }
      return;
    }

    let nextLang = activeFile.language;
    let nextName = activeFile.name;

    if (autoDetect && next.trim().length >= 6) {
      const detected = detectLanguage(next);
      setDetectedInfo(detected);
      if (detected.confidence >= 20 && detected.languageKey !== activeFile.language) {
        nextLang = detected.languageKey;
        if (
          activeFile.name.startsWith('scratch.') ||
          activeFile.name === SUPPORTED_LANGUAGES[activeFile.language]?.file
        ) {
          const ext = SUPPORTED_LANGUAGES[nextLang]?.file.split('.').pop() || 'txt';
          const base = activeFile.name.split('.')[0] || 'scratch';
          nextName = `${base}.${ext}`;
        }
      }
    } else if (!next.trim()) {
      setDetectedInfo(null);
    }

    setFiles((prev) =>
      prev.map((f) =>
        f.id === activeFile.id
          ? { ...f, content: next, language: nextLang, name: nextName }
          : f
      )
    );
  };

  useEffect(() => {
    if (!currentContent.trim()) {
      setResult(null);
      lastCompiledHashRef.current = '';
      return;
    }
    if (!autoCompile) return;
    if (!isMeaningfulCode(currentContent)) return;
    const needsStdin = /(input\s*\(|scanf\s*\(|cin\s*>>|readline|scanner)/i.test(currentContent);
    if (needsStdin && !stdin.trim()) return;

    const hash = `${currentLanguage}::${stdin}::${currentContent}`;
    if (hash === lastCompiledHashRef.current) return;

    const timer = setTimeout(() => {
      executeSource(currentContent, currentLanguage, true);
    }, 380);

    return () => clearTimeout(timer);
  }, [autoCompile, currentContent, currentLanguage, stdin, executeSource]);

  const handleAutoDetectClick = () => {
    const trimmed = currentContent.trim();
    if (trimmed.length >= 6) {
      const detected = detectLanguage(currentContent);
      setDetectedInfo(detected);
      if (detected.confidence >= 15 && detected.languageKey !== currentLanguage) {
        setAutoDetect(true);
        if (!activeFile) {
          setScratchLanguage(detected.languageKey);
        } else {
          const ext = SUPPORTED_LANGUAGES[detected.languageKey]?.file.split('.').pop() || 'txt';
          const base = activeFile.name.split('.')[0] || 'main';
          const nextName =
            activeFile.name.startsWith('scratch.') ||
            activeFile.name === SUPPORTED_LANGUAGES[activeFile.language]?.file
              ? `${base}.${ext}`
              : activeFile.name;
          setFiles((prev) =>
            prev.map((f) =>
              f.id === activeFile.id ? { ...f, language: detected.languageKey, name: nextName } : f
            )
          );
        }
        toast.success(`Detected ${detected.name} (${detected.confidence}%)`);
        return;
      }
      if (!autoDetect) {
        setAutoDetect(true);
        toast.success(`Auto-Detect ON (${detected.name})`);
        return;
      }
    }
    setAutoDetect((v) => !v);
  };

  const handleManualLanguageChange = (langKey: string) => {
    setAutoDetect(false);
    if (!activeFile) {
      setScratchLanguage(langKey);
      return;
    }
    const langCfg = SUPPORTED_LANGUAGES[langKey];
    const ext = langCfg?.file.split('.').pop() || 'txt';
    const base = activeFile.name.split('.')[0] || 'main';
    const nextName = `${base}.${ext}`;
    setFiles((prev) =>
      prev.map((f) =>
        f.id === activeFile.id ? { ...f, language: langKey, name: nextName } : f
      )
    );
  };

  const openSaveAsModal = useCallback(() => {
    if (activeFile) {
      setSaveAsName(activeFile.name);
    } else {
      const suggested = SUPPORTED_LANGUAGES[scratchLanguage]?.file || 'main.py';
      setSaveAsName(suggested);
    }
    setSaveAsModalOpen(true);
  }, [activeFile, scratchLanguage]);

  const handleConfirmSaveAs = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = saveAsName.trim();
    if (!trimmed) return;

    if (activeFile) {
      const nextLang = inferLanguageFromName(trimmed, activeFile.language);
      setFiles((prev) =>
        prev.map((f) => (f.id === activeFile.id ? { ...f, name: trimmed, language: nextLang } : f))
      );
      toast.success(`Renamed to ${trimmed}`);
    } else {
      const nextLang = inferLanguageFromName(trimmed, scratchLanguage);
      const created: WorkspaceFile = {
        id: `file-${Date.now()}`,
        name: trimmed,
        language: nextLang,
        content: scratchCode,
      };
      setFiles((prev) => [...prev, created]);
      setOpenTabIds((prev) => [...prev, created.id]);
      setActiveFileId(created.id);
      setScratchCode('');
      toast.success(`Saved as ${trimmed}`);
    }
    setSaveAsModalOpen(false);
  };

  const handleSelectFile = (id: string) => {
    setActiveFileId(id);
    if (!openTabIds.includes(id)) {
      setOpenTabIds((prev) => [...prev, id]);
    }
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setShowExplorer(false);
    }
  };

  const handleCloseTab = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const remaining = openTabIds.filter((t) => t !== id);
    setOpenTabIds(remaining);
    if (activeFileId === id) {
      setActiveFileId(remaining[remaining.length - 1] || '');
    }
  };

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFileName.trim();
    if (!trimmed) {
      setCreatingFile(false);
      return;
    }
    const lang = inferLanguageFromName(trimmed, activeFile?.language || 'python');
    const created: WorkspaceFile = {
      id: `file-${Date.now()}`,
      name: trimmed,
      language: lang,
      content: '',
    };
    setFiles((prev) => [...prev, created]);
    setOpenTabIds((prev) => [...prev, created.id]);
    setActiveFileId(created.id);
    setNewFileName('');
    setCreatingFile(false);
  };

  const handleDeleteFile = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const nextFiles = files.filter((f) => f.id !== id);
    setFiles(nextFiles);
    const nextTabs = openTabIds.filter((t) => t !== id);
    setOpenTabIds(nextTabs);
    if (activeFileId === id) {
      setActiveFileId(nextTabs[nextTabs.length - 1] || nextFiles[0]?.id || '');
    }
  };

  const handleDownloadFile = () => {
    const fileName = activeFile?.name || SUPPORTED_LANGUAGES[scratchLanguage]?.file || 'scratch.txt';
    const blob = new Blob([currentContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${fileName}`);
  };

  const handleDuplicateFile = () => {
    if (!activeFile) {
      openSaveAsModal();
      return;
    }
    const parts = activeFile.name.split('.');
    const ext = parts.length > 1 ? `.${parts.pop()}` : '';
    const base = parts.join('.') || 'file';
    const copyFile: WorkspaceFile = {
      id: `file-${Date.now()}`,
      name: `${base}_copy${ext}`,
      language: activeFile.language,
      content: activeFile.content,
    };
    setFiles((prev) => [...prev, copyFile]);
    setOpenTabIds((prev) => [...prev, copyFile.id]);
    setActiveFileId(copyFile.id);
    toast.success(`Created ${copyFile.name}`);
  };

  const handleRunClick = useCallback(() => {
    if (isRunning) return;
    if (!currentContent.trim()) {
      toast.info('Write or paste code to run.');
      return;
    }
    const langToRun =
      autoDetect && currentContent.trim().length >= 6
        ? (() => {
            const d = detectLanguage(currentContent);
            if (d.confidence >= 20 && d.languageKey !== currentLanguage) {
              setDetectedInfo(d);
              if (activeFile) {
                setFiles((prev) =>
                  prev.map((f) => (f.id === activeFile.id ? { ...f, language: d.languageKey } : f))
                );
              } else {
                setScratchLanguage(d.languageKey);
              }
              return d.languageKey;
            }
            return currentLanguage;
          })()
        : currentLanguage;
    const resolvedStdin =
      stdin.trim()
        ? stdin
        : inputPrompts.length > 0 && multiInputs.every((v) => v.trim() !== '')
        ? multiInputs.join('\n')
        : '';

    if (inputPrompts.length > 0 && !resolvedStdin) {
      setTerminalOpen(true);
      setActiveBottomTab('output');
      setResult(null);
      setTimeout(() => multiInputRefs.current[0]?.focus(), 40);
      return;
    }

    executeSource(currentContent, langToRun, false, resolvedStdin || undefined);
  }, [activeFile, currentContent, currentLanguage, isRunning, autoDetect, executeSource, stdin, inputPrompts, multiInputs]);

  const openInteractiveTerminal = () => {
    setHasTerminalTab(true);
    setActiveBottomTab('terminal');
    setTerminalOpen(true);
  };

  const handleTerminalKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length === 0) return;
      const nextIdx = cmdHistoryIdx === -1 ? cmdHistory.length - 1 : Math.max(0, cmdHistoryIdx - 1);
      setCmdHistoryIdx(nextIdx);
      setTerminalCmd(cmdHistory[nextIdx] || '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (cmdHistoryIdx === -1) return;
      if (cmdHistoryIdx >= cmdHistory.length - 1) {
        setCmdHistoryIdx(-1);
        setTerminalCmd('');
      } else {
        const nextIdx = cmdHistoryIdx + 1;
        setCmdHistoryIdx(nextIdx);
        setTerminalCmd(cmdHistory[nextIdx] || '');
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const val = terminalCmd.trim();
      if (!val) return;
      const commands = ['help', 'ls', 'ls -l', 'pwd', 'whoami', 'date', 'cat', 'touch', 'rm', 'run', 'python', 'python3', 'node', 'java', 'status', 'echo', 'clear'];
      const parts = val.split(/\s+/);
      if (parts.length === 1) {
        const match = commands.find((c) => c.startsWith(parts[0].toLowerCase()));
        if (match) setTerminalCmd(match + ' ');
      } else {
        const last = parts[parts.length - 1];
        const fileMatch = files.find((f) => f.name.toLowerCase().startsWith(last.toLowerCase()));
        if (fileMatch) {
          parts[parts.length - 1] = fileMatch.name;
          setTerminalCmd(parts.join(' '));
        }
      }
    }
  };

  const handleTerminalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = terminalCmd.trim();
    if (!raw) return;
    setTerminalCmd('');
    setCmdHistory((prev) => [...prev.slice(-49), raw]);
    setCmdHistoryIdx(-1);

    const parts = raw.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(' ');

    if (cmd === 'clear' || cmd === 'cls') {
      setTerminalHistory([]);
      return;
    }
    if (cmd === 'help') {
      setTerminalHistory((prev) => [
        ...prev,
        {
          id: `t-${Date.now()}`,
          cmd: raw,
          output:
            'Commands: help, ls [-l], pwd, whoami, date, status, touch <file>, rm <file>, cat <file>, run [file], python3 [file], echo <text>, clear\nTip: Use Up/Down arrows for history and Tab for autocomplete.',
          tone: 'info',
        },
      ]);
      return;
    }
    if (cmd === 'ls') {
      const output =
        arg === '-l'
          ? files
              .map(
                (f) =>
                  `${f.language.padEnd(11)} ${String(f.content.length).padStart(6)}B  ${f.name}`
              )
              .join('\n') || '(empty workspace)'
          : files.map((f) => f.name).join('   ') || '(empty workspace)';
      setTerminalHistory((prev) => [
        ...prev,
        { id: `t-${Date.now()}`, cmd: raw, output, tone: 'normal' },
      ]);
      return;
    }
    if (cmd === 'status') {
      setTerminalHistory((prev) => [
        ...prev,
        {
          id: `t-${Date.now()}`,
          cmd: raw,
          output: `Active: ${currentFileName} (${currentLangObj.name} ${currentLangObj.version}) | Files: ${files.length} | Assist: ${isAssessment ? 'Assessment' : assistMode}`,
          tone: 'info',
        },
      ]);
      return;
    }
    if (cmd === 'touch') {
      if (!arg) {
        setTerminalHistory((prev) => [
          ...prev,
          { id: `t-${Date.now()}`, cmd: raw, output: 'Usage: touch <filename>', tone: 'error' },
        ]);
        return;
      }
      const lang = inferLanguageFromName(arg, currentLanguage);
      const created: WorkspaceFile = {
        id: `file-${Date.now()}`,
        name: arg,
        language: lang,
        content: '',
      };
      setFiles((prev) => [...prev, created]);
      setOpenTabIds((prev) => [...prev, created.id]);
      setActiveFileId(created.id);
      setTerminalHistory((prev) => [
        ...prev,
        { id: `t-${Date.now()}`, cmd: raw, output: `Created ${arg} (${lang})`, tone: 'success' },
      ]);
      return;
    }
    if (cmd === 'rm') {
      const target = files.find((f) => f.name === arg);
      if (!target) {
        setTerminalHistory((prev) => [
          ...prev,
          { id: `t-${Date.now()}`, cmd: raw, output: `rm: cannot remove '${arg}': No such file`, tone: 'error' },
        ]);
        return;
      }
      const nextFiles = files.filter((f) => f.id !== target.id);
      const nextTabs = openTabIds.filter((t) => t !== target.id);
      setFiles(nextFiles);
      setOpenTabIds(nextTabs);
      if (activeFileId === target.id) {
        setActiveFileId(nextTabs[nextTabs.length - 1] || nextFiles[0]?.id || '');
      }
      setTerminalHistory((prev) => [
        ...prev,
        { id: `t-${Date.now()}`, cmd: raw, output: `Removed ${target.name}`, tone: 'info' },
      ]);
      return;
    }
    if (cmd === 'pwd') {
      setTerminalHistory((prev) => [
        ...prev,
        { id: `t-${Date.now()}`, cmd: raw, output: '/home/student/kaizenq-workspace', tone: 'normal' },
      ]);
      return;
    }
    if (cmd === 'whoami') {
      setTerminalHistory((prev) => [
        ...prev,
        { id: `t-${Date.now()}`, cmd: raw, output: 'student@kaizenq.in', tone: 'normal' },
      ]);
      return;
    }
    if (cmd === 'date') {
      setTerminalHistory((prev) => [
        ...prev,
        { id: `t-${Date.now()}`, cmd: raw, output: new Date().toString(), tone: 'normal' },
      ]);
      return;
    }
    if (cmd === 'echo') {
      setTerminalHistory((prev) => [
        ...prev,
        { id: `t-${Date.now()}`, cmd: raw, output: arg, tone: 'normal' },
      ]);
      return;
    }
    if (cmd === 'cat') {
      const target = files.find((f) => f.name === arg) || activeFile;
      const content = target ? target.content : scratchCode;
      setTerminalHistory((prev) => [
        ...prev,
        { id: `t-${Date.now()}`, cmd: raw, output: content || '(empty file)', tone: 'normal' },
      ]);
      return;
    }
    if (cmd === 'run' || cmd === 'python' || cmd === 'python3' || cmd === 'node' || cmd === 'java') {
      const target = arg ? files.find((f) => f.name === arg) : activeFile;
      const sourceToRun = target ? target.content : !arg ? currentContent : '';
      const baseLang = target ? target.language : currentLanguage;
      if (!sourceToRun.trim()) {
        setTerminalHistory((prev) => [
          ...prev,
          { id: `t-${Date.now()}`, cmd: raw, output: 'No code to execute in target file.', tone: 'error' },
        ]);
        return;
      }
      const runLang =
        autoDetect && sourceToRun.trim().length >= 6
          ? detectLanguage(sourceToRun).languageKey
          : baseLang;
      const execRes = await compileAndExecute(sourceToRun, runLang, stdin);
      setResult(execRes);
      const combined = [execRes.compileOutput, execRes.stdout, execRes.stderr].filter(Boolean).join('\n');
      setTerminalHistory((prev) => [
        ...prev,
        {
          id: `t-${Date.now()}`,
          cmd: raw,
          output: combined || `(finished in ${Math.round(execRes.executionTimeMs)}ms)`,
          tone: execRes.success ? 'success' : 'error',
        },
      ]);
      return;
    }

    setTerminalHistory((prev) => [
      ...prev,
      { id: `t-${Date.now()}`, cmd: raw, output: `Command not found: ${cmd}. Type "help".`, tone: 'error' },
    ]);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleRunClick();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!activeFile) {
          openSaveAsModal();
        } else {
          setSavedLabel('Saved just now');
          toast.success('Workspace saved');
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setShowExplorer((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key === '`') {
        e.preventDefault();
        setHasTerminalTab(true);
        setActiveBottomTab('terminal');
        setTerminalOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRunClick, activeFile, openSaveAsModal]);

  const handleCopy = async () => {
    if (!currentContent) return;
    await navigator.clipboard.writeText(currentContent);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleClearEditor = () => {
    if (!activeFile) {
      setScratchCode('');
    } else {
      setFiles((prev) => prev.map((f) => (f.id === activeFile.id ? { ...f, content: '' } : f)));
    }
    setDetectedInfo(null);
    setResult(null);
    lastCompiledHashRef.current = '';
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      rootRef.current?.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const startSidebarResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    const onMove = (ev: MouseEvent) => {
      setSidebarWidth(Math.min(360, Math.max(180, startW + (ev.clientX - startX))));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startBottomResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = bottomHeight;
    const onMove = (ev: MouseEvent) => {
      setBottomHeight(Math.min(440, Math.max(140, startH - (ev.clientY - startY))));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startBottomTouchResize = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    const startY = touch.clientY;
    const startH = bottomHeight;
    const onMove = (ev: TouchEvent) => {
      const t = ev.touches[0];
      if (!t) return;
      setBottomHeight(Math.min(420, Math.max(120, startH - (t.clientY - startY))));
    };
    const onEnd = () => {
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
    };
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd);
  };

  const triggerEditorAction = (action: 'undo' | 'redo' | 'format') => {
    const ed = editorRef.current;
    if (!ed) return;
    ed.focus();
    if (action === 'undo') ed.trigger('menu', 'undo', null);
    if (action === 'redo') ed.trigger('menu', 'redo', null);
    if (action === 'format') ed.getAction('editor.action.formatDocument')?.run();
  };

  const allLanguages = Object.values(SUPPORTED_LANGUAGES);
  const filteredLanguages = allLanguages.filter((l) => {
    const q = langSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.name.toLowerCase().includes(q) ||
      l.key.toLowerCase().includes(q) ||
      l.version.toLowerCase().includes(q)
    );
  });
  const currentLangObj =
    SUPPORTED_LANGUAGES[currentLanguage || 'python'] || SUPPORTED_LANGUAGES.python;

  const iconBtnClass = isDark
    ? 'h-8 w-8 shrink-0 rounded-[10px] border border-white/10 bg-white/[0.04] hover:bg-white/[0.12] hover:border-[#38bdf8]/40 text-slate-300 hover:text-white inline-flex items-center justify-center active:scale-95 transition-all duration-150 cursor-pointer'
    : 'h-8 w-8 shrink-0 rounded-[10px] border border-slate-200/90 bg-white/85 hover:bg-white hover:border-[#0284c7]/40 text-slate-700 hover:text-slate-950 inline-flex items-center justify-center shadow-xs active:scale-95 transition-all duration-150 cursor-pointer';

  const runStateLabel = isRunning
    ? 'Running'
    : isWaitingForInput
    ? 'Waiting for Input'
    : result
    ? result.success
      ? 'Success'
      : 'Error'
    : 'Idle';

  return (
    <div
      ref={rootRef}
      className={`kq-ide-root relative w-full h-[100dvh] flex flex-col select-none overflow-hidden ${
        isDark ? 'is-dark' : ''
      }`}
    >
      {/* Ambient Glassmorphism Backdrop Orbs (Desktop only for 60fps mobile) */}
      <div aria-hidden="true" className="pointer-events-none hidden md:block absolute inset-0 overflow-hidden">
        <div
          className={`absolute -top-28 -left-24 w-96 h-96 rounded-full blur-3xl ${
            isDark ? 'bg-[#0284c7]/20' : 'bg-[#38bdf8]/22'
          }`}
        />
        <div
          className={`absolute top-1/3 -right-28 w-[28rem] h-[28rem] rounded-full blur-3xl ${
            isDark ? 'bg-indigo-500/16' : 'bg-sky-300/25'
          }`}
        />
      </div>

      {/* 1. Top Bar */}
      <header
        className={`relative z-20 h-12 px-2.5 sm:px-4 flex items-center justify-between gap-1.5 border-b md:backdrop-blur-xl shrink-0 ${
          isDark
            ? 'bg-slate-900/95 md:bg-slate-900/70 border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.35)]'
            : 'bg-white/95 md:bg-white/75 border-slate-200/80 shadow-xs'
        }`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className={`h-8 px-2 sm:px-2.5 shrink-0 rounded-[10px] border inline-flex items-center gap-1 text-xs font-semibold active:scale-95 transition-all cursor-pointer ${
                isDark
                  ? 'border-white/10 bg-white/[0.05] hover:bg-white/[0.12] text-slate-200 hover:text-white'
                  : 'border-slate-200/90 bg-white/90 hover:bg-white text-slate-700 hover:text-slate-950 shadow-xs'
              }`}
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </button>
          )}

          <div className="flex items-center gap-2 shrink-0">
            <BrandLogo size="sm" layout="icon" showSubtitle={false} />
            <span className="text-[11px] text-slate-400 font-medium hidden lg:inline">
              Practice &rsaquo; <span className="text-[#38bdf8] font-semibold">Live IDE</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowExplorer((v) => !v)}
            className={`${iconBtnClass} ${
              showExplorer
                ? isDark
                  ? '!bg-[#0284c7]/20 !border-[#38bdf8]/45 !text-[#38bdf8]'
                  : '!bg-sky-50 !border-[#0284c7]/40 !text-[#0284c7]'
                : ''
            }`}
            title="Toggle Explorer (Ctrl+B)"
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          {/* IDE Menu Bar (Desktop) */}
          <div ref={menuBarRef} className="relative hidden md:flex items-center gap-0.5">
            {(
              [
                {
                  key: 'file',
                  label: 'File',
                  items: [
                    {
                      label: activeFile ? 'Rename File' : 'Save File As...',
                      shortcut: 'Ctrl+S',
                      action: openSaveAsModal,
                    },
                    {
                      label: 'New File',
                      shortcut: 'Click +',
                      action: () => {
                        setShowExplorer(true);
                        setCreatingFile(true);
                      },
                    },
                    { label: 'Duplicate File', action: handleDuplicateFile },
                    { label: 'Download File', action: handleDownloadFile },
                    { label: 'Clear Editor', action: handleClearEditor },
                    ...(onBack ? [{ label: 'Exit to Dashboard', action: onBack }] : []),
                  ],
                },
                {
                  key: 'edit',
                  label: 'Edit',
                  items: [
                    { label: 'Undo', shortcut: 'Ctrl+Z', action: () => triggerEditorAction('undo') },
                    { label: 'Redo', shortcut: 'Ctrl+Y', action: () => triggerEditorAction('redo') },
                    { label: 'Format Code', action: () => triggerEditorAction('format') },
                    { label: 'Copy Code', shortcut: 'Ctrl+C', action: handleCopy },
                    { label: 'Clear Input (stdin)', action: () => setStdin('') },
                  ],
                },
                {
                  key: 'view',
                  label: 'View',
                  items: [
                    { label: showExplorer ? 'Hide Explorer' : 'Show Explorer', shortcut: 'Ctrl+B', action: () => setShowExplorer((v) => !v) },
                    { label: terminalOpen ? 'Hide Output Panel' : 'Show Output Panel', shortcut: 'Ctrl+`', action: () => setTerminalOpen((v) => !v) },
                    { label: isDark ? 'Light Theme' : 'Dark Theme', action: () => setIsDark((d) => !d) },
                    { label: 'Fullscreen', action: toggleFullscreen },
                  ],
                },
                {
                  key: 'run',
                  label: 'Run',
                  items: [
                    { label: 'Run Code', shortcut: 'Ctrl+Enter', action: handleRunClick },
                    { label: `Auto-Detect: ${autoDetect ? 'ON' : 'OFF'}`, action: handleAutoDetectClick },
                  ],
                },
                {
                  key: 'terminal',
                  label: 'Terminal',
                  items: [
                    { label: 'Open Terminal Tab', shortcut: 'Ctrl+`', action: openInteractiveTerminal },
                    { label: 'Open Output', action: () => { setActiveBottomTab('output'); setTerminalOpen(true); } },
                    { label: 'Open Code Flow', action: () => { setActiveBottomTab('flow'); setTerminalOpen(true); } },
                    { label: 'Clear Output', action: () => { setResult(null); setTerminalHistory([]); } },
                  ],
                },
              ] as const
            ).map((menu) => (
              <div key={menu.key} className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === menu.key ? null : menu.key))}
                  className={`px-2 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    openMenu === menu.key
                      ? isDark
                        ? 'bg-white/15 text-white'
                        : 'bg-slate-900/10 text-slate-950'
                      : isDark
                      ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                      : 'text-slate-700 hover:bg-slate-900/5 hover:text-slate-950'
                  }`}
                >
                  {menu.label}
                </button>

                {openMenu === menu.key && (
                  <div
                    className={`absolute left-0 top-full mt-1.5 w-52 py-1.5 rounded-xl border backdrop-blur-2xl shadow-2xl z-50 ${
                      isDark
                        ? 'bg-slate-900/95 border-white/15 text-slate-200'
                        : 'bg-white/95 border-slate-200 text-slate-800'
                    }`}
                  >
                    {menu.items.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          item.action();
                          setOpenMenu(null);
                        }}
                        className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                          isDark ? 'hover:bg-[#0284c7]/25 hover:text-white' : 'hover:bg-sky-50 hover:text-[#0369a1]'
                        }`}
                      >
                        <span>{item.label}</span>
                        {'shortcut' in item && item.shortcut && (
                          <span className="text-[10px] opacity-55 font-mono">{item.shortcut}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Center Auto-Detect / Mismatch / Saved Pill */}
        <div
          className={`hidden xl:flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-medium border backdrop-blur-md ${
            languageMismatch
              ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
              : isDark
              ? 'bg-white/[0.04] border-white/10 text-slate-300'
              : 'bg-white/80 border-slate-200 text-slate-700'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              languageMismatch ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'
            }`}
          />
          <span className="font-semibold">{currentFileName}</span>
          {languageMismatch ? (
            <button
              type="button"
              onClick={() => {
                handleManualLanguageChange(languageMismatch.languageKey);
                setAutoDetect(true);
              }}
              className="text-amber-300 hover:underline font-semibold cursor-pointer"
            >
              Switch to {languageMismatch.name}?
            </button>
          ) : (
            <span className="text-[10px] opacity-65">{savedLabel}</span>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleAutoDetectClick}
            className={`hidden sm:inline-flex h-8 px-2.5 rounded-[10px] text-[11px] font-bold items-center gap-1.5 border active:scale-95 transition-all cursor-pointer ${
              autoDetect
                ? 'bg-[#0284c7]/15 border-[#38bdf8]/45 text-[#38bdf8]'
                : isDark
                ? 'bg-white/[0.04] border-white/10 text-slate-400'
                : 'bg-white/75 border-slate-200 text-slate-600'
            }`}
            title="Auto-Detect & Switch Language"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Auto</span>
          </button>

          {/* Searchable 28-Language Picker with Logos */}
          <div ref={langPickerRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setLangPickerOpen((o) => !o);
                setLangSearch('');
              }}
              className={`h-8 px-2 sm:px-2.5 rounded-[10px] text-xs font-semibold border backdrop-blur-md inline-flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer ${
                isDark
                  ? 'bg-slate-900/80 border-white/15 hover:border-[#38bdf8]/50 text-slate-100'
                  : 'bg-white/90 border-slate-300 hover:border-[#0284c7]/50 text-slate-800'
              }`}
              title="Select Language"
            >
              <LanguageLogo langKey={currentLangObj.key} size="sm" />
              <span className="hidden sm:inline max-w-[88px] truncate">{currentLangObj.name}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60" />
            </button>

            {langPickerOpen && (
              <div
                className={`fixed left-3 right-3 top-14 sm:left-auto sm:right-0 sm:top-full sm:mt-1.5 sm:w-64 rounded-2xl border backdrop-blur-2xl shadow-2xl z-50 overflow-hidden ${
                  isDark
                    ? 'bg-slate-900/95 border-white/15 text-slate-100'
                    : 'bg-white/95 border-slate-200 text-slate-900'
                }`}
              >
                <div className="p-2 border-b border-inherit">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={langSearch}
                      onChange={(e) => setLangSearch(e.target.value)}
                      placeholder={`Search ${allLanguages.length} languages...`}
                      autoFocus
                      className={`w-full h-8 pl-8 pr-2.5 rounded-lg text-xs border focus:outline-none focus:border-[#38bdf8] ${
                        isDark
                          ? 'bg-slate-950/80 border-white/10 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                </div>
                <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
                  {filteredLanguages.map((lang) => {
                    const isLangSelected = lang.key === activeFile?.language;
                    return (
                      <button
                        key={lang.key}
                        type="button"
                        onClick={() => {
                          handleManualLanguageChange(lang.key);
                          setLangPickerOpen(false);
                        }}
                        className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                          isLangSelected
                            ? isDark
                              ? 'bg-[#0284c7]/25 text-white font-semibold'
                              : 'bg-sky-50 text-[#0284c7] font-semibold'
                            : isDark
                            ? 'hover:bg-white/10 text-slate-200'
                            : 'hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5 min-w-0">
                          <LanguageLogo langKey={lang.key} size="md" />
                          <span className="truncate">{lang.name}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 shrink-0 text-[10px] opacity-60">
                          <span>{lang.version}</span>
                          {isLangSelected && <ChevronRight className="w-3 h-3 text-[#38bdf8]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Primary Run / Stop */}
          <button
            type="button"
            onClick={handleRunClick}
            disabled={isRunning}
            className="h-8 px-3.5 rounded-[10px] bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-65 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md shadow-[#0284c7]/30 active:scale-95 cursor-pointer transition-all"
            title="Run Code (Ctrl + Enter)"
          >
            {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{isRunning ? 'Running' : 'Run'}</span>
            <kbd className="hidden md:inline text-[9px] px-1 py-0.2 rounded bg-white/15 font-mono">
              Ctrl+↵
            </kbd>
          </button>

          {isRunning && (
            <button
              type="button"
              onClick={handleStopRun}
              className="h-8 px-2.5 rounded-[10px] bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1 active:scale-95 cursor-pointer transition-all"
              title="Stop Execution"
            >
              <Square className="w-3 h-3 fill-current" />
              <span className="hidden sm:inline">Stop</span>
            </button>
          )}

          <button type="button" onClick={handleCopy} className={`${iconBtnClass} hidden lg:inline-flex`} title="Copy Code">
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          <button type="button" onClick={handleClearEditor} className={`${iconBtnClass} hidden lg:inline-flex`} title="Reset Editor">
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button type="button" onClick={() => setShowShortcutsModal(true)} className={`${iconBtnClass} hidden lg:inline-flex`} title="Keyboard Shortcuts (?)">
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          <button type="button" onClick={toggleFullscreen} className={`${iconBtnClass} hidden lg:inline-flex`} title="Toggle Fullscreen">
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <button type="button" onClick={() => setIsDark((d) => !d)} className={iconBtnClass} title="Toggle Theme">
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          {/* Mobile & Tablet Actions Menu */}
          <div ref={mobileMoreRef} className="relative lg:hidden">
            <button
              type="button"
              onClick={() => setMobileMoreOpen((o) => !o)}
              className={iconBtnClass}
              title="More IDE Actions"
              aria-label="More IDE Actions"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {mobileMoreOpen && (
              <div
                className={`fixed right-3 top-14 w-56 py-1.5 rounded-2xl border backdrop-blur-2xl shadow-2xl z-50 ${
                  isDark
                    ? 'bg-slate-900/95 border-white/15 text-slate-200'
                    : 'bg-white/95 border-slate-200 text-slate-800'
                }`}
              >
                {[
                  {
                    label: activeFile ? 'Rename File' : 'Save File As...',
                    action: openSaveAsModal,
                  },
                  {
                    label: 'New File',
                    action: () => {
                      setShowExplorer(true);
                      setCreatingFile(true);
                    },
                  },
                  { label: 'Duplicate File', action: handleDuplicateFile },
                  { label: 'Download File', action: handleDownloadFile },
                  { label: 'Format Code', action: () => triggerEditorAction('format') },
                  { label: 'Copy Code', action: handleCopy },
                  { label: 'Reset Editor', action: handleClearEditor },
                  { label: `Auto-Detect: ${autoDetect ? 'ON' : 'OFF'}`, action: handleAutoDetectClick },
                  { label: 'Open Terminal Tab', action: openInteractiveTerminal },
                  { label: terminalOpen ? 'Hide Output Panel' : 'Show Output Panel', action: () => setTerminalOpen((v) => !v) },
                  { label: isFullscreen ? 'Exit Fullscreen' : 'Fullscreen', action: toggleFullscreen },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      item.action();
                      setMobileMoreOpen(false);
                    }}
                    className={`w-full px-3.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      isDark ? 'hover:bg-[#0284c7]/25 hover:text-white' : 'hover:bg-sky-50 hover:text-[#0369a1]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile/Tablet Language Mismatch Banner */}
      {languageMismatch && (
        <div
          className={`xl:hidden relative z-20 px-3 py-1.5 text-[11px] flex items-center justify-between gap-2 border-b ${
            isDark
              ? 'bg-amber-500/15 border-amber-400/30 text-amber-200'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <span className="truncate">
            Code looks like <strong>{languageMismatch.name}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              handleManualLanguageChange(languageMismatch.languageKey);
              setAutoDetect(true);
            }}
            className="shrink-0 font-bold text-[#38bdf8] hover:underline cursor-pointer"
          >
            Switch to {languageMismatch.name}
          </button>
        </div>
      )}

      {/* First-time Onboarding Tip */}
      {showOnboarding && (
        <div
          className={`relative z-20 px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs flex items-center justify-between gap-2 border-b ${
            isDark
              ? 'bg-[#0284c7]/15 border-[#38bdf8]/25 text-sky-200'
              : 'bg-sky-50 border-sky-200 text-sky-900'
          }`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
            <span className="truncate sm:whitespace-normal">
              Welcome to <strong>KaizenQ Live IDE</strong>! Write code in 30+ languages and tap{' '}
              <span className="font-semibold text-[#38bdf8]">Run</span>
              <span className="hidden sm:inline">
                {' '}(or <kbd className="px-1.5 py-0.5 rounded bg-black/20 font-mono text-[10px]">Ctrl + Enter</kbd>)
              </span>
              .
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem(ONBOARD_KEY, '1');
              setShowOnboarding(false);
            }}
            className="shrink-0 px-2 py-0.5 rounded font-semibold hover:underline cursor-pointer"
          >
            Got it
          </button>
        </div>
      )}

      {/* 2. Main Workspace Area */}
      <div className="relative z-10 flex-1 flex min-h-0 overflow-hidden">
        {showExplorer && (
          <>
            {/* Mobile Backdrop for Explorer Drawer */}
            <div
              onClick={() => setShowExplorer(false)}
              className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-xs md:hidden"
              aria-hidden="true"
            />
            <aside
              style={{ '--kq-sidebar-w': `${sidebarWidth}px` } as React.CSSProperties}
              className={`fixed inset-y-0 left-0 z-40 w-[272px] max-w-[85vw] md:static md:z-auto md:w-[var(--kq-sidebar-w)] shrink-0 border-r backdrop-blur-xl flex flex-col min-h-0 shadow-2xl md:shadow-none ${
                isDark ? 'bg-slate-900/95 md:bg-slate-900/50 border-white/10' : 'bg-white/95 md:bg-white/65 border-slate-200/80'
              }`}
            >
              <div className="h-9 px-3 flex items-center justify-between border-b border-inherit">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5 text-[#38bdf8]" />
                  Workspace
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCreatingFile(true)}
                    className="p-1 rounded-md hover:bg-[#0284c7]/20 text-slate-400 hover:text-[#38bdf8] cursor-pointer"
                    title="New File"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowExplorer(false)}
                    className="p-1 rounded-md md:hidden hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                    title="Close Explorer"
                    aria-label="Close Explorer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {creatingFile && (
                  <form onSubmit={handleCreateFile} className="pb-1">
                    <input
                      ref={newFileInputRef}
                      type="text"
                      value={newFileName}
                      onChange={(e) => setNewFileName(e.target.value)}
                      onBlur={() => setCreatingFile(false)}
                      placeholder="e.g. main.py"
                      className={`w-full px-2.5 py-1.5 rounded-lg text-xs border backdrop-blur-md focus:outline-none focus:border-[#38bdf8] ${
                        isDark ? 'bg-slate-950/75 border-white/15 text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </form>
                )}

                {files.length === 0 && !creatingFile && (
                  <div className="px-2 py-6 text-center space-y-2">
                    <p className="text-[11px] text-slate-400">No files yet</p>
                    <button
                      type="button"
                      onClick={() => setCreatingFile(true)}
                      className="px-3 py-1.5 rounded-[10px] bg-[#0284c7] hover:bg-[#0369a1] text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      New File
                    </button>
                  </div>
                )}

                {files.map((file) => {
                  const isSelected = file.id === activeFile?.id;
                  return (
                    <div
                      key={file.id}
                      onClick={() => handleSelectFile(file.id)}
                      className={`group flex items-center justify-between px-2.5 py-2 rounded-[10px] text-xs cursor-pointer transition-all ${
                        isSelected
                          ? isDark
                            ? 'bg-[#0284c7]/20 text-sky-200 border border-[#38bdf8]/35 font-semibold'
                            : 'bg-sky-50 text-[#0284c7] border border-sky-200 font-semibold'
                          : isDark
                          ? 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                          : 'text-slate-600 hover:bg-white/80 hover:text-slate-900'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <LanguageLogo langKey={file.language} size="sm" />
                        <span className="truncate">{file.name}</span>
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteFile(e, file.id)}
                        className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                        title="Delete file"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Student Quick Checklist Card */}
              <div className="p-2.5 border-t border-inherit">
                <div
                  className={`rounded-xl p-2.5 border space-y-2 text-[11px] ${
                    isDark
                      ? 'bg-slate-950/55 border-white/10 text-slate-300'
                      : 'bg-white/80 border-slate-200 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="inline-flex items-center gap-1.5 text-[#38bdf8]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Session Check
                    </span>
                    <span className="text-[10px] text-emerald-400 font-semibold">
                      {result?.success ? '+10 XP' : 'Ready'}
                    </span>
                  </div>
                  <p className="text-[10px] opacity-75 leading-relaxed m-0">
                    Write code, inspect Code Flow, and run to verify your output.
                  </p>
                  <button
                    type="button"
                    onClick={handleRunClick}
                    className="w-full py-1.5 rounded-lg bg-[#0284c7]/15 hover:bg-[#0284c7]/25 text-[#38bdf8] font-bold text-[10px] cursor-pointer transition-colors"
                  >
                    Check My Output
                  </button>
                </div>
              </div>
            </aside>

            <div
              onMouseDown={startSidebarResize}
              className="kq-ide-resizer-x hidden md:block shrink-0"
              title="Drag to resize sidebar"
            />
          </>
        )}

        {/* Center Editor + Bottom Output Panel */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Open File Tabs + Font Size Control */}
          <div
            className={`h-9 flex items-center justify-between border-b backdrop-blur-xl shrink-0 ${
              isDark ? 'bg-slate-900/45 border-white/10' : 'bg-white/60 border-slate-200/80'
            }`}
          >
            <div className="flex items-center overflow-x-auto h-full no-scrollbar">
              {!activeFile && (
                <button
                  type="button"
                  onClick={openSaveAsModal}
                  className={`h-full px-3.5 flex items-center gap-2 text-xs font-medium border-r cursor-pointer shrink-0 transition-all ${
                    isDark
                      ? 'bg-slate-950/65 text-white border-t-2 border-t-[#38bdf8] border-r-white/10'
                      : 'bg-white/95 text-slate-950 border-t-2 border-t-[#0284c7] border-r-slate-200'
                  }`}
                  title="Click to name & save this file"
                >
                  <LanguageLogo langKey={currentLanguage} size="sm" />
                  <span>{scratchCode.trim() ? 'Untitled*' : 'Untitled'}</span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0284c7]/20 text-[#38bdf8] text-[10px] font-bold">
                    <Save className="w-2.5 h-2.5" />
                    Save
                  </span>
                </button>
              )}
              {openTabIds.map((tabId) => {
                const file = files.find((f) => f.id === tabId);
                if (!file) return null;
                const isTabActive = file.id === activeFile?.id;
                return (
                  <div
                    key={file.id}
                    onClick={() => setActiveFileId(file.id)}
                    className={`h-full px-3.5 flex items-center gap-2 text-xs font-medium border-r cursor-pointer shrink-0 transition-all ${
                      isTabActive
                        ? isDark
                          ? 'bg-slate-950/65 text-white border-t-2 border-t-[#38bdf8] border-r-white/10'
                          : 'bg-white/95 text-slate-950 border-t-2 border-t-[#0284c7] border-r-slate-200'
                        : isDark
                        ? 'text-slate-400 hover:text-slate-200 border-r-white/10'
                        : 'text-slate-600 hover:text-slate-900 border-r-slate-200'
                    }`}
                  >
                    <LanguageLogo langKey={file.language} size="sm" />
                    <span>{file.name}</span>
                    <button
                      type="button"
                      onClick={(e) => handleCloseTab(e, file.id)}
                      className="p-0.5 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                      aria-label={`Close ${file.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setShowExplorer(true);
                  setCreatingFile(true);
                }}
                className="px-2.5 h-full text-slate-400 hover:text-[#38bdf8] cursor-pointer"
                title="New File"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-0.5 sm:gap-1 pr-1.5 sm:pr-2 text-[10px] shrink-0">
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.max(11, s - 1))}
                className="px-1.5 py-0.5 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                title="Decrease Font Size"
              >
                A-
              </button>
              <span className="text-slate-400 font-mono">{fontSize}px</span>
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.min(22, s + 1))}
                className="px-1.5 py-0.5 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                title="Increase Font Size"
              >
                A+
              </button>
            </div>
          </div>

          {/* Monaco Editor */}
          <div className={`flex-1 min-h-0 relative ${isDark ? 'bg-slate-950/90 md:bg-slate-950/60' : 'bg-white/95 md:bg-white/80'} md:backdrop-blur-md`}>
            <Editor
              height="100%"
              language={LANG_TO_MONACO[currentLanguage || 'python'] || 'plaintext'}
              theme={isDark ? 'vs-dark' : 'light'}
              value={currentContent}
              onChange={handleCodeChange}
              onMount={(editor, monaco) => {
                editorRef.current = editor;
                assistHandleRef.current?.dispose();
                assistHandleRef.current = setupCodeAssist(monaco, editor, {
                  mode: assistMode,
                  isAssessment,
                });
                editor.onDidChangeCursorPosition((e) => {
                  setCursorPos({ line: e.position.lineNumber, col: e.position.column });
                });
              }}
              options={{
                fontSize,
                lineHeight: Math.round(fontSize * 1.55),
                fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                fontLigatures: typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
                glyphMargin: false,
                lineNumbersMinChars: 3,
                tabSize: 4,
                insertSpaces: true,
                autoIndent: 'full',
                quickSuggestions: !isAssessment,
                suggestOnTriggerCharacters: !isAssessment,
                tabCompletion: 'on',
                inlineSuggest: { enabled: !isAssessment && assistMode === 'pro' },
                matchBrackets: 'always',
                bracketPairColorization: { enabled: true },
                guides: { indentation: true },
                renderLineHighlight: 'all',
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                automaticLayout: true,
                padding: { top: 14, bottom: 14 },
                smoothScrolling: true,
                cursorBlinking: 'smooth',
                wordWrap: 'on',
              }}
            />
          </div>

          {terminalOpen && (
            <div
              onMouseDown={startBottomResize}
              onTouchStart={startBottomTouchResize}
              className="kq-ide-resizer-y shrink-0 touch-none"
              title="Drag to resize output panel"
            />
          )}

          {/* Resizable Dark Shell / Output / Errors / Code Flow / Terminal */}
          <div
            style={terminalOpen ? { height: `${bottomHeight}px` } : undefined}
            className={`border-t backdrop-blur-xl shrink-0 flex flex-col transition-colors ${
              terminalOpen ? 'max-h-[45vh] sm:max-h-none' : 'h-9'
            } bg-[#0b1120] border-white/10 text-slate-200`}
          >
            <div className="h-9 px-2.5 sm:px-3.5 flex items-center justify-between gap-2 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider overflow-x-auto no-scrollbar whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => {
                    setActiveBottomTab('output');
                    setTerminalOpen(true);
                  }}
                  className={`px-2.5 py-1.5 rounded-md border-b-2 cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                    activeBottomTab === 'output'
                      ? 'border-[#38bdf8] text-[#38bdf8] bg-[#0284c7]/15'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <FileOutput className="w-3.5 h-3.5" />
                  <span>Output</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveBottomTab('errors');
                    setTerminalOpen(true);
                  }}
                  className={`px-2.5 py-1.5 rounded-md border-b-2 cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                    activeBottomTab === 'errors'
                      ? 'border-rose-400 text-rose-400 bg-rose-500/15'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Errors</span>
                  {errorDetailText && !isWaitingForInput && <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveBottomTab('flow');
                    setTerminalOpen(true);
                  }}
                  className={`px-2.5 py-1.5 rounded-md border-b-2 cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                    activeBottomTab === 'flow'
                      ? 'border-violet-400 text-violet-400 bg-violet-500/15'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>Code Flow</span>
                </button>

                {hasTerminalTab && (
                  <div
                    className={`inline-flex items-center gap-1 rounded-md border-b-2 transition-colors ${
                      activeBottomTab === 'terminal'
                        ? 'border-emerald-400 text-emerald-400 bg-emerald-500/10'
                        : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveBottomTab('terminal');
                        setTerminalOpen(true);
                      }}
                      className="pl-2.5 py-1.5 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <TerminalIcon className="w-3.5 h-3.5" />
                      <span>Terminal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHasTerminalTab(false);
                        if (activeBottomTab === 'terminal') setActiveBottomTab('output');
                      }}
                      className="pr-2 py-1 text-slate-400 hover:text-white cursor-pointer"
                      aria-label="Close Terminal Tab"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setActiveBottomTab('stdin');
                    setTerminalOpen(true);
                  }}
                  className={`px-2.5 py-1.5 rounded-md border-b-2 cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                    activeBottomTab === 'stdin'
                      ? 'border-indigo-400 text-indigo-400 bg-indigo-500/10'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span>Input</span>
                </button>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-400 shrink-0">
                {result && (
                  <span className="hidden sm:inline-flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                      <Clock className="w-3 h-3" />
                      {Math.round(result.executionTimeMs)}ms
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#38bdf8]">
                      <Cpu className="w-3 h-3" />
                      {result.engine}
                    </span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setTerminalHistory([]);
                  }}
                  className="px-2 py-0.5 rounded hover:bg-white/10 text-[10px] font-semibold cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setTerminalOpen((o) => !o)}
                  className="p-1 rounded-md hover:bg-white/10 cursor-pointer"
                  title={terminalOpen ? 'Collapse Panel' : 'Expand Panel'}
                >
                  {terminalOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {terminalOpen && (
              <div
                ref={terminalScrollRef}
                className="flex-1 overflow-y-auto p-3.5 pb-4 font-['JetBrains_Mono','Fira_Code',monospace] text-xs select-text"
              >
                {activeBottomTab === 'stdin' ? (
                  <textarea
                    value={stdin}
                    onChange={(e) => setStdin(e.target.value)}
                    placeholder="Enter standard input (stdin) here..."
                    className="w-full h-full resize-none rounded-lg p-2.5 border bg-slate-950/75 border-white/10 text-slate-200 focus:outline-none focus:border-[#38bdf8]"
                  />
                ) : activeBottomTab === 'errors' ? (
                  isWaitingForInput ? (
                    <div className="rounded-xl border border-[#38bdf8]/35 bg-[#0284c7]/10 p-3.5 space-y-2">
                      <div className="flex items-center gap-2 text-[#38bdf8] font-sans font-bold text-xs">
                        <Keyboard className="w-4 h-4" />
                        <span>Waiting for User Input</span>
                      </div>
                      <p className="font-sans text-xs text-slate-200 leading-relaxed m-0">
                        Your program is not broken — it paused at the next <code className="text-[#38bdf8]">input()</code> / <code className="text-[#38bdf8]">Scanner</code> call. Enter the next value in the Output tab and press Enter.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveBottomTab('output')}
                        className="px-3 py-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-sans text-xs font-bold cursor-pointer"
                      >
                        Go to Output Prompt &rarr;
                      </button>
                    </div>
                  ) : errorDetailText ? (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-rose-500/35 bg-rose-950/35 p-3 space-y-1.5">
                        <div className="flex items-center gap-2 text-rose-400 font-sans font-bold text-xs">
                          <AlertTriangle className="w-4 h-4" />
                          <span>Friendly Hint</span>
                        </div>
                        <p className="font-sans text-xs text-rose-100/90 leading-relaxed m-0">
                          {getPlainLanguageErrorHint(errorDetailText)}
                        </p>
                      </div>
                      <pre className="whitespace-pre-wrap text-rose-300/90 bg-black/30 p-3 rounded-lg border border-white/5">
                        {errorDetailText}
                      </pre>
                    </div>
                  ) : (
                    <div className="text-emerald-400 font-sans">
                      No errors! Your last run completed cleanly.
                    </div>
                  )
                ) : activeBottomTab === 'flow' ? (
                  flowSteps.length > 0 ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 overflow-x-auto py-2 px-1">
                        {flowSteps.map((node, idx) => {
                          const kindStyles: Record<CodeFlowKind, string> = {
                            start: 'rounded-full bg-emerald-500/20 border-emerald-400/50 text-emerald-300 px-4',
                            end: 'rounded-full bg-rose-500/20 border-rose-400/50 text-rose-300 px-4',
                            function: 'rounded-xl bg-cyan-500/15 border-cyan-400/45 text-cyan-200 px-3.5',
                            condition: 'rounded-xl bg-amber-500/15 border-amber-400/50 text-amber-200 px-3.5',
                            loop: 'rounded-xl bg-violet-500/15 border-violet-400/50 text-violet-200 px-3.5',
                            io: 'rounded-xl bg-sky-500/15 border-sky-400/45 text-sky-200 px-3.5',
                            return: 'rounded-xl bg-indigo-500/20 border-indigo-400/50 text-indigo-200 px-3.5',
                            error: 'rounded-xl bg-rose-500/25 border-rose-400 text-rose-200 px-3.5 shadow-[0_0_16px_rgba(244,63,94,0.35)]',
                            process: 'rounded-xl bg-white/[0.06] border-white/15 text-slate-200 px-3.5',
                          };
                          const isSelected = selectedFlowNodeId === node.id;
                          return (
                            <React.Fragment key={node.id}>
                              <button
                                type="button"
                                onClick={() => handleSelectFlowNode(node.id, node.lineNum)}
                                style={{ animationDelay: `${idx * 55}ms` }}
                                className={`kq-flow-node shrink-0 py-2 border backdrop-blur-md shadow-sm flex flex-col gap-0.5 max-w-[210px] text-left cursor-pointer ${
                                  kindStyles[node.kind]
                                } ${activeFlowIndex === idx ? 'is-active-step' : ''} ${
                                  isSelected ? 'ring-2 ring-[#38bdf8]' : ''
                                }`}
                                title="Click to inspect module description"
                              >
                                <div className="flex items-center justify-between gap-2 text-[9px] font-bold uppercase tracking-wider opacity-75 w-full">
                                  <span className="inline-flex items-center gap-1">
                                    {node.kind === 'loop' && <Repeat className="w-2.5 h-2.5 animate-spin" />}
                                    {node.kind === 'error' && <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />}
                                    {node.badge}
                                  </span>
                                  {node.lineNum && <span className="font-mono">L{node.lineNum}</span>}
                                </div>
                                <div className="text-[11px] font-semibold truncate w-full">{node.label}</div>
                                {node.outputPreview && (
                                  <div className="text-[10px] font-mono text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 rounded px-1.5 py-0.5 truncate w-full mt-0.5">
                                    &rarr; {node.outputPreview}
                                  </div>
                                )}
                              </button>
                              {idx < flowSteps.length - 1 && (
                                <svg width="28" height="16" viewBox="0 0 28 16" className="shrink-0 text-[#38bdf8]" aria-hidden="true">
                                  <line x1="0" y1="8" x2="21" y2="8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="kq-flow-line" />
                                  <polyline points="17,3 23,8 17,13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </div>

                      {selectedFlowNode && (
                        <div className="rounded-xl border p-3 backdrop-blur-xl bg-slate-950/75 border-[#38bdf8]/35 text-slate-200 flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-[#38bdf8]">
                              <span>{selectedFlowNode.badge}</span>
                              {selectedFlowNode.lineNum && <span className="text-slate-400">&bull; Line {selectedFlowNode.lineNum}</span>}
                            </div>
                            <p className="text-xs font-sans leading-relaxed m-0">{selectedFlowNode.description}</p>
                            {selectedFlowNode.fullCode && (
                              <code className="block text-[11px] text-emerald-400 bg-black/30 px-2 py-1 rounded mt-1 truncate">
                                {selectedFlowNode.fullCode}
                              </code>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedFlowNodeId(null)}
                            className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer shrink-0"
                            aria-label="Close description"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-slate-400">Write code in the editor to visualize its live pictorial flow.</div>
                  )
                ) : activeBottomTab === 'terminal' ? (
                  <div className="space-y-2">
                    {terminalHistory.map((item) => (
                      <div key={item.id} className="space-y-0.5">
                        {item.cmd && (
                          <div className="text-slate-400 flex items-center gap-1.5">
                            <span className="text-emerald-400 font-semibold">student@kaizenq</span>
                            <span className="text-slate-500">:</span>
                            <span className="text-[#38bdf8] font-semibold">~/workspace$</span>
                            <span className="text-slate-100">{item.cmd}</span>
                          </div>
                        )}
                        <pre
                          className={`whitespace-pre-wrap leading-relaxed ${
                            item.tone === 'error'
                              ? 'text-rose-400'
                              : item.tone === 'success'
                              ? 'text-emerald-400'
                              : item.tone === 'info'
                              ? 'text-[#38bdf8]'
                              : 'text-slate-200'
                          }`}
                        >
                          {item.output}
                        </pre>
                      </div>
                    ))}
                    <form onSubmit={handleTerminalSubmit} className="flex items-center gap-1.5 pt-1">
                      <span className="text-emerald-400 font-semibold shrink-0">student@kaizenq</span>
                      <span className="text-slate-500 shrink-0">:</span>
                      <span className="text-[#38bdf8] font-semibold shrink-0">~/workspace$</span>
                      <input
                        ref={terminalInputRef}
                        type="text"
                        value={terminalCmd}
                        onChange={(e) => setTerminalCmd(e.target.value)}
                        onKeyDown={handleTerminalKeyDown}
                        placeholder='help, ls, touch app.py, run...'
                        className="flex-1 bg-transparent focus:outline-none text-slate-100 min-w-0"
                      />
                    </form>
                  </div>
                ) : isRunning ? (
                  <div className="inline-flex items-center gap-2 text-[#38bdf8] animate-pulse">
                    <span className="text-emerald-400 font-bold">&gt;&gt;&gt;</span>
                    <span>Executing {currentFileName} ({currentLangObj.name})...</span>
                  </div>
                ) : result ? (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                      <div className="flex items-center gap-2 text-[11px] min-w-0">
                        <span className="text-emerald-400 font-bold">&gt;&gt;&gt;</span>
                        <span className="text-slate-300 font-semibold truncate">
                          {currentLanguage} {currentFileName}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            result.success
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-400/30'
                              : isWaitingForInput
                              ? 'bg-[#0284c7]/20 text-[#38bdf8] border border-[#38bdf8]/35'
                              : 'bg-rose-500/15 text-rose-400 border border-rose-400/30'
                          }`}
                        >
                          {result.success
                            ? 'exit 0'
                            : isWaitingForInput
                            ? 'awaiting input'
                            : `exit ${result.exitCode ?? 1}`}
                        </span>
                        <span className="text-slate-400 text-[10px] hidden sm:inline">
                          {Math.round(result.executionTimeMs)}ms &bull; {result.engine}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {stdin.trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              setStdin('');
                              setInlineInputVal('');
                            }}
                            className="px-2 py-0.5 rounded-md border border-white/10 text-[10px] text-slate-300 hover:bg-white/10 font-sans cursor-pointer"
                            title="Clear provided stdin values"
                          >
                            Reset stdin ({stdin.split('\n').filter(Boolean).length})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            const out = [result.compileOutput, result.stdout, result.stderr]
                              .filter(Boolean)
                              .join('\n');
                            if (!out) return;
                            await navigator.clipboard.writeText(out);
                            toast.success('Output copied');
                          }}
                          className="px-2 py-0.5 rounded-md border border-white/10 text-[10px] text-slate-300 hover:bg-white/10 font-sans inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </button>
                      </div>
                    </div>
                    {result.compileOutput && (
                      <pre className="whitespace-pre-wrap text-amber-300 bg-amber-500/10 border border-amber-400/25 rounded-lg p-2.5">
                        {result.compileOutput}
                      </pre>
                    )}
                    {result.previewHtml ? (
                      <div className="rounded-xl overflow-hidden border border-white/15 bg-white">
                        <iframe
                          title="KaizenQ Live Preview"
                          srcDoc={result.previewHtml}
                          sandbox="allow-scripts"
                          className="w-full h-44 sm:h-52 border-0 bg-white"
                        />
                      </div>
                    ) : result.stdout ? (
                      <pre className="whitespace-pre-wrap text-emerald-300 leading-relaxed">{result.stdout}</pre>
                    ) : (
                      result.success && (
                        <div className="text-[11px] text-slate-400 italic">
                          (Program completed with no output)
                        </div>
                      )
                    )}
                    {isWaitingForInput ? (
                      <div className="rounded-xl border border-[#38bdf8]/35 bg-[#0284c7]/10 p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-sans font-semibold text-[#38bdf8]">
                            Enter input #{stdin ? stdin.split('\n').filter((x) => x !== '').length + 1 : 1} and press Enter:
                          </span>
                          {stdin && (
                            <span className="text-[10px] font-mono text-slate-300">
                              Entered: {stdin.split('\n').filter((x) => x !== '').join(', ')}
                            </span>
                          )}
                        </div>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const val = inlineInputVal;
                            const nextStdin = stdin ? `${stdin.replace(/\n$/, '')}\n${val}` : val;
                            setStdin(nextStdin);
                            setInlineInputVal('');
                            executeSource(currentContent, currentLanguage, false, nextStdin);
                          }}
                          className="flex items-center gap-2"
                        >
                          <span className="text-emerald-400 font-bold shrink-0">&gt;</span>
                          <input
                            type="text"
                            value={inlineInputVal}
                            onChange={(e) => setInlineInputVal(e.target.value)}
                            autoFocus
                            placeholder="Type next value and press Enter..."
                            className="flex-1 h-8 px-2.5 rounded-lg bg-slate-950/80 border border-white/15 text-slate-100 text-xs focus:outline-none focus:border-[#38bdf8]"
                          />
                          <button
                            type="submit"
                            className="h-8 px-3 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-sans text-xs font-bold cursor-pointer shrink-0"
                          >
                            Send &amp; Run
                          </button>
                        </form>
                      </div>
                    ) : (
                      result.stderr && (
                        <div className="space-y-2">
                          <pre className="whitespace-pre-wrap text-rose-300 bg-rose-950/35 border border-rose-500/25 rounded-lg p-2.5">
                            {result.stderr}
                          </pre>
                          <button
                            type="button"
                            onClick={() => setActiveBottomTab('errors')}
                            className="text-[11px] font-sans font-semibold text-[#38bdf8] hover:underline cursor-pointer"
                          >
                            View Friendly Hint &rarr;
                          </button>
                        </div>
                      )
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-slate-400">
                      <span className="text-emerald-400 font-bold">&gt;&gt;&gt;</span> Ready. Write code and press{' '}
                      <span className="text-[#38bdf8] font-semibold">Run</span> (Ctrl + Enter).
                    </div>
                    {inputPrompts.length > 0 ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const combined = multiInputs.join('\n');
                          setStdin(combined);
                          executeSource(currentContent, currentLanguage, false, combined);
                        }}
                        className="rounded-xl border border-[#38bdf8]/30 bg-[#0284c7]/10 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-sans font-semibold text-[#38bdf8]">
                            Enter {inputPrompts.length} {inputPrompts.length === 1 ? 'input' : 'inputs'} &amp; press Enter to run fast:
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {inputPrompts.map((promptLabel, idx) => (
                            <div key={`${promptLabel}-${idx}`} className="flex items-center gap-2">
                              <span className="text-[11px] text-emerald-300 font-mono shrink-0 max-w-[180px] truncate">
                                {idx + 1}. {promptLabel}
                              </span>
                              <input
                                ref={(el) => {
                                  multiInputRefs.current[idx] = el;
                                }}
                                type="text"
                                value={multiInputs[idx] ?? ''}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setMultiInputs((prev) => {
                                    const copy = [...prev];
                                    copy[idx] = v;
                                    return copy;
                                  });
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && idx < inputPrompts.length - 1) {
                                    e.preventDefault();
                                    multiInputRefs.current[idx + 1]?.focus();
                                  }
                                }}
                                placeholder={`Value ${idx + 1}...`}
                                className="flex-1 h-8 px-2.5 rounded-lg bg-slate-950/80 border border-white/15 text-slate-100 text-xs focus:outline-none focus:border-[#38bdf8]"
                              />
                            </div>
                          ))}
                        </div>
                        <div className="flex justify-end pt-1">
                          <button
                            type="submit"
                            className="h-8 px-3.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-sans text-xs font-bold cursor-pointer"
                          >
                            Run with Inputs
                          </button>
                        </div>
                      </form>
                    ) : null}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Status Bar */}
      <footer
        className={`relative z-10 h-6 px-3.5 flex items-center justify-between text-[10px] border-t backdrop-blur-xl shrink-0 ${
          isDark ? 'bg-slate-900/80 border-white/10 text-slate-400' : 'bg-white/85 border-slate-200 text-slate-600'
        }`}
      >
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1 font-bold ${
              runStateLabel === 'Success'
                ? 'text-emerald-400'
                : runStateLabel === 'Error'
                ? 'text-rose-400'
                : runStateLabel === 'Running'
                ? 'text-[#38bdf8]'
                : 'text-slate-400'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {runStateLabel}
          </span>
          <span className="hidden sm:inline">UTF-8</span>
          <span className="hidden md:inline">Spaces: 4</span>
          {autoDetect && detectedInfo && detectedInfo.confidence > 0 && (
            <span className="text-[#38bdf8] hidden sm:inline">
              Detected: {detectedInfo.name} ({detectedInfo.confidence}%)
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <span className="shrink-0">
            Ln {cursorPos.line}, Col {cursorPos.col}
          </span>
          <span className="font-semibold text-[#38bdf8] truncate max-w-[125px] sm:max-w-none">
            {currentLangObj.name} ({currentLangObj.version})
          </span>
        </div>
      </footer>

      {/* Save File As / Rename Modal */}
      {saveAsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <form
            onSubmit={handleConfirmSaveAs}
            className={`w-full max-w-sm rounded-2xl border p-5 space-y-4 shadow-2xl ${
              isDark ? 'bg-slate-900 border-white/15 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold inline-flex items-center gap-2">
                <Save className="w-4 h-4 text-[#38bdf8]" />
                <span>{activeFile ? 'Rename File' : 'Save File to Workspace'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setSaveAsModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-400 block">
                File name with extension (e.g. main.py, App.java, app.js)
              </label>
              <input
                type="text"
                value={saveAsName}
                onChange={(e) => setSaveAsName(e.target.value)}
                autoFocus
                placeholder="main.py"
                className={`w-full h-10 px-3 rounded-xl text-sm border focus:outline-none focus:border-[#38bdf8] ${
                  isDark
                    ? 'bg-slate-950/80 border-white/15 text-white'
                    : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSaveAsModalOpen(false)}
                className={`h-9 px-3.5 rounded-[10px] text-xs font-semibold border cursor-pointer ${
                  isDark ? 'border-white/10 text-slate-300 hover:bg-white/5' : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-[10px] bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold cursor-pointer"
              >
                {activeFile ? 'Rename' : 'Save File'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Keyboard Shortcuts Modal (?) */}
      {showShortcutsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div
            className={`w-full max-w-md rounded-2xl border p-5 space-y-4 shadow-2xl ${
              isDark ? 'bg-slate-900 border-white/15 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Keyboard Shortcuts</h3>
              <button
                type="button"
                onClick={() => setShowShortcutsModal(false)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {[
                ['Run Code', 'Ctrl + Enter'],
                ['Save Workspace', 'Ctrl + S'],
                ['Toggle Line Comment', 'Ctrl + /'],
                ['Toggle Explorer', 'Ctrl + B'],
                ['Toggle Terminal', 'Ctrl + `'],
              ].map(([label, keys]) => (
                <div key={label} className="flex items-center justify-between py-1.5 border-b border-white/10 last:border-0">
                  <span>{label}</span>
                  <kbd className="px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-mono text-[11px]">{keys}</kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
