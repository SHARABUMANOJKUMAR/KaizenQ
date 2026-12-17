import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, firebaseStorage, isFirebaseConfigured } from '@/lib/firebase';
import { parseTextCourse, type TextCourseModule } from '@/utils/textCourseParser';

export type TextCourseStatus = 'Draft' | 'Published';

export interface TextCourseRecord {
  id: string;
  title: string;
  description: string;
  level: string;
  thumbnail: string;
  rawText: string;
  modules: TextCourseModule[];
  totalLessons: number;
  status: TextCourseStatus;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export interface TextCourseProgress {
  userId: string;
  courseId: string;
  completedLessonIds: string[];
  lastLessonId?: string;
  updatedAt: string;
}

const COLLECTION_NAME = 'text_courses';
const PROGRESS_COLLECTION = 'text_course_progress';
const LOCAL_STORAGE_KEY = 'kaizenq_text_courses_v1';
const LOCAL_PROGRESS_PREFIX = 'kaizenq_text_course_progress_v1_';

function readLocalProgress(userKey: string, courseId: string): TextCourseProgress | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_PROGRESS_PREFIX}${userKey}_${courseId}`);
    return raw ? (JSON.parse(raw) as TextCourseProgress) : null;
  } catch {
    return null;
  }
}

function writeLocalProgress(userKey: string, progress: TextCourseProgress): void {
  try {
    localStorage.setItem(
      `${LOCAL_PROGRESS_PREFIX}${userKey}_${progress.courseId}`,
      JSON.stringify(progress)
    );
  } catch {
    // ignore storage errors
  }
}

function readLocalCourses(): TextCourseRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalCourses(list: TextCourseRecord[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export const textCourseService = {
  async listCourses(includeDrafts = false): Promise<TextCourseRecord[]> {
    let items: TextCourseRecord[] = [];

    if (isFirebaseConfigured && db) {
      try {
        const q = query(collection(db, COLLECTION_NAME), orderBy('updatedAt', 'desc'));
        const snap = await getDocs(q);
        items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TextCourseRecord, 'id'>) }));
      } catch {
        items = readLocalCourses();
      }
    } else {
      items = readLocalCourses();
    }

    return includeDrafts ? items : items.filter((c) => c.status === 'Published');
  },

  async getCourseById(id: string): Promise<TextCourseRecord | null> {
    if (!id) return null;

    if (isFirebaseConfigured && db) {
      try {
        const snap = await getDoc(doc(db, COLLECTION_NAME, id));
        if (snap.exists()) {
          return { id: snap.id, ...(snap.data() as Omit<TextCourseRecord, 'id'>) };
        }
      } catch {
        // fallback to local
      }
    }

    return readLocalCourses().find((c) => c.id === id) || null;
  },

  async saveCourse(params: {
    id?: string;
    rawText: string;
    status: TextCourseStatus;
    createdBy?: string;
  }): Promise<TextCourseRecord> {
    const parsed = parseTextCourse(params.rawText);
    const now = new Date().toISOString();
    const id =
      params.id ||
      `txt_${(parsed.meta.title || 'course')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40)}_${Date.now().toString(36)}`;

    const existing = params.id ? await this.getCourseById(params.id) : null;

    const record: TextCourseRecord = {
      id,
      title: parsed.meta.title || 'Untitled Text Course',
      description: parsed.meta.description || '',
      level: parsed.meta.level || 'Beginner',
      thumbnail: parsed.meta.thumbnail || '',
      rawText: params.rawText,
      modules: parsed.modules,
      totalLessons: parsed.totalLessons,
      status: params.status,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      createdBy: params.createdBy || existing?.createdBy || 'admin',
    };

    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, COLLECTION_NAME, id), record, { merge: true });
    }

    const local = readLocalCourses().filter((c) => c.id !== id);
    writeLocalCourses([record, ...local]);

    return record;
  },

  async deleteCourse(id: string): Promise<void> {
    if (isFirebaseConfigured && db) {
      await deleteDoc(doc(db, COLLECTION_NAME, id));
    }
    writeLocalCourses(readLocalCourses().filter((c) => c.id !== id));
  },

  async uploadCourseImage(file: File): Promise<string> {
    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    const maxBytes = 2 * 1024 * 1024;

    if (!allowedTypes.includes(file.type)) {
      throw new Error('Only PNG, JPG, and WebP images are allowed.');
    }
    if (file.size > maxBytes) {
      throw new Error('Image size must be 2 MB or less.');
    }
    if (!isFirebaseConfigured || !firebaseStorage) {
      throw new Error('Firebase Storage is not configured in this environment.');
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageRef = ref(firebaseStorage, `text-course-images/${Date.now()}_${safeName}`);
    await uploadBytes(storageRef, file, { contentType: file.type });
    return await getDownloadURL(storageRef);
  },

  async getProgress(userId: string | undefined, courseId: string): Promise<TextCourseProgress | null> {
    if (!courseId) return null;
    const userKey = userId || 'guest';

    if (isFirebaseConfigured && db && userId) {
      try {
        const snap = await getDoc(doc(db, PROGRESS_COLLECTION, `${userId}_${courseId}`));
        if (snap.exists()) {
          const data = snap.data() as TextCourseProgress;
          writeLocalProgress(userKey, data);
          return data;
        }
      } catch {
        // fallback to localStorage
      }
    }

    return readLocalProgress(userKey, courseId);
  },

  async saveProgress(params: {
    userId?: string;
    courseId: string;
    completedLessonIds: string[];
    lastLessonId?: string;
  }): Promise<TextCourseProgress> {
    const userKey = params.userId || 'guest';
    const record: TextCourseProgress = {
      userId: userKey,
      courseId: params.courseId,
      completedLessonIds: Array.from(new Set(params.completedLessonIds)),
      lastLessonId: params.lastLessonId,
      updatedAt: new Date().toISOString(),
    };

    writeLocalProgress(userKey, record);

    if (isFirebaseConfigured && db && params.userId) {
      try {
        await setDoc(doc(db, PROGRESS_COLLECTION, `${params.userId}_${params.courseId}`), record, {
          merge: true,
        });
      } catch {
        // local copy already persisted
      }
    }

    return record;
  },
};
