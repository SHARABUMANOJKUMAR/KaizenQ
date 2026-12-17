import { firebaseAuth } from '@/lib/firebase';

export type LessonAction =
  | 'generate'
  | 'regenerate'
  | 'simplify'
  | 'add_example'
  | 'add_quiz';

export interface OutlineLesson {
  id: string;
  title: string;
  summary: string;
}

export interface OutlineModule {
  id: string;
  title: string;
  lessons: OutlineLesson[];
}

export interface CourseOutline {
  title: string;
  description: string;
  modules: OutlineModule[];
}

const getAiBaseUrl = (): string => {
  const envUrl = import.meta.env?.VITE_AI_API_URL;
  if (envUrl && String(envUrl).trim()) {
    return String(envUrl).trim().replace(/\/+$/, '');
  }
  return 'http://localhost:8001';
};

async function getAdminAuthHeader(): Promise<string> {
  const currentUser = firebaseAuth?.currentUser;
  if (currentUser) {
    const token = await currentUser.getIdToken();
    return `Bearer ${token}`;
  }
  const fallbackToken = localStorage.getItem('kaizenq_auth_token') || '';
  if (!fallbackToken) {
    throw new Error('Please sign in as an admin to use AI course generation.');
  }
  return `Bearer ${fallbackToken}`;
}

async function postAiJson<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const authHeader = await getAdminAuthHeader();
  const res = await fetch(`${getAiBaseUrl()}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.detail || data?.message || `AI request failed (${res.status}).`);
  }
  return data as T;
}

export const courseAiService = {
  async generateOutline(params: {
    topic: string;
    level: string;
    language: string;
    lessonCount: number;
    notes?: string;
  }): Promise<{ outline: CourseOutline; remainingToday?: number }> {
    const res = await postAiJson<{
      success: boolean;
      outline: {
        title: string;
        description: string;
        modules: Array<{
          title: string;
          lessons: Array<{ title: string; summary?: string }>;
        }>;
      };
      remainingToday?: number;
    }>('/ai/course-outline', {
      topic: params.topic,
      level: params.level,
      language: params.language,
      lesson_count: params.lessonCount,
      notes: params.notes || '',
    });

    return {
      remainingToday: res.remainingToday,
      outline: {
        title: res.outline.title,
        description: res.outline.description,
        modules: (res.outline.modules || []).map((mod, mIdx) => ({
          id: `m_${mIdx + 1}_${Date.now()}`,
          title: mod.title,
          lessons: (mod.lessons || []).map((les, lIdx) => ({
            id: `l_${mIdx + 1}_${lIdx + 1}_${Date.now()}`,
            title: les.title,
            summary: les.summary || '',
          })),
        })),
      },
    };
  },

  async generateLesson(params: {
    topic: string;
    level: string;
    language: string;
    moduleTitle: string;
    lessonTitle: string;
    lessonSummary?: string;
    notes?: string;
    action?: LessonAction;
    existingMarkdown?: string;
  }): Promise<{ markdown: string; remainingToday?: number }> {
    return postAiJson<{ markdown: string; remainingToday?: number }>('/ai/course-lesson', {
      topic: params.topic,
      level: params.level,
      language: params.language,
      module_title: params.moduleTitle,
      lesson_title: params.lessonTitle,
      lesson_summary: params.lessonSummary || '',
      notes: params.notes || '',
      action: params.action || 'generate',
      existing_markdown: params.existingMarkdown || '',
    });
  },
};
