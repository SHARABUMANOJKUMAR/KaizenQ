import { API_BASE_URL } from '@/config/api';
import { apiClient } from '@/services/apiClient';
import { supabase } from '@/lib/supabase';

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  providerData: Array<{ providerId: string }>;
  metadata?: { creationTime?: string; lastSignInTime?: string };
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
}

const LOCAL_ACCOUNTS_KEY = 'kaizenq_local_accounts_v1';

export const getFriendlyAuthErrorMessage = (error: any): string => {
  const msg = String(error?.message || '').toLowerCase();
  if (msg.includes('already registered') || msg.includes('already exists')) {
    return 'An account with this email address already exists. Please login instead.';
  }
  if (msg.includes('password') && msg.includes('least')) {
    return 'Password is too weak. Please use a stronger password with at least 8 characters.';
  }
  if (msg.includes('invalid login credentials') || msg.includes('invalid email')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (msg.includes('network') || msg.includes('fetch')) {
    return 'Network request failed. Please check your internet connection and try again.';
  }
  return error?.message || 'Authentication request failed. Please try again.';
};

export function saveLocalAccount(email: string, password: string, fullName: string, role = 'student'): AuthUser {
  const cleanEmail = email.toLowerCase().trim();
  const uid = `usr_${btoa(cleanEmail).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`;
  const now = new Date().toISOString();

  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    const list: any[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((a) => a.email === cleanEmail);
    const record = { uid, email: cleanEmail, password, fullName, role, createdAt: now };
    if (idx >= 0) list[idx] = { ...list[idx], ...record };
    else list.push(record);
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(list));
  } catch {}

  return {
    uid,
    email: cleanEmail,
    displayName: fullName || cleanEmail.split('@')[0],
    photoURL: null,
    emailVerified: true,
    providerData: [{ providerId: 'password' }],
    metadata: { creationTime: now, lastSignInTime: now },
    getIdToken: async () => localStorage.getItem('shaivika_auth_token') || `local_jwt_${uid}`,
  };
}

export class AuthService {
  public async registerStudentUser(email: string, pass: string, fullName?: string): Promise<AuthUser> {
    const cleanEmail = email.toLowerCase().trim();
    const resolvedName = (fullName || cleanEmail.split('@')[0]).trim();

    try {
      let authUser: AuthUser | null = null;

      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: pass,
          options: {
            data: { full_name: resolvedName, role: 'student' },
          },
        });
        if (error) throw error;
        if (data.user) {
          authUser = {
            uid: data.user.id,
            email: data.user.email || cleanEmail,
            displayName: resolvedName,
            photoURL: data.user.user_metadata?.avatar_url || null,
            emailVerified: Boolean(data.user.email_confirmed_at),
            providerData: [{ providerId: 'password' }],
            metadata: { creationTime: data.user.created_at, lastSignInTime: data.user.last_sign_in_at },
            getIdToken: async () => data.session?.access_token || localStorage.getItem('shaivika_auth_token') || '',
          };
        }
        await supabase.auth.signOut().catch(() => {});
      }

      if (!authUser) {
        authUser = saveLocalAccount(cleanEmail, pass, resolvedName, 'student');
      }

      // Optional Java backend welcome email notification
      try {
        await fetch(`${API_BASE_URL}/email/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventType: 'REGISTRATION_PENDING',
            recipientEmail: cleanEmail,
            payload: {
              studentName: resolvedName,
              email: cleanEmail,
              status: 'Active',
            },
          }),
        });
      } catch {}

      return authUser;
    } catch (error: any) {
      throw new Error(getFriendlyAuthErrorMessage(error));
    }
  }

  public async resendVerificationEmail(userEmail?: string, fullName?: string): Promise<void> {
    const targetEmail = userEmail?.toLowerCase().trim();
    if (!targetEmail) return;

    if (supabase) {
      try {
        await supabase.auth.resend({ type: 'signup', email: targetEmail });
      } catch {}
    }

    try {
      const verificationUrl = `${window.location.origin}/auth/login?verified=true&email=${encodeURIComponent(targetEmail)}`;
      await fetch(`${API_BASE_URL}/email/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: 'REGISTRATION_PENDING',
          recipientEmail: targetEmail,
          payload: {
            studentName: fullName || targetEmail.split('@')[0],
            email: targetEmail,
            verificationUrl,
          },
        }),
      });
    } catch {}
  }

  public async registerWithBackend(email: string, password: string, fullName: string, role?: string) {
    const res = await apiClient.post('/auth/register', {
      email,
      password,
      fullName,
      role: role || 'STUDENT',
    });
    if (res.data?.success && res.data?.data) {
      const { accessToken, refreshToken, user } = res.data.data;
      if (accessToken) {
        localStorage.setItem('token', accessToken);
        localStorage.setItem('shaivika_auth_token', accessToken);
      }
      if (refreshToken) {
        localStorage.setItem('refreshToken', refreshToken);
        localStorage.setItem('shaivika_refresh_token', refreshToken);
      }
      return user;
    }
    throw new Error(res.data?.message || 'Registration failed');
  }

  public async loginWithBackend(email: string, password: string) {
    const res = await apiClient.post('/auth/login', { email, password });
    if (res.data?.success && res.data?.data) {
      const { accessToken, refreshToken, user } = res.data.data;
      if (accessToken) {
        localStorage.setItem('token', accessToken);
        localStorage.setItem('shaivika_auth_token', accessToken);
      }
      if (refreshToken) {
        localStorage.setItem('refreshToken', refreshToken);
        localStorage.setItem('shaivika_refresh_token', refreshToken);
      }
      return user;
    }
    throw new Error(res.data?.message || 'Login failed');
  }

  public async getCurrentUser() {
    const res = await apiClient.get('/auth/me');
    return res.data?.data;
  }
}

export const authService = new AuthService();
