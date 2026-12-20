import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GithubAuthProvider, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import { getAnalytics, isSupported as isAnalyticsSupported, type Analytics } from 'firebase/analytics';

const env = import.meta.env as Record<string, string | undefined>;

const resolvedAuthDomain =
  typeof window !== 'undefined' && window.location.hostname.endsWith('kaizenq.in')
    ? window.location.hostname === 'www.kaizenq.in'
      ? 'www.kaizenq.in'
      : 'kaizenq.in'
    : (env.VITE_FIREBASE_AUTH_DOMAIN || 'kaizenq.in').trim();

const firebaseConfig = {
  apiKey: (env.VITE_FIREBASE_API_KEY || '').trim(),
  authDomain: resolvedAuthDomain,
  projectId: (env.VITE_FIREBASE_PROJECT_ID || '').trim(),
  storageBucket: (env.VITE_FIREBASE_STORAGE_BUCKET || '').trim(),
  messagingSenderId: (env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
  appId: (env.VITE_FIREBASE_APP_ID || '').trim(),
  measurementId: (env.VITE_FIREBASE_MEASUREMENT_ID || '').trim(),
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

export const firebaseApp: FirebaseApp | null = isFirebaseConfigured
  ? getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const firebaseAuth: Auth | null = firebaseApp ? getAuth(firebaseApp) : null;
export const db: Firestore | null = firebaseApp ? getFirestore(firebaseApp) : null;
export const firebaseStorage: FirebaseStorage | null = firebaseApp ? getStorage(firebaseApp) : null;

export let firebaseAnalytics: Analytics | null = null;
if (firebaseApp && typeof window !== 'undefined' && firebaseConfig.measurementId) {
  isAnalyticsSupported()
    .then((supported) => {
      if (supported && firebaseApp) {
        firebaseAnalytics = getAnalytics(firebaseApp);
      }
    })
    .catch(() => {});
}

export const githubAuthProvider = new GithubAuthProvider();
githubAuthProvider.addScope('user:email');
