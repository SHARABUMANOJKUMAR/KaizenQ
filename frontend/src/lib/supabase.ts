import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = import.meta.env as Record<string, string | undefined>;

export const SUPABASE_URL = (env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
export const SUPABASE_ANON_KEY = (env.VITE_SUPABASE_ANON_KEY || '').trim();
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export const STORAGE_BUCKETS = {
  COURSES_JSON: 'courses-json',
  COURSE_ASSETS: 'course-assets',
  CERTIFICATES: 'certificates',
  AVATARS: 'avatars',
  RESUMES: 'resumes',
} as const;

export function getBucketPublicUrl(bucket: string, objectPath: string): string | null {
  if (!supabase || !objectPath) return null;
  const clean = objectPath.replace(/^\/+/, '');
  const { data } = supabase.storage.from(bucket).getPublicUrl(clean);
  return data?.publicUrl || null;
}
