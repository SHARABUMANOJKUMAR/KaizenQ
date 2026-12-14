import { supabase } from '@/lib/supabase';
import type { UserProfile, UserRole, UserStatus, UserStatistics } from '@/types/user';

const LOCAL_USERS_KEY = 'shaivika_admin_users_v3';

export class UserService {
  private static instance: UserService;

  private constructor() {}

  public static getInstance(): UserService {
    if (!UserService.instance) {
      UserService.instance = new UserService();
    }
    return UserService.instance;
  }

  /**
   * Calculate UserStatistics metrics from current users list
   */
  public calculateStatistics(users: UserProfile[]): UserStatistics {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

    let totalStudents = 0;
    let totalInstructors = 0;
    let totalAdmins = 0;
    let activeUsers = 0;
    let verifiedUsers = 0;
    let newToday = 0;
    let newThisWeek = 0;

    users.forEach((u) => {
      const role = (u.role || 'student').toLowerCase();
      if (role === 'admin') totalAdmins++;
      else if (role === 'instructor') totalInstructors++;
      else totalStudents++;

      if (u.status !== 'Blocked') activeUsers++;
      if (u.isVerified) verifiedUsers++;

      const createdMs = u.createdAt ? new Date(u.createdAt).getTime() : 0;
      if (createdMs >= startOfToday) newToday++;
      if (createdMs >= sevenDaysAgo) newThisWeek++;
    });

    return {
      totalUsers: users.length,
      totalStudents,
      totalInstructors,
      totalAdmins,
      activeUsers,
      verifiedUsers,
      newToday,
      newThisWeek,
    };
  }

  /**
   * Read local users cache merged with real-time student registrations
   */
  public getLocalUsers(): UserProfile[] {
    const userMap = new Map<string, UserProfile>();

    // 1. Add stored admin users
    try {
      const raw = localStorage.getItem(LOCAL_USERS_KEY);
      if (raw) {
        const parsed: UserProfile[] = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((u) => {
            if (u.email || u.uid) userMap.set((u.email || u.uid).toLowerCase(), u);
          });
        }
      }
    } catch (e) {
      console.warn('Failed to parse local users:', e);
    }

    // 2. Add real-time student roster
    try {
      const studentRaw = localStorage.getItem('shaivika_realtime_students_v3');
      if (studentRaw) {
        const students = JSON.parse(studentRaw);
        if (Array.isArray(students)) {
          students.forEach((s: any) => {
            if (s.email) {
              const emailLower = s.email.toLowerCase();
              if (!userMap.has(emailLower)) {
                userMap.set(emailLower, {
                  uid: s.id || `st_${Date.now()}`,
                  fullName: s.name || emailLower.split('@')[0],
                  name: s.name || emailLower.split('@')[0],
                  email: s.email,
                  photoURL: s.photoURL || null,
                  role: 'student',
                  status: s.status === 'Suspended' ? 'Blocked' : 'Active',
                  provider: s.provider === 'github.com' ? 'github.com' : 'password',
                  createdAt: s.createdAt || new Date().toISOString(),
                  isVerified: true,
                  enrolledCoursesCount: s.courses || 1,
                } as UserProfile);
              }
            }
          });
        }
      }
    } catch (e) {
      console.warn('Failed to merge student users:', e);
    }

