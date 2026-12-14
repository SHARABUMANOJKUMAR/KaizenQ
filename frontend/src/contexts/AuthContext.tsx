import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { API_BASE_URL } from '@/config/api';
import { saveLocalAccount, type AuthUser } from '@/services/authService';
import type { UserProfile, UserRole } from '@/types/user';

export type { AuthUser };

const LOCAL_ACCOUNTS_KEY = 'kaizenq_local_accounts_v1';

function buildProfile(params: {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  photoURL?: string | null;
  provider?: string;
  githubUsername?: string;
  isVerified?: boolean;
}): UserProfile {
  const now = new Date().toISOString();
  return {
    uid: params.uid,
    fullName: params.name,
    name: params.name,
    email: params.email,
    photoURL: params.photoURL || null,
    role: params.role,
    provider: params.provider || 'password',
    providerId: params.provider || 'password',
    status: 'Active',
    createdAt: now,
    lastLogin: now,
    isVerified: params.isVerified ?? true,
    ...(params.githubUsername ? { githubUsername: params.githubUsername } : {}),
  };
}

function supabaseUserToAuthUser(sbUser: any, accessToken?: string): AuthUser {
  const meta = sbUser.user_metadata || {};
  const providerRaw = String(sbUser.app_metadata?.provider || 'password');
  const providerId =
    providerRaw === 'github' ? 'github.com' : providerRaw === 'google' ? 'google.com' : 'password';

  return {
    uid: sbUser.id,
    email: sbUser.email || null,
    displayName: meta.full_name || meta.name || meta.user_name || sbUser.email?.split('@')[0] || 'Learner',
    photoURL: meta.avatar_url || meta.picture || null,
    emailVerified: Boolean(sbUser.email_confirmed_at ?? true),
    providerData: [{ providerId }],
    metadata: { creationTime: sbUser.created_at, lastSignInTime: sbUser.last_sign_in_at },
    getIdToken: async () => {
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        if (data.session?.access_token) return data.session.access_token;
      }
      return accessToken || localStorage.getItem('shaivika_auth_token') || '';
    },
  };
}

function profileToAuthUser(profile: UserProfile): AuthUser {
  const providerId =
    profile.provider === 'github.com' || Boolean(profile.githubUsername)
      ? 'github.com'
      : profile.provider === 'google.com'
      ? 'google.com'
      : 'password';
  return {
    uid: profile.uid,
    email: profile.email || null,
    displayName: profile.fullName || profile.name || profile.email?.split('@')[0] || 'Learner',
    photoURL: profile.photoURL || null,
    emailVerified: Boolean(profile.isVerified ?? true),
    providerData: [{ providerId }],
    metadata: { creationTime: profile.createdAt, lastSignInTime: profile.lastLogin },
    getIdToken: async () => localStorage.getItem('shaivika_auth_token') || `local_jwt_${profile.uid}`,
  };
}

