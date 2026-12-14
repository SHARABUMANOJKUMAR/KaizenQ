import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { courseService } from '../services/courseService';
import {
  normalizeCourseModulesForDisplay,
  getPresentationLessonTitle,
  normalizeLearningUnitItem as rawNormalizeLearningUnitItem,
  normalizeTopicItem as rawNormalizeTopicItem,
  normalizeModuleItem as rawNormalizeModuleItem,
} from '../services/courseNormalizer';

export { normalizeCourseModulesForDisplay, getPresentationLessonTitle };

/**
 * Legacy compatibility dummy - always resolves to empty array.
 * Database is the single source of truth.
 */
export const loadStaticCourseModules = async (_courseIdOrSlug: string | number): Promise<ModuleItem[]> => {
  return [];
};


export type LearningUnitType = 'Video' | 'Reading' | 'Quiz' | 'Assignment';

export interface QuizQuestion {
  id: string;
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  explanation?: string;
  marks?: number;
}

export interface CodeExampleItem {
  id?: string;
  title?: string;
  language: string;
  code: string;
  explanation?: string;
}

export interface PracticeQuestionItem {
  id?: string;
  question: string;
  answer: string;
  explanation?: string;
  difficulty?: 'Easy' | 'Medium' | 'Hard';
}

export type ResourceItemType = 'pdf' | 'link' | 'video' | 'github' | 'download' | 'doc' | 'url';

