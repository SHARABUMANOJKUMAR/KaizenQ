import { collection, deleteDoc, doc, getDocs, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db, firebaseAuth } from '@/lib/firebase';
import { API_BASE_URL } from '@/config/api';
import { webNotificationService } from './webNotificationService';
import { notificationService } from './notificationService';

export interface InstructorUser {
  id: string;
  name: string;
  email: string;
  specialty: string;
  joined: string;
  assignedCourses: number;
  studentsCount: string;
  rating: number;
  status: 'pending' | 'approved' | 'rejected' | 'Verified' | 'Pending';
  avatar?: string;
  skills?: string[];
  experience?: string;
  appliedDate?: string;
  phone?: string;
  approved?: boolean;
  approvedBy?: string | null;
  approvedAt?: string | null;
  rejectedAt?: string | null;
  rejectionReason?: string | null;
}

const LOCAL_STORAGE_KEY = 'shaivika_realtime_instructors_v2';
const MOCK_INSTRUCTOR_EMAILS = [
  'sarah.j@stanford.edu',
  'm.vance@ai.research.org',
  'elena.r@framer.com'
];

class InstructorService {
  private getLocalInstructors(): InstructorUser[] {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed: InstructorUser[] = JSON.parse(saved);
        // Filter out legacy mock data
        return parsed.filter((i) => !MOCK_INSTRUCTOR_EMAILS.includes(i.email.toLowerCase()));
      }
    } catch (e) {
      console.warn('Failed to parse local instructors cache:', e);
    }
    return [];
  }

  private saveLocalInstructors(instructors: InstructorUser[]): void {
    const clean = instructors.filter((i) => !MOCK_INSTRUCTOR_EMAILS.includes(i.email.toLowerCase()));
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(clean));
  }

  /**
   * Get a fresh Firebase ID token from the currently logged-in user.
   * Falls back to localStorage token if no user is active.
   */
  private async getFreshToken(): Promise<string> {
    try {
      if (firebaseAuth?.currentUser) {
        const freshToken = await firebaseAuth.currentUser.getIdToken();
        if (freshToken) {
          localStorage.setItem('shaivika_auth_token', freshToken);
          localStorage.setItem('token', freshToken);
          return freshToken;
        }
      }
    } catch {}
    return localStorage.getItem('shaivika_auth_token') || localStorage.getItem('token') || '';
  }

  /**
   * Directly fetch all instructors from backend API using a FRESH auth token.
   */
  async fetchFirestoreInstructorsDirectly(): Promise<InstructorUser[]> {
    const currentLocal = this.getLocalInstructors();
    try {
      const apiBaseUrl = API_BASE_URL;
      // Always get a fresh token — never use expired cached token
      const token = await this.getFreshToken();

      console.log(`[INSTRUCTOR SERVICE] Fetching from: ${apiBaseUrl}/admin/instructors`);
      console.log(`[INSTRUCTOR SERVICE] Fresh token present: ${!!token}`);

      const response = await fetch(`${apiBaseUrl}/admin/instructors`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });

      console.log(`[INSTRUCTOR SERVICE] Backend response status: ${response.status}`);

      if (response.ok) {
        const json = await response.json();
        console.log(`[INSTRUCTOR SERVICE] Backend returned: success=${json.success}, count=${json.count}`);

        if (json.success && Array.isArray(json.data)) {
          const fetched: InstructorUser[] = json.data.map((data: any) => ({
            id: data.id || data.uid,
            name: data.fullName || data.name || data.displayName || 'Faculty Member',
            email: data.email || '',
            specialty: data.department || data.specialty || 'Linux & Systems Architecture',
            joined: data.createdAt
              ? new Date(data.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
              : 'Recently',
            assignedCourses: data.assignedCourses || 1,
            studentsCount: data.studentsCount || '0',
            rating: data.rating || 5.0,
            status: data.status || (data.approved ? 'approved' : 'pending'),
            approved: data.approved,
            avatar: data.photoURL || '',
            skills: data.skills || ['Linux', 'Git', 'Python'],
            experience: data.experience || 'Not Specified',
            appliedDate: data.createdAt || new Date().toISOString(),
            phone: data.phone || '',
            approvedBy: data.approvedBy || null,
            approvedAt: data.approvedAt || null,
            rejectedAt: data.rejectedAt || null,
            rejectionReason: data.rejectionReason || data.rejectReason || '',
          }));

          const combinedMap = new Map<string, InstructorUser>();
          fetched.forEach((inst) => combinedMap.set(inst.id, inst));
          currentLocal.forEach((inst) => {
            if (!combinedMap.has(inst.id)) combinedMap.set(inst.id, inst);
          });

          const finalInstructors = Array.from(combinedMap.values());
          console.log(`[INSTRUCTOR SERVICE] REST result: ${finalInstructors.length} total instructors`);
          this.saveLocalInstructors(finalInstructors);
          return finalInstructors;
        }
      } else {
        console.warn(`[INSTRUCTOR SERVICE] Backend returned ${response.status} — will use Firestore client queries.`);
      }
    } catch (e) {
      console.warn('[INSTRUCTOR SERVICE] REST fetch error:', e);
    }
    return currentLocal;
  }

  /**
   * One-shot Firestore getDocs fetch — reads users with role=instructor directly.
   * Used as an immediate data source before onSnapshot listeners warm up.
   */
  async fetchFromFirestoreDirectly(): Promise<InstructorUser[]> {
    if (!db) return [];
    try {
      const snap = await getDocs(query(collection(db, 'profiles'), where('role', '==', 'instructor')));
      return snap.docs
        .map((d) => this.mapRowToInstructor({ id: d.id, ...d.data() }))
        .filter((x): x is InstructorUser => x !== null);
    } catch {
      return [];
    }
  }

  private mapRowToInstructor(data: any): InstructorUser | null {
    const email = (data.email || '').toLowerCase();
    if (MOCK_INSTRUCTOR_EMAILS.includes(email)) return null;
    const statusRaw = ((data.status || '') as string).toLowerCase();
    const normalizedStatus: InstructorUser['status'] =
      statusRaw === 'approved' || data.approved === true ? 'approved'
        : statusRaw === 'rejected' ? 'rejected'
        : 'pending';

    return {
      id: data.id,
      name: data.full_name || data.name || 'Faculty Member',
      email: data.email || '',
      specialty: data.department || data.specialty || 'Linux & Systems Architecture',
      joined: data.created_at
        ? new Date(data.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : 'Recently',
      assignedCourses: data.assigned_courses || 1,
      studentsCount: data.students_count || '0',
      rating: data.rating || 5.0,
      status: normalizedStatus,
      approved: data.approved === true || normalizedStatus === 'approved',
      avatar: data.avatar_url || '',
      skills: data.skills || ['Linux', 'Git', 'Python'],
      experience: data.experience || 'Not Specified',
      appliedDate: data.created_at || new Date().toISOString(),
      phone: data.phone || '',
      approvedBy: data.approved_by || null,
      approvedAt: data.approved_at || null,
      rejectedAt: data.rejected_at || null,
      rejectionReason: data.rejection_reason || '',
    };
  }

  subscribeToInstructors(callback: (instructors: InstructorUser[]) => void): () => void {
    const localData = this.getLocalInstructors();
    callback(localData);

    this.fetchFromFirestoreDirectly().then((instructors) => {
      if (instructors.length > 0) callback(this.mergeWithLocal(instructors));
    });

    this.fetchFirestoreInstructorsDirectly().then((instructors) => {
      if (instructors.length > 0) callback(instructors);
    });

    if (!db) return () => {};

    try {
      const q = query(collection(db, 'profiles'), where('role', '==', 'instructor'));
      return onSnapshot(
        q,
        (snap) => {
          const instructors = snap.docs
            .map((d) => this.mapRowToInstructor({ id: d.id, ...d.data() }))
            .filter((x): x is InstructorUser => x !== null);
          if (instructors.length > 0) callback(this.mergeWithLocal(instructors));
        },
        () => {}
      );
    } catch {
      return () => {};
    }
  }

  /**
   * Merge a fetched list with localStorage, deduplicating by ID.
   */
  private mergeWithLocal(fetched: InstructorUser[]): InstructorUser[] {
    const localData = this.getLocalInstructors();
    const combined = new Map<string, InstructorUser>();
    fetched.forEach(i => combined.set(i.id, i));
    localData.forEach(i => { if (!combined.has(i.id)) combined.set(i.id, i); });
    const result = Array.from(combined.values());
    this.saveLocalInstructors(result);
    return result;
  }


  async addInstructor(name: string, email: string, specialty: string): Promise<InstructorUser> {
    let adminUid = 'admin_onboard';
    try {
      const cached = localStorage.getItem('shaivika_user');
      if (cached) adminUid = JSON.parse(cached)?.uid || adminUid;
    } catch {}
    const newInstructor: InstructorUser = {
      id: `inst_${Date.now()}`,
      name,
      email,
      specialty: specialty || 'Linux & System Architecture',
      joined: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      assignedCourses: 1,
      studentsCount: '0',
      rating: 5.0,
      status: 'approved',
      approved: true,
      approvedBy: adminUid,
      approvedAt: new Date().toISOString(),
    };

    const current = this.getLocalInstructors();
    const updated = [newInstructor, ...current];
    this.saveLocalInstructors(updated);

    if (db) {
      try {
        await setDoc(
          doc(db, 'profiles', newInstructor.id),
          {
            id: newInstructor.id,
            email: newInstructor.email,
            fullName: newInstructor.name,
            full_name: newInstructor.name,
            role: 'instructor',
            status: 'approved',
            updatedAt: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch {}
    }

    // Dispatch approval email via Express Nodemailer SMTP Server
    try {
      const apiBaseUrl = API_BASE_URL;
      const token = await this.getFreshToken();
      await fetch(`${apiBaseUrl}/email/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          eventType: 'INSTRUCTOR_APPROVAL',
          recipientEmail: newInstructor.email.toLowerCase().trim(),
          payload: {
            instructorName: newInstructor.name,
            email: newInstructor.email.toLowerCase().trim(),
            status: 'approved',
            portalUrl: `${window.location.origin}/auth/login`,
            comments: `Instructor account manually onboarded by Administrator. Specialty: ${newInstructor.specialty}.`,
          },
        }),
      });
      console.log(`[SMTP Email Sent] Manually onboarded instructor approval email sent to ${newInstructor.email}`);
    } catch (smtpErr) {
      console.warn('Backend Nodemailer SMTP instructor approval dispatch notice:', smtpErr);
    }

    // Notify students and platform in real-time about the new Assigned Instructor
    try {
      webNotificationService.notifyInstructorOnboarded(newInstructor.name, newInstructor.specialty);
      notificationService.addNotification({
        title: `👨‍🏫 New Assigned Instructor: ${newInstructor.name}`,
        desc: `${newInstructor.name} has joined as Assigned Instructor for ${newInstructor.specialty || 'Engineering Studies'}. Explore their courses and curriculum.`,
        type: 'info',
        link: '/dashboard/courses',
        recipientRole: 'all',
      });
    } catch (e) {
      console.warn('Instructor notification notice:', e);
    }

    return newInstructor;
  }

  async approveInstructor(id: string, adminUid: string): Promise<void> {
    const timestamp = new Date().toISOString();
    const updateData = {
      approved: true,
      status: 'approved' as const,
      isActive: true,
      approvedBy: adminUid,
      approvedAt: timestamp,
      rejectedAt: null,
      rejectionReason: null,
      updatedAt: timestamp,
    };

    // 1. Immediately update local storage and notify active listeners for zero latency
    const local = this.getLocalInstructors();
    const updatedLocal = local.map((inst) =>
      inst.id === id ? { ...inst, ...updateData } : inst
    );
    this.saveLocalInstructors(updatedLocal);

    if (db) {
      try { await updateDoc(doc(db, 'profiles', id), { status: 'approved', updatedAt: timestamp, updated_at: timestamp }); } catch {}
    }
    const target = updatedLocal.find((inst) => inst.id === id);
    if (target?.email) {
      try {
        webNotificationService.notifyInstructorOnboarded(target.name, target.specialty);
        notificationService.addNotification({
          title: `👨‍🏫 Verified Assigned Instructor: ${target.name}`,
          desc: `${target.name} has been verified and assigned to teach ${target.specialty || 'Technical Tracks'}.`,
          type: 'info',
          link: '/dashboard/courses',
          recipientRole: 'all',
        });
      } catch {}
    }
  }

  async rejectInstructor(id: string, adminUid: string, reason: string): Promise<void> {
    const timestamp = new Date().toISOString();
    const updateData = {
      approved: false,
      status: 'rejected' as const,
      isActive: false,
      rejectedAt: timestamp,
      rejectionReason: reason,
      approvedBy: null,
      approvedAt: null,
      updatedAt: timestamp,
    };

    // 1. Immediately update local storage
    const local = this.getLocalInstructors();
    const updatedLocal = local.map((inst) =>
      inst.id === id ? { ...inst, ...updateData } : inst
    );
    this.saveLocalInstructors(updatedLocal);

    if (db) {
      try { await updateDoc(doc(db, 'profiles', id), { status: 'rejected', updatedAt: timestamp, updated_at: timestamp }); } catch {}
    }
  }

  async updateInstructor(instructor: InstructorUser): Promise<void> {
    const current = this.getLocalInstructors();
    const existing = current.find((i) => i.id === instructor.id);
    const statusChanged = existing && existing.status !== instructor.status;

    const updated = current.map((i) => (i.id === instructor.id ? instructor : i));
    this.saveLocalInstructors(updated);

    if (db && instructor.id) {
      try {
        await updateDoc(doc(db, 'profiles', instructor.id), {
          fullName: instructor.name,
          full_name: instructor.name,
          email: instructor.email,
          status: instructor.status,
          updatedAt: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      } catch {}
    }

    if (statusChanged) {
      try {
        const apiBaseUrl = API_BASE_URL;
        await fetch(`${apiBaseUrl}/email/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventType: 'INSTRUCTOR_APPROVAL',
            recipientEmail: instructor.email.toLowerCase().trim(),
            payload: {
              instructorName: instructor.name,
              email: instructor.email.toLowerCase().trim(),
              status: instructor.status === 'approved' ? 'approved' : 'rejected',
              portalUrl: `${window.location.origin}/auth/login`,
              comments: `Instructor status updated by Administrator to ${instructor.status}.`,
            },
          }),
        });
      } catch (smtpErr) {
        console.warn('Backend Nodemailer SMTP instructor update status email notice:', smtpErr);
      }
    }
  }

  async deleteInstructor(id: string): Promise<void> {
    const current = this.getLocalInstructors();
    const updated = current.filter((i) => i.id !== id);
    this.saveLocalInstructors(updated);

    if (db && id) {
      try { await deleteDoc(doc(db, 'profiles', id)); } catch {}
    }
  }
}

export const instructorService = new InstructorService();