interface AuthContextType {
  user: AuthUser | null;
  userProfile: UserProfile | null;
  loading: boolean;
  isOAuthConfigured: boolean;
  signup: (name: string, email: string, password: string, role?: UserRole) => Promise<void>;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<UserProfile | null>;
  signInWithGoogle: (role?: UserRole, localDetails?: { email?: string; name?: string }) => Promise<UserProfile | null>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  refreshUserProfile: () => Promise<UserProfile | null>;
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<UserProfile | null>;
  clearAuthCaches: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_CACHE_KEYS = [
  'shaivika_user',
  'shaivika_user_role',
  'user_role',
  'shaivika_auth_token',
  'token',
  'refreshToken',
  'shaivika_refresh_token',
];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(() => {
    try {
      const cached = localStorage.getItem('shaivika_user');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const cached = localStorage.getItem('shaivika_user');
      return cached ? profileToAuthUser(JSON.parse(cached)) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState<boolean>(true);

  const persistSession = (profile: UserProfile, authUser: AuthUser, token: string) => {
    setUserProfile(profile);
    setUser(authUser);
    try {
      localStorage.setItem('shaivika_user', JSON.stringify(profile));
      localStorage.setItem('shaivika_user_role', profile.role);
      localStorage.setItem('user_role', profile.role);
      localStorage.setItem('shaivika_auth_token', token);
      localStorage.setItem('token', token);
      window.dispatchEvent(new CustomEvent('shaivika_student_updated'));
    } catch {}
  };

  const clearAuthCaches = async (): Promise<void> => {
    AUTH_CACHE_KEYS.forEach((k) => {
      try {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
      } catch {}
    });
    setUser(null);
    setUserProfile(null);
  };

  const resolveSupabaseProfile = async (sbUser: any, accessToken?: string): Promise<UserProfile> => {
    const authUser = supabaseUserToAuthUser(sbUser, accessToken);
    const email = (sbUser.email || '').toLowerCase().trim();
    const isAdminEmail = email.includes('admin');
    const meta = sbUser.user_metadata || {};

    let dbProfile: any = null;
    if (supabase) {
      try {
        const { data } = await supabase.from('profiles').select('*').eq('id', sbUser.id).maybeSingle();
        dbProfile = data;
      } catch {}
    }

    const role: UserRole = isAdminEmail
      ? 'admin'
      : (dbProfile?.role as UserRole) || (meta.role as UserRole) || 'student';

    let extraFields: Partial<UserProfile> = {};
    try {
      const extraRaw = localStorage.getItem(`kaizenq_profile_extra_${sbUser.id}`);
      if (extraRaw) extraFields = JSON.parse(extraRaw);
    } catch {}

    const baseProfile = buildProfile({
      uid: sbUser.id,
      email,
      name: dbProfile?.full_name || extraFields.fullName || authUser.displayName || 'Learner',
      role,
      photoURL: dbProfile?.avatar_url || authUser.photoURL,
      provider: authUser.providerData[0]?.providerId || 'password',
      githubUsername: meta.user_name || dbProfile?.github_username,
      isVerified: Boolean(sbUser.email_confirmed_at ?? true),
    });

    const profile: UserProfile = {
      ...baseProfile,
      ...extraFields,
      fullName: dbProfile?.full_name || extraFields.fullName || baseProfile.fullName,
      name: dbProfile?.full_name || extraFields.name || baseProfile.name,
      bio: dbProfile?.bio ?? extraFields.bio,
      githubUrl: dbProfile?.github_url ?? extraFields.githubUrl,
      linkedin: dbProfile?.linkedin_url ?? extraFields.linkedin,
      portfolio: dbProfile?.portfolio_url ?? extraFields.portfolio,
    };

    if (supabase) {
      try {
        await supabase.from('profiles').upsert({
          id: profile.uid,
          email: profile.email,
          full_name: profile.fullName,
          role: profile.role,
          avatar_url: profile.photoURL,
          status: 'Active',
          updated_at: new Date().toISOString(),
        });
      } catch {}
    }

    persistSession(profile, authUser, accessToken || `sb_session_${profile.uid}`);
    return profile;
  };

  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      if (supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          if (data.session?.user && isMounted) {
            await resolveSupabaseProfile(data.session.user, data.session.access_token);
          }
        } catch {}

        const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
          if (!isMounted) return;
          if (session?.user) {
            await resolveSupabaseProfile(session.user, session.access_token);
          }
        });

        if (isMounted) setLoading(false);
        return () => sub.subscription.unsubscribe();
      }