export interface ResourceLinkItem {
  id?: string;
  title: string;
  url: string;
  type?: ResourceItemType;
  description?: string;
  displayOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface LearningUnitItem {
  id: string;
  lessonId?: string | number;
  title: string;
  description?: string;
  shortDescription?: string;
  moduleTitle?: string;
  content?: string;
  duration?: string;
  type?: LearningUnitType;
  videoUrl?: string;
  readingContent?: string;
  learningObjectives?: string[];
  conceptTheory?: string;
  codeExamples?: CodeExampleItem[];
  keyPoints?: string[];
  practiceQuestions?: PracticeQuestionItem[];
  resourceLinks?: ResourceLinkItem[];
  notes?: string;
  isDraft?: boolean;
  lastSavedAt?: string;
  quizQuestions?: QuizQuestion[];
  quizDifficulty?: 'Easy' | 'Medium' | 'Hard';
  quizPassingScore?: number;
  quizTimer?: number;
  assignmentInstructions?: string;
  assignmentReferenceFiles?: string;
  assignmentMaxMarks?: number;
  assignmentDeadline?: string;
  assignmentAllowedTypes?: string;
  assignmentRubric?: string;
  assignmentSubmissionStatus?: string;
  assignmentTeacherFeedback?: string;
  practiceLabChallenge?: any;
  resources?: any[];
  order?: number;
  orderIndex?: number;
  estimatedReadMinutes?: number;
  topicImageUrl?: string | null;
  topicImagePublicId?: string | null;
  themeColor?: string | null;
  themeIcon?: string | null;
  revision?: number;
  expectedRevision?: number;
  [key: string]: any;
}

export interface TopicItem {
  id: string;
  title: string;
  description?: string;
  estimatedDuration?: string;
  learningUnits?: LearningUnitItem[];
  topicImageUrl?: string | null;
  topicImagePublicId?: string | null;
  themeColor?: string | null;
  themeIcon?: string | null;
  [key: string]: any;
}

export interface ModuleItem {
  id: string;
  moduleId?: string;
  courseId?: string;
  title: string;
  description?: string;
  duration?: string;
  estimatedDuration?: string;
  order?: number;
  orderIndex?: number;
  revision?: number;
  lessons?: LearningUnitItem[];
  topics?: TopicItem[];
  topicImageUrl?: string | null;
  topicImagePublicId?: string | null;
  themeColor?: string | null;
  themeIcon?: string | null;
  [key: string]: any;
}

export interface CourseItem {
  id: number | string;
  title: string;
  slug?: string;
  subtitle?: string;
  instructor?: any;
  role?: string;
  avatar?: string;
  rating?: number;
  reviews?: number;
  students?: string;
  duration?: string;
  category?: string;
  level?: string;
  badge?: string;
  tracks?: string;
  thumbnail?: string;
  thumbnailUrl?: string;
  thumbnailPublicId?: string;
  banner?: string;
  status: 'Published' | 'Draft';
  price?: number;
  description?: string;
  shortDescription?: string;
  learningOutcomes?: string[];
  tags?: string[];
  durationHours?: number;
  totalLessons?: number;
  totalDurationMinutes?: number;
  updatedAt?: string;
  createdAt?: string;
  created?: string;
  syllabus?: string[];
  modules?: ModuleItem[];
  expectedRevision?: number;
  revision?: number;
  version?: number;
}



interface CourseContextType {
  courses: CourseItem[];
  publishedCourses: CourseItem[];
  addCourse: (course: Partial<CourseItem>) => Promise<void>;
  toggleCourseStatus: (id: number | string) => Promise<void>;
  deleteCourse: (id: number | string) => Promise<void>;
  getCourseById: (id: number | string) => CourseItem | undefined;
  getCourseModules: (id: number | string, forceRefresh?: boolean, minExpectedVersion?: number) => Promise<ModuleItem[]>;
  refreshCourses: (forceRefresh?: boolean) => Promise<void>;
  updateCourse: (id: number | string, updates: Partial<CourseItem>) => Promise<void>;
  updateCourseLocalState: (id: number | string, updates: Partial<CourseItem>) => void;
}

export const DEFAULT_COURSE_PRICES: Record<string, number> = {
  'c-programming-course-id': 199,
  'c-programming': 199,
  'git-github-mastery': 199,
  'git-github-mastery-course-id': 199,
  'git-github': 199,
  'git-and-github': 199,
  'git-and-github-mastery': 199,
  'linux-systems-administration-mastery': 199,
  'course_linux_101': 199,
  '1': 199,
  'dbms-beginner-to-advanced': 199,
  'database-management-system': 199,
  'kubernetes-complete-course': 199,
  'kubernetes-complete-course-beginner-to-advanced': 199,
  'react-js-complete-course': 199,
  'python-through-oops': 199,
  'python-through-oops-course-id': 199,
  'java-through-oops': 199,
  'java-through-oops-course-id': 199,
  'web-development': 199,
  'web-development-fundamentals': 199,
  'data-structures-and-algorithms': 199,
  'dsa': 199,
  'javascript-mastery': 199,
  'javascript': 199,
  'nodejs-backend-development': 199,
  'nodejs': 199,
};

export const normalizeLearningUnitItem = (u: any, fallbackId = 'unit-1'): LearningUnitItem => {
  return rawNormalizeLearningUnitItem(u, fallbackId);
};

export const normalizeTopicItem = (t: any, fallbackId = 'topic-1'): TopicItem => {
  return rawNormalizeTopicItem(t, fallbackId);
};

export const normalizeModuleItem = (m: any, fallbackId = 'mod-1'): ModuleItem => {
  const normalized = normalizeCourseModulesForDisplay([m || { id: fallbackId }]);
  return normalized[0] || rawNormalizeModuleItem(m, fallbackId);
};

export const normalizeContextCourse = (c: any): CourseItem => {
  const id = String(c.id || c.courseId || `course_${Date.now()}`);
  const title = c.title || 'Untitled Course';
  const slug = c.slug || id;
  const statusVal: 'Published' | 'Draft' =
    c.status && String(c.status).toLowerCase() === 'published' ? 'Published' : 'Draft';
  const instructorName =
    typeof c.instructor === 'object' && c.instructor !== null
      ? (c.instructor.name || 'Kaizen Q Team')
      : (c.instructor || 'Kaizen Q Team');

  const defaultPrice =
    DEFAULT_COURSE_PRICES[id] ??
    DEFAULT_COURSE_PRICES[slug] ??
    DEFAULT_COURSE_PRICES[String(slug).toLowerCase().trim()] ??
    DEFAULT_COURSE_PRICES[String(id).toLowerCase().trim()] ??
    0;

  const rawPrice = typeof c.price === 'number' ? c.price : undefined;
  // If price is explicitly > 0 in database/object, use it; otherwise fallback to defaultPrice if catalog defines it
  const price = (rawPrice !== undefined && rawPrice > 0)
    ? rawPrice
    : (defaultPrice > 0 ? defaultPrice : (rawPrice !== undefined ? rawPrice : 0));

  const rawModules = Array.isArray(c.modules) ? c.modules : [];
  const normalizedModules = normalizeCourseModulesForDisplay(rawModules);

  return {
    id,
    title,
    slug,
    subtitle: c.subtitle || title,
    instructor: instructorName,
    role: c.role || (typeof c.instructor === 'object' ? c.instructor?.role : undefined) || 'Senior Technical Instructor',
    avatar: c.avatar || (typeof c.instructor === 'object' ? c.instructor?.avatar : undefined) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    rating: typeof c.rating === 'number' ? c.rating : 5.0,
    reviews: typeof c.ratingCount === 'number' ? c.ratingCount : (typeof c.reviews === 'number' ? c.reviews : 100),
    students: String(c.enrollmentCount ?? c.students ?? '0'),
    duration: c.duration || '20 Hours',
    category: c.category || 'General',
    level: c.level || 'All Levels',
    badge: c.badge || (c.featured ? 'Featured Track' : undefined),
    tracks: c.tracks || `${normalizedModules.length || 0} Modules`,
    status: statusVal,
    price,
    thumbnail: c.thumbnail || c.thumbnailUrl || c.banner || '/assets/images/linux_course_thumbnail.webp',
    thumbnailUrl: c.thumbnailUrl || c.thumbnail,
    thumbnailPublicId: c.thumbnailPublicId,
    banner: c.banner || c.thumbnail,
    description: c.description || c.shortDescription || 'Comprehensive technical curriculum.',
    shortDescription: c.shortDescription || (c.description ? c.description.slice(0, 160) : 'Practical learning track.'),
    learningOutcomes: Array.isArray(c.learningOutcomes) ? c.learningOutcomes : [],
    tags: Array.isArray(c.tags) ? c.tags : [],
    durationHours: c.durationHours,
    totalLessons: c.totalLessons,
    totalDurationMinutes: c.totalDurationMinutes,
    updatedAt: c.updatedAt || new Date().toISOString(),
    createdAt: c.createdAt || new Date().toISOString(),
    created: c.created || c.createdAt,
    syllabus: Array.isArray(c.syllabus) ? c.syllabus : [],
    modules: normalizedModules,
  };
};

const COURSE_CACHE_KEY = 'shaivika_courses_cache_v2';
const LEGACY_CACHE_KEY = 'shaivika_courses_data';

// Purge stale unversioned course cache on load
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem(LEGACY_CACHE_KEY);
  } catch {}
}

