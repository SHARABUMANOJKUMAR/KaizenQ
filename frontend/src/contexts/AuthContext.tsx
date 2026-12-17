import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, firebaseAuth, githubAuthProvider, isFirebaseConfigured } from '@/lib/firebase';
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
  signup: (
    name: string,
    email: string,
    password: string,
    role?: UserRole,
    extraProfile?: Partial<UserProfile>
  ) => Promise<void>;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<UserProfile | null>;
  signInWithGithub: (role?: UserRole, localDetails?: { email?: string; name?: string }) => Promise<UserProfile | null>;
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

  const resolveFirebaseUser = async (
    fbUser: FirebaseUser,
    roleHint: UserRole = 'student',
    githubUsername?: string,
    extraProfile?: Partial<UserProfile>
  ): Promise<UserProfile> => {
    const email = (fbUser.email || `${fbUser.uid}@users.noreply.github.com`).toLowerCase();
    const providerId =
      fbUser.providerData?.find((p) => p.providerId === 'github.com')?.providerId ||
      (githubUsername ? 'github.com' : 'password');

    let extraFields: Partial<UserProfile> = {};
    try {
      const extraRaw = localStorage.getItem(`kaizenq_profile_extra_${fbUser.uid}`);
      if (extraRaw) extraFields = JSON.parse(extraRaw);
    } catch {}

    const immediateExtra = { ...extraFields, ...(extraProfile || {}) };
    const role: UserRole = email.includes('admin')
      ? 'admin'
      : (immediateExtra.role as UserRole) || roleHint;
    const displayName =
      immediateExtra.fullName ||
      immediateExtra.name ||
      fbUser.displayName ||
      githubUsername ||
      email.split('@')[0] ||
      'Learner';

    const buildMergedProfile = (extra: Partial<UserProfile>): UserProfile => {
      const resolvedRole: UserRole = email.includes('admin')
        ? 'admin'
        : (extra.role as UserRole) || roleHint;
      const resolvedName =
        extra.fullName ||
        extra.name ||
        fbUser.displayName ||
        githubUsername ||
        email.split('@')[0] ||
        'Learner';

      const base = buildProfile({
        uid: fbUser.uid,
        email,
        name: resolvedName,
        role: resolvedRole,
        photoURL: extra.photoURL || fbUser.photoURL,
        provider: providerId,
        githubUsername: githubUsername || extra.githubUsername,
        isVerified: Boolean(fbUser.emailVerified ?? true),
      });

      return {
        ...base,
        ...extra,
        uid: fbUser.uid,
        email,
        fullName: resolvedName,
        name: resolvedName,
        role: resolvedRole,
        provider: providerId,
        providerId,
        updatedAt: new Date().toISOString(),
      };
    };

    const immediateProfile = buildMergedProfile(immediateExtra);
    const authUser: AuthUser = {
      uid: fbUser.uid,
      email: fbUser.email || email,
      displayName,
      photoURL: immediateProfile.photoURL || fbUser.photoURL || null,
      emailVerified: Boolean(fbUser.emailVerified ?? true),
      providerData: [{ providerId }],
      metadata: {
        creationTime: fbUser.metadata?.creationTime,
        lastSignInTime: fbUser.metadata?.lastSignInTime,
      },
      getIdToken: () => fbUser.getIdToken(),
    };

    const cachedToken = localStorage.getItem('shaivika_auth_token') || `fb_session_${fbUser.uid}`;
    persistSession(immediateProfile, authUser, cachedToken);

    // Sync token & Firestore profile in the background so authentication never blocks UI navigation
    void (async () => {
      try {
        const freshToken = await fbUser.getIdToken().catch(() => cachedToken);
        let firestoreProfile: Partial<UserProfile> = {};
        if (db) {
          try {
            const snap = await getDoc(doc(db, 'profiles', fbUser.uid));
            if (snap.exists()) {
              firestoreProfile = snap.data() as Partial<UserProfile>;
            }
          } catch {}
        }

        const syncedProfile = buildMergedProfile({
          ...firestoreProfile,
          ...extraFields,
          ...(extraProfile || {}),
        });

        if (db) {
          try {
            await setDoc(
              doc(db, 'profiles', syncedProfile.uid),
              {
                ...syncedProfile,
                id: syncedProfile.uid,
                full_name: syncedProfile.fullName,
                avatar_url: syncedProfile.photoURL || null,
                github_url: syncedProfile.githubUrl || '',
                linkedin_url: syncedProfile.linkedin || '',
                portfolio_url: syncedProfile.portfolio || '',
              },
              { merge: true }
            );
          } catch {}
        }

        persistSession(syncedProfile, authUser, freshToken);
      } catch {}
    })();

    return immediateProfile;
  };

  useEffect(() => {
    let isMounted = true;
    const cleanups: Array<() => void> = [];

    async function initAuth() {
      if (firebaseAuth) {
        getRedirectResult(firebaseAuth)
          .then(async (res) => {
            if (!isMounted || !res?.user) return;
            const screenName = (res as any)?._tokenResponse?.screenName as string | undefined;
            await resolveFirebaseUser(res.user, 'student', screenName || res.user.displayName || undefined);
          })
          .catch(() => {});

        const unsubFb = onAuthStateChanged(firebaseAuth, async (fbUser) => {
          if (!isMounted || !fbUser) return;
          const githubUsername =
            fbUser.providerData?.find((p) => p.providerId === 'github.com')?.displayName ||
            fbUser.displayName ||
            undefined;
          await resolveFirebaseUser(fbUser, 'student', githubUsername);
        });
        cleanups.push(unsubFb);
      }

      if (isMounted) setLoading(false);
    }

    initAuth();
    return () => {
      isMounted = false;
      cleanups.forEach((fn) => fn());
    };
  }, []);

  const signup = async (
    name: string,
    email: string,
    password: string,
    role: UserRole = 'student',
    extraProfile?: Partial<UserProfile>
  ): Promise<void> => {
    const cleanEmail = email.toLowerCase().trim();
    const resolvedRole: UserRole = cleanEmail.includes('admin') ? 'admin' : role;

    if (firebaseAuth) {
      const cred = await createUserWithEmailAndPassword(firebaseAuth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
      await sendEmailVerification(cred.user).catch(() => {});
      await resolveFirebaseUser(cred.user, resolvedRole, extraProfile?.githubUsername, {
        ...extraProfile,
        fullName: name.trim(),
        name: name.trim(),
      });
      return;
    }

    const localAuth = saveLocalAccount(cleanEmail, password, name.trim(), resolvedRole);
    const profile: UserProfile = {
      ...buildProfile({
        uid: localAuth.uid,
        email: cleanEmail,
        name: name.trim(),
        role: resolvedRole,
        provider: 'password',
      }),
      ...(extraProfile || {}),
      uid: localAuth.uid,
      email: cleanEmail,
      fullName: name.trim(),
      name: name.trim(),
    };
    persistSession(profile, localAuth, `local_jwt_${localAuth.uid}`);
  };

  const login = async (email: string, password: string, _rememberMe = true): Promise<UserProfile | null> => {
    const cleanEmail = email.toLowerCase().trim();

    if (firebaseAuth) {
      try {
        const cred = await signInWithEmailAndPassword(firebaseAuth, cleanEmail, password);
        return await resolveFirebaseUser(cred.user);
      } catch (err: any) {
        if (!cleanEmail.endsWith('@kaizenq.in') && !cleanEmail.includes('admin')) {
          throw err;
        }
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

    if (matchedLocal || !firebaseAuth) {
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

  const signInWithGithub = async (
    role: UserRole = 'student',
    _localDetails?: { email?: string; name?: string }
  ): Promise<UserProfile | null> => {
    if (!firebaseAuth) {
      throw new Error(
        'Firebase GitHub Auth is not configured. Add VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID in frontend/.env.'
      );
    }

    try {
      const result = await signInWithPopup(firebaseAuth, githubAuthProvider);
      const screenName = (result as any)?._tokenResponse?.screenName as string | undefined;
      return resolveFirebaseUser(result.user, role, screenName || result.user.displayName || undefined);
    } catch (err: any) {
      const code = String(err?.code || '').toLowerCase();
      if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) {
        return null;
      }
      if (code.includes('popup-blocked')) {
        await signInWithRedirect(firebaseAuth, githubAuthProvider);
        return null;
      }
      throw err;
    }
  };

  const logout = async (): Promise<void> => {
    if (firebaseAuth) {
      await signOut(firebaseAuth).catch(() => {});
    }
    await clearAuthCaches();
  };

  const resetPassword = async (email: string): Promise<void> => {
    const cleanEmail = email.toLowerCase().trim();
    if (firebaseAuth) {
      await sendPasswordResetEmail(firebaseAuth, cleanEmail);
      return;
    }

    await fetch(`${API_BASE_URL}/email/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType: 'PASSWORD_RESET', recipientEmail: cleanEmail }),
    }).catch(() => {});
  };

  const sendVerificationEmail = async (): Promise<void> => {
    if (firebaseAuth?.currentUser) {
      await sendEmailVerification(firebaseAuth.currentUser).catch(() => {});
    }
  };

  const refreshUserProfile = async (): Promise<UserProfile | null> => {
    if (firebaseAuth?.currentUser) {
      return await resolveFirebaseUser(firebaseAuth.currentUser);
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

    if (db) {
      try {
        await setDoc(
          doc(db, 'profiles', updated.uid),
          {
            ...updates,
            id: updated.uid,
            email: updated.email,
            fullName: updated.fullName,
            full_name: updated.fullName,
            role: updated.role,
            bio: updated.bio || null,
            githubUsername: updated.githubUsername || null,
            github_username: updated.githubUsername || null,
            githubUrl: updated.githubUrl || null,
            github_url: updated.githubUrl || null,
            linkedin: updated.linkedin || null,
            linkedin_url: updated.linkedin || null,
            portfolio: updated.portfolio || null,
            portfolio_url: updated.portfolio || null,
            updatedAt: updated.updatedAt,
          },
          { merge: true }
        );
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
        isOAuthConfigured: isFirebaseConfigured,
        signup,
        login,
        signInWithGithub,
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