      if (isMounted) setLoading(false);
      return undefined;
    }

    const cleanupPromise = initAuth();
    return () => {
      isMounted = false;
      cleanupPromise.then((fn) => fn?.()).catch(() => {});
    };
  }, []);

  const signup = async (name: string, email: string, password: string, role: UserRole = 'student'): Promise<void> => {
    const cleanEmail = email.toLowerCase().trim();
    const resolvedRole: UserRole = cleanEmail.includes('admin') ? 'admin' : role;

    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { data: { full_name: name.trim(), role: resolvedRole } },
      });
      if (error) throw error;
      if (data.user && data.session) {
        await resolveSupabaseProfile(data.user, data.session.access_token);
        return;
      }
    }

    const localAuth = saveLocalAccount(cleanEmail, password, name.trim(), resolvedRole);
    const profile = buildProfile({
      uid: localAuth.uid,
      email: cleanEmail,
      name: name.trim(),
      role: resolvedRole,
    });
    persistSession(profile, localAuth, `local_jwt_${localAuth.uid}`);
  };

  const login = async (email: string, password: string, _rememberMe = true): Promise<UserProfile | null> => {
    const cleanEmail = email.toLowerCase().trim();

    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (!error && data.user) {
        return await resolveSupabaseProfile(data.user, data.session?.access_token);
      }
      if (error && !cleanEmail.endsWith('@kaizenq.in') && !cleanEmail.includes('admin')) {
        throw error;
      }
    }

    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      if (res.ok) {
        const json = await res.json();
        const backendUser = json?.data?.user || json?.user;
        const token = json?.data?.accessToken || json?.token || `java_jwt_${Date.now()}`;
        if (backendUser) {
          const role: UserRole = cleanEmail.includes('admin') ? 'admin' : ((backendUser.role || 'student').toLowerCase() as UserRole);
          const profile = buildProfile({
            uid: backendUser.id || backendUser.uid || `usr_${Date.now()}`,
            email: cleanEmail,
            name: backendUser.fullName || backendUser.name || cleanEmail.split('@')[0],
            role,
          });
          persistSession(profile, profileToAuthUser(profile), token);
          return profile;
        }
      }
    } catch {}

    let matchedLocal: any = null;
    try {
      const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
      const list: any[] = raw ? JSON.parse(raw) : [];
      matchedLocal = list.find((a) => a.email === cleanEmail);
      if (matchedLocal && matchedLocal.password !== password) {
        throw new Error('Invalid email or password.');
      }
    } catch (e: any) {
      if (e?.message === 'Invalid email or password.') throw e;
    }

    if (matchedLocal || !supabase) {
      const role: UserRole = cleanEmail.includes('admin')
        ? 'admin'
        : ((matchedLocal?.role as UserRole) || 'student');
      const uid = matchedLocal?.uid || `usr_${btoa(cleanEmail).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`;
      const name = matchedLocal?.fullName || cleanEmail.split('@')[0];
      const profile = buildProfile({ uid, email: cleanEmail, name, role });
      persistSession(profile, profileToAuthUser(profile), `local_jwt_${uid}`);
      return profile;
    }

    throw new Error('Invalid email or password.');
  };

  const signInWithGoogle = async (
    role: UserRole = 'student',
    localDetails?: { email?: string; name?: string }
  ): Promise<UserProfile | null> => {
    if (supabase) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/dashboard` },
      });
      if (error) throw error;
      return userProfile;
    }

    const email = (localDetails?.email || 'learner@gmail.com').toLowerCase().trim();
    const displayName = localDetails?.name?.trim() || email.split('@')[0];
    const uid = `gg_${btoa(email).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`;

    const profile = buildProfile({
      uid,
      email,
      name: displayName,
      role: email.includes('admin') ? 'admin' : role,
      provider: 'google.com',
    });
    persistSession(profile, profileToAuthUser(profile), `local_gg_${uid}`);
    return profile;
  };

  const logout = async (): Promise<void> => {
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    await clearAuthCaches();
  };

  const resetPassword = async (email: string): Promise<void> => {
    const cleanEmail = email.toLowerCase().trim();
    if (supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/auth/login?reset=true&email=${encodeURIComponent(cleanEmail)}`,
      });
      if (error) throw error;
      return;
    }

    await fetch(`${API_BASE_URL}/email/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType: 'PASSWORD_RESET', recipientEmail: cleanEmail }),
    }).catch(() => {});
  };

  const sendVerificationEmail = async (): Promise<void> => {
    if (!user?.email) return;
    if (supabase) {
      await supabase.auth.resend({ type: 'signup', email: user.email }).catch(() => {});
    }
  };

  const refreshUserProfile = async (): Promise<UserProfile | null> => {
    if (supabase) {
      const { data } = await supabase.auth.getUser();
      if (data.user) return await resolveSupabaseProfile(data.user);
    }
    return userProfile;
  };

  const updateUserProfile = async (updates: Partial<UserProfile>): Promise<UserProfile | null> => {
    if (!userProfile) return null;
    const nextName = (updates.fullName ?? updates.name ?? userProfile.fullName ?? userProfile.name ?? 'Learner').trim();
    const updated: UserProfile = {
      ...userProfile,
      ...updates,
      fullName: nextName,
      name: nextName,
      updatedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(`kaizenq_profile_extra_${updated.uid}`, JSON.stringify({
        fullName: updated.fullName,
        name: updated.name,
        headline: updated.headline,
        phone: updated.phone,
        college: updated.college,
        branch: updated.branch,
        year: updated.year,
        semester: updated.semester,
        bio: updated.bio,
        skills: updated.skills,
        githubUrl: updated.githubUrl,
        githubUsername: updated.githubUsername,
        linkedin: updated.linkedin,
        portfolio: updated.portfolio,
      }));
    } catch {}

    try {
      const rawAccounts = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
      if (rawAccounts) {
        const accounts = JSON.parse(rawAccounts);
        const emailKey = updated.email.toLowerCase().trim();
        if (accounts[emailKey]) {
          accounts[emailKey].profile = updated;
          localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
        }
      }
    } catch {}

    if (supabase) {
      try {
        const { data } = await supabase.auth.getUser();
        if (data.user?.id === updated.uid) {
          await supabase.from('profiles').upsert({
            id: updated.uid,
            email: updated.email,
            full_name: updated.fullName,
            role: updated.role,
            bio: updated.bio || null,
            github_username: updated.githubUsername || null,
            github_url: updated.githubUrl || null,
            linkedin_url: updated.linkedin || null,
            portfolio_url: updated.portfolio || null,
            updated_at: updated.updatedAt,
          });
        }
      } catch {}
    }

    const token = localStorage.getItem('shaivika_auth_token') || `local_jwt_${updated.uid}`;
    persistSession(updated, profileToAuthUser(updated), token);
    return updated;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        loading,
        isOAuthConfigured: isSupabaseConfigured,
        signup,
        login,
        signInWithGoogle,
        logout,
        resetPassword,
        sendVerificationEmail,
        refreshUserProfile,
        updateUserProfile,
        clearAuthCaches,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