export const sanitizeCourseList = (list: CourseItem[]): CourseItem[] => {
  const map = new Map<string, CourseItem>();
  list.forEach((c) => {
    if (!c) return;
    const item = normalizeContextCourse(c);
    const id = String(item.id).toLowerCase();
    const slug = (item.slug || '').toLowerCase();
    const title = (item.title || '').toLowerCase();

    // Ignore legacy test items
    if (title === 'linux essentials' || slug === 'linux-essentials' || id === 'linux-essentials') {
      return;
    }

    const key = id;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, item);
    } else {
      const existingRev = (existing as any).revision ?? (existing as any).version ?? 0;
      const incomingRev = (item as any).revision ?? (item as any).version ?? 0;
      const existingTime = new Date(existing.updatedAt || 0).getTime();
      const incomingTime = new Date(item.updatedAt || 0).getTime();

      // Rule: Newer server revision or timestamp always wins
      if (incomingRev > existingRev || incomingTime > existingTime) {
        map.set(key, item);
      } else if (incomingRev === existingRev) {
        const existingHasModules = existing.modules && existing.modules.length > 0;
        const incomingHasModules = item.modules && item.modules.length > 0;
        map.set(key, { ...existing, ...item, modules: incomingHasModules ? item.modules : existing.modules });
      }
    }
  });

  return Array.from(map.values()).filter((item) => (item as any).isDeleted !== true);
};

const CourseContext = createContext<CourseContextType | undefined>(undefined);

const safeSetLocalStorageCourses = (coursesData: CourseItem[]) => {
  try {
    localStorage.setItem(COURSE_CACHE_KEY, JSON.stringify(coursesData));
  } catch (e) {
    try {
      // Fallback: If full course objects exceed quota, store lightweight summary
      const summary = coursesData.map((c) => ({
        ...c,
        modules: (c.modules || []).map((m) => ({
          id: m.id,
          moduleId: m.moduleId,
          title: m.title,
          duration: m.duration,
          order: m.order,
          orderIndex: m.orderIndex,
          lessons: (m.lessons || []).map((l: any) => ({
            id: l.id,
            lessonId: l.lessonId,
            moduleId: l.moduleId,
            title: l.title,
            duration: l.duration,
            type: l.type,
            order: l.order,
            orderIndex: l.orderIndex,
          })),
        })),
      }));
      localStorage.setItem(COURSE_CACHE_KEY, JSON.stringify(summary));
    } catch {
      console.warn('[CourseContext] localStorage quota exceeded, courses retained in-memory only.');
    }
  }
};

