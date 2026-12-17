export interface TextCourseFrontMatter {
  title: string;
  description: string;
  level: string;
  thumbnail: string;
}

export interface TextCourseLesson {
  id: string;
  title: string;
  content: string;
  startLine: number;
  moduleId: string;
}

export interface TextCourseModule {
  id: string;
  title: string;
  startLine: number;
  lessons: TextCourseLesson[];
}

export interface TextCourseValidationIssue {
  line: number;
  message: string;
  severity: 'error' | 'warning';
}

export interface ParsedTextCourse {
  meta: TextCourseFrontMatter;
  modules: TextCourseModule[];
  issues: TextCourseValidationIssue[];
  isValid: boolean;
  totalLessons: number;
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'item'
  );
}

export function parseTextCourse(rawInput: string): ParsedTextCourse {
  const normalized = (rawInput || '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const issues: TextCourseValidationIssue[] = [];

  const meta: TextCourseFrontMatter = {
    title: '',
    description: '',
    level: '',
    thumbnail: '',
  };

  let bodyStartIdx = 0;

  // 1. Parse Front Matter (--- ... ---)
  if (lines[0]?.trim() === '---') {
    let closedIdx = -1;
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim() === '---') {
        closedIdx = i;
        break;
      }
      const lineText = lines[i].trim();
      if (!lineText || lineText.startsWith('#')) continue;
      const colonIdx = lineText.indexOf(':');
      if (colonIdx === -1) {
        issues.push({
          line: i + 1,
          message: `Invalid front matter syntax: expected "key: value".`,
          severity: 'error',
        });
        continue;
      }
      const key = lineText.slice(0, colonIdx).trim().toLowerCase();
      const val = lineText
        .slice(colonIdx + 1)
        .trim()
        .replace(/^['"]|['"]$/g, '');
      if (key === 'title') meta.title = val;
      else if (key === 'description') meta.description = val;
      else if (key === 'level') meta.level = val;
      else if (key === 'thumbnail') meta.thumbnail = val;
    }

    if (closedIdx === -1) {
      issues.push({
        line: 1,
        message: 'Front matter started with "---" on line 1 but was never closed with "---".',
        severity: 'error',
      });
      bodyStartIdx = lines.length;
    } else {
      bodyStartIdx = closedIdx + 1;
    }
  } else {
    issues.push({
      line: 1,
      message: 'Missing front matter block ("---" at line 1 with title, description, level, thumbnail).',
      severity: 'error',
    });
  }

  if (!meta.title) {
    issues.push({ line: 2, message: 'Front matter is missing required "title".', severity: 'error' });
  }
  if (!meta.description) {
    issues.push({ line: 2, message: 'Front matter is missing required "description".', severity: 'warning' });
  }
  if (!meta.level) {
    issues.push({ line: 2, message: 'Front matter is missing "level" (e.g., Beginner, Intermediate).', severity: 'warning' });
  }

  // 2. Parse Modules (# ) and Lessons (## ) while respecting fenced code blocks
  const modules: TextCourseModule[] = [];
  const usedModuleIds = new Set<string>();
  const usedLessonIds = new Set<string>();

  let currentModule: TextCourseModule | null = null;
  let currentLesson: TextCourseLesson | null = null;
  let lessonBuffer: string[] = [];
  let inFence = false;
  let fenceStartLine = -1;

  const flushLesson = () => {
    if (currentLesson) {
      currentLesson.content = lessonBuffer.join('\n').trim();
      if (!currentLesson.content) {
        issues.push({
          line: currentLesson.startLine,
          message: `Lesson "${currentLesson.title}" has no content.`,
          severity: 'warning',
        });
      }
      lessonBuffer = [];
    }
  };

  for (let i = bodyStartIdx; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;

    if (/^\s*```/.test(line)) {
      if (!inFence) {
        inFence = true;
        fenceStartLine = lineNum;
      } else {
        inFence = false;
        fenceStartLine = -1;
      }
      if (currentLesson) {
        lessonBuffer.push(line);
      }
      continue;
    }

    if (!inFence && /^#\s+(.+)$/.test(line)) {
      flushLesson();
      currentLesson = null;

      const modTitle = line.replace(/^#\s+/, '').trim();
      let modId = slugify(modTitle);
      if (usedModuleIds.has(modId)) {
        modId = `${modId}-${modules.length + 1}`;
      }
      usedModuleIds.add(modId);

      currentModule = {
        id: modId,
        title: modTitle,
        startLine: lineNum,
        lessons: [],
      };
      modules.push(currentModule);
      continue;
    }

    if (!inFence && /^##\s+(.+)$/.test(line)) {
      flushLesson();
      const lessonTitle = line.replace(/^##\s+/, '').trim();

      if (!currentModule) {
        issues.push({
          line: lineNum,
          message: `Lesson "## ${lessonTitle}" appears before any "# Module" heading.`,
          severity: 'error',
        });
        continue;
      }

      let lessonId = `${currentModule.id}__${slugify(lessonTitle)}`;
      if (usedLessonIds.has(lessonId)) {
        lessonId = `${lessonId}-${currentModule.lessons.length + 1}`;
      }
      usedLessonIds.add(lessonId);

      currentLesson = {
        id: lessonId,
        title: lessonTitle,
        content: '',
        startLine: lineNum,
        moduleId: currentModule.id,
      };
      currentModule.lessons.push(currentLesson);
      continue;
    }

    if (currentLesson) {
      lessonBuffer.push(line);
    } else if (line.trim() && !currentModule) {
      issues.push({
        line: lineNum,
        message: 'Content found outside a "# Module" and "## Lesson".',
        severity: 'warning',
      });
    }
  }

  flushLesson();

  if (inFence) {
    issues.push({
      line: fenceStartLine,
      message: `Unclosed code block (\`\`\`) opened on line ${fenceStartLine}.`,
      severity: 'error',
    });
  }

  if (modules.length === 0) {
    issues.push({
      line: bodyStartIdx + 1,
      message: 'Course must contain at least one module heading ("# Module Name").',
      severity: 'error',
    });
  } else {
    modules.forEach((m) => {
      if (m.lessons.length === 0) {
        issues.push({
          line: m.startLine,
          message: `Module "${m.title}" has no lessons ("## Lesson Name").`,
          severity: 'error',
        });
      }
    });
  }

  const totalLessons = modules.reduce((sum, m) => sum + m.lessons.length, 0);
  const hasError = issues.some((iss) => iss.severity === 'error');

  return {
    meta,
    modules,
    issues,
    isValid: !hasError && totalLessons > 0,
    totalLessons,
  };
}