    return Array.from(userMap.values());
  }

  /**
   * Save local users cache
   */
  public saveLocalUsers(users: UserProfile[]): void {
    try {
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('shaivika_admin_users_updated'));
      }
    } catch (e) {
      console.warn('Failed to save local users:', e);
    }
  }

  /**
   * Subscribe to Real-Time Firestore Users Collection
   */
  public subscribeToUsers(callback: (users: UserProfile[], stats: UserStatistics) => void): () => void {
    const handleUpdate = () => {
      const localData = this.getLocalUsers();
      callback(localData, this.calculateStatistics(localData));
    };

    handleUpdate();

    if (typeof window !== 'undefined') {
      window.addEventListener('shaivika_student_updated', handleUpdate);
      window.addEventListener('shaivika_admin_users_updated', handleUpdate);
      window.addEventListener('storage', handleUpdate);
    }

    const sb = supabase;
    if (!sb) {
      return () => {
        if (typeof window !== 'undefined') {
          window.removeEventListener('shaivika_student_updated', handleUpdate);
          window.removeEventListener('shaivika_admin_users_updated', handleUpdate);
          window.removeEventListener('storage', handleUpdate);
        }
      };
    }

    const syncRemote = async () => {
      try {
        const { data } = await sb.from('profiles').select('*');
        if (Array.isArray(data) && data.length > 0) {
          const remoteUsers: UserProfile[] = data.map((row: any) => {
            const email = (row.email || '').toLowerCase();
            const fullName = row.full_name || row.name || email.split('@')[0] || 'Platform User';
            return {
              uid: row.id,
              fullName,
              name: fullName,
              email: row.email || '',
              photoURL: row.avatar_url || null,
              role: ((row.role || 'student').toLowerCase()) as UserRole,
              provider: row.github_username ? 'github.com' : 'password',
              status: (row.status || 'Active') as UserStatus,
              branch: row.branch || 'AI & Computer Science',
              year: row.year || '4th Year',
              skills: row.skills || ['Python', 'Machine Learning', 'React', 'TypeScript'],
              createdAt: row.created_at || new Date().toISOString(),
              updatedAt: row.updated_at || new Date().toISOString(),
              isVerified: true,
            };
          });
          const localOnly = this.getLocalUsers().filter(
            (lu) => !remoteUsers.some((ru) => ru.email.toLowerCase() === (lu.email || '').toLowerCase())
          );
          const merged = [...remoteUsers, ...localOnly];
          this.saveLocalUsers(merged);
          callback(merged, this.calculateStatistics(merged));
        }
      } catch {}
    };

    void syncRemote();
    const channel = sb
      .channel('users-profiles')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        void syncRemote();
      })
      .subscribe();

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('shaivika_student_updated', handleUpdate);
        window.removeEventListener('shaivika_admin_users_updated', handleUpdate);
        window.removeEventListener('storage', handleUpdate);
      }
      supabase?.removeChannel(channel);
    };
  }

  public async getUser(uid: string): Promise<UserProfile | null> {
    if (supabase) {
      try {
        const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
        if (data) {
          const email = (data.email || '').toLowerCase();
          const fullName = data.full_name || email.split('@')[0] || 'Platform User';
          return {
            uid: data.id,
            fullName,
            name: fullName,
            email: data.email || '',
            photoURL: data.avatar_url || null,
            role: ((data.role || 'student').toLowerCase()) as UserRole,
            provider: 'password',
            status: (data.status || 'Active') as UserStatus,
            createdAt: data.created_at || new Date().toISOString(),
            updatedAt: data.updated_at || new Date().toISOString(),
            isVerified: true,
          };
        }
      } catch {}
    }

    const localUsers = this.getLocalUsers();
    return localUsers.find((u) => u.uid === uid) || null;
  }

  public async updateUser(uid: string, data: Partial<UserProfile>): Promise<void> {
    const payload: Partial<UserProfile> = {
      ...data,
      updatedAt: new Date().toISOString(),
    };

    const localUsers = this.getLocalUsers();
    const updated = localUsers.map((u) => (u.uid === uid ? { ...u, ...payload } : u));
    this.saveLocalUsers(updated);

    if (supabase) {
      try {
        await supabase
          .from('profiles')
          .update({
            ...(data.fullName ? { full_name: data.fullName } : {}),
            ...(data.role ? { role: data.role } : {}),
            ...(data.status ? { status: data.status } : {}),
            updated_at: new Date().toISOString(),
          })
          .eq('id', uid);
      } catch {}
    }
  }

  /**
   * Admin Change User Role
   */
  public async changeRole(uid: string, newRole: UserRole): Promise<void> {
    await this.updateUser(uid, { role: newRole });
  }

  /**
   * Admin Block User
   */
  public async blockUser(uid: string): Promise<void> {
    await this.updateUser(uid, { status: 'Blocked' });
  }

  /**
   * Admin Unblock User
   */
  public async unblockUser(uid: string): Promise<void> {
    await this.updateUser(uid, { status: 'Active' });
  }

  /**
   * Delete User Account
   */
  public async deleteUser(uid: string): Promise<void> {
    const localUsers = this.getLocalUsers();
    const updated = localUsers.filter((u) => u.uid !== uid);
    this.saveLocalUsers(updated);

    if (supabase) {
      try { await supabase.from('profiles').delete().eq('id', uid); } catch {}
    }
  }
}

export const userService = UserService.getInstance();