export const CourseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [courses, setCourses] = useState<CourseItem[]>(() => {
    try {
      const stored = localStorage.getItem(COURSE_CACHE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sanitizeCourseList(parsed);
        }
      }
    } catch (e) {}
    return [];
  });

  const coursesRef = React.useRef<CourseItem[]>(courses);
  coursesRef.current = courses;

  const refreshCourses = useCallback(async (forceRefresh = false) => {
    try {
      const loadedResult = await courseService.getCourses({ limit: 100 }, forceRefresh);
      const loaded = loadedResult.courses;
      if (loaded && loaded.length > 0) {
        const merged = sanitizeCourseList(loaded as any);
        setCourses(merged);
        safeSetLocalStorageCourses(merged);
      }
    } catch (err) {
      console.warn('[CourseContext] Server courses fetch notice in refreshCourses:', err);
    }
  }, []);

  // Sync with Backend Server on mount
  useEffect(() => {
    refreshCourses(true);
  }, [refreshCourses]);

  // Real-time synchronization for course updates across all tabs and components
  useEffect(() => {
    const handleCoursesChanged = () => {
      try {
        const stored = localStorage.getItem(COURSE_CACHE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setCourses(sanitizeCourseList(parsed));
          }
        }
      } catch (e) {}
    };

    window.addEventListener('shaivika_courses_updated', handleCoursesChanged);
    window.addEventListener('storage', handleCoursesChanged);
    return () => {
      window.removeEventListener('shaivika_courses_updated', handleCoursesChanged);
      window.removeEventListener('storage', handleCoursesChanged);
    };
  }, []);

  // Update LocalStorage whenever courses state changes
  useEffect(() => {
    if (courses && courses.length > 0) {
      safeSetLocalStorageCourses(courses);
    }
  }, [courses]);

  const publishedCourses = courses.filter((c) => c.status === 'Published');

  const addCourse = async (coursePayload: Partial<CourseItem>) => {
    try {
      let created: any;
      try {
        created = await courseService.createCourse(coursePayload as any);
      } catch {
        const slug =
          (coursePayload as any).slug ||
          String(coursePayload.title || 'course')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '');
        created = {
          ...coursePayload,
          id: String(coursePayload.id || `course_${Date.now().toString(36)}`),
          slug: slug || `course-${Date.now().toString(36)}`,
          status: (coursePayload.status || 'published').toLowerCase(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
      await courseService.syncCourseToSupabase(created, false);
      const mapped = normalizeContextCourse(created);
      setCourses((prev) => {
        const next = [mapped, ...prev.filter((c) => String(c.id) !== String(mapped.id))];
        safeSetLocalStorageCourses(next);
        return next;
      });
    } catch (e) {
      console.error('Failed to create course in CourseContext:', e);
      throw e;
    }
  };

  const getCourseById = useCallback((idOrSlug: number | string): CourseItem | undefined => {
    const target = String(idOrSlug).toLowerCase().trim();
    if (!target) return undefined;
    return coursesRef.current.find((c) => {
      const cId = String(c.id).toLowerCase().trim();
      const cSlug = String((c as any).slug || '').toLowerCase().trim();
      return (
        cId === target ||
        (cId === 'course_linux_101' && target === '1') ||
        (cId === '1' && target === 'course_linux_101') ||
        (cId === 'git-github-mastery' && target === 'git-github-mastery-course-id') ||
        (cId === 'git-github-mastery-course-id' && target === 'git-github-mastery') ||
        cSlug === target
      );
    });
  }, []);

  const toggleCourseStatus = async (id: number | string) => {
    const target = getCourseById(id);
    if (!target) return;
    const targetId = String(target.id);

    const nextStatus: 'Published' | 'Draft' = target.status === 'Published' ? 'Draft' : 'Published';
    const nextCourse = { ...target, status: nextStatus, updatedAt: new Date().toISOString() };
    setCourses((prev) => {
      const next = prev.map((c) => (String(c.id) === targetId ? nextCourse : c));
      safeSetLocalStorageCourses(next);
      return next;
    });

    try {
      await courseService.updateCourse(targetId, { status: nextStatus.toLowerCase() as any });
    } catch {}
    await courseService.syncCourseToSupabase(
      { ...(nextCourse as any), status: nextStatus.toLowerCase() },
      false
    );
  };

  const deleteCourse = async (id: number | string) => {
    const target = getCourseById(id);
    const targetId = target ? String(target.id) : String(id);
    const targetSlug = (target as any)?.slug || targetId;

    try {
      await courseService.deleteCourse(targetId);
    } catch {}
    await courseService.syncCourseToSupabase({ id: targetId, slug: targetSlug }, true);

    setCourses((prev) => {
      const next = prev.filter((c) => String(c.id) !== targetId && (c as any).slug !== targetId);
      safeSetLocalStorageCourses(next);
      return next;
    });
  };

  const updateCourse = async (id: number | string, updates: Partial<CourseItem>) => {
    const target = getCourseById(id);
    const targetId = target ? String(target.id) : String(id);
    const updatesWithTimestamp: Partial<CourseItem> = {
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    let updated: any = { ...(target || {}), ...updatesWithTimestamp, id: targetId };
    try {
      const apiUpdated = await courseService.updateCourse(targetId, updatesWithTimestamp as any);
      if (apiUpdated) updated = { ...updated, ...apiUpdated };
    } catch {}

    await courseService.syncCourseToSupabase(updated, false);

    setCourses((prev) => {
      const next = prev.map((c) => {
        const cId = String(c.id);
        const cSlug = String((c as any).slug || '');
        if (
          cId === targetId ||
          cSlug === targetId ||
          (cId === '1' && targetId === 'course_linux_101') ||
          (cId === 'course_linux_101' && targetId === '1') ||
          (cId === 'git-github-mastery' && targetId === 'git-github-mastery-course-id') ||
          (cId === 'git-github-mastery-course-id' && targetId === 'git-github-mastery')
        ) {
          return {
            ...c,
            ...updated,
            status: updated.status?.toLowerCase() === 'published' ? 'Published' : 'Draft',
          } as unknown as CourseItem;
        }
        return c;
      });
      safeSetLocalStorageCourses(next);
      return next;
    });
  };

  const updateCourseLocalState = useCallback((id: number | string, updates: Partial<CourseItem>) => {
    const targetId = String(id);
    setCourses((prev) => {
      const next = prev.map((c) => {
        const cId = String(c.id);
        const cSlug = String((c as any).slug || '');
        if (
          cId === targetId ||
          cSlug === targetId ||
          (cId === '1' && targetId === 'course_linux_101') ||
          (cId === 'course_linux_101' && targetId === '1') ||
          (cId === 'git-github-mastery' && targetId === 'git-github-mastery-course-id') ||
          (cId === 'git-github-mastery-course-id' && targetId === 'git-github-mastery')
        ) {
          return {
            ...c,
            ...updates,
            modules: updates.modules ? normalizeCourseModulesForDisplay(updates.modules) : c.modules,
          } as CourseItem;
        }
        return c;
      });
      safeSetLocalStorageCourses(next);
      return next;
    });
  }, []);

  const getCourseModules = useCallback(async (idOrSlug: number | string, forceRefresh = false, minExpectedVersion?: number): Promise<ModuleItem[]> => {
    const target = String(idOrSlug).toLowerCase().trim();
    if (!target) return [];

    const existingCourse = getCourseById(target);
    const targetId = existingCourse ? String(existingCourse.id) : target;

    // 1. Authoritative: Fetch from Backend REST API via courseService
    try {
      const apiMods = await courseService.getCourseModules(targetId, forceRefresh, minExpectedVersion);
      if (apiMods && apiMods.length > 0) {
        const normalizedMods = normalizeCourseModulesForDisplay(apiMods);
        setCourses((prev) =>
          prev.map((c) => {
            const cId = String(c.id).toLowerCase().trim();
            const cSlug = String((c as any).slug || '').toLowerCase().trim();
            if (cId === target || cSlug === target || cId === targetId.toLowerCase().trim()) {
              return { ...c, modules: normalizedMods };
            }
            return c;
          })
        );
        return normalizedMods;
      }
    } catch (e) {
      console.warn(`[CourseContext] Error loading modules for ${target}:`, e);
    }

    // 2. Offline fallback: use memory modules only if network returned empty or failed
    if (existingCourse?.modules && existingCourse.modules.length > 0) {
      return existingCourse.modules;
    }

    return [];
  }, [getCourseById]);

  return (
    <CourseContext.Provider
      value={{
        courses,
        publishedCourses,
        addCourse,
        toggleCourseStatus,
        deleteCourse,
        getCourseById,
        getCourseModules,
        refreshCourses,
        updateCourse,
        updateCourseLocalState,
      }}
    >
      {children}
    </CourseContext.Provider>
  );
};

export const useCourses = () => {
  const context = useContext(CourseContext);
  if (!context) {
    throw new Error('useCourses must be used within a CourseProvider');
  }
  return context;
};
