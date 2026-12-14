/**
 * KaizenQ LMS - Supabase Storage Bucket Creation & Course JSON Seeder
 *
 * Usage:
 *   SUPABASE_URL=https://xxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=xxx node supabase/setup-and-seed.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const coursesDir = path.join(repoRoot, 'data', 'courses');

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.');
  console.error('Example: SUPABASE_URL=https://your-project.supabase.co SUPABASE_SERVICE_ROLE_KEY=your-key node supabase/setup-and-seed.mjs');
  process.exit(1);
}

const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
};

const BUCKETS = [
  { id: 'courses-json', public: true, file_size_limit: 10485760, allowed_mime_types: ['application/json'] },
  { id: 'course-assets', public: true, file_size_limit: 20971520, allowed_mime_types: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'application/pdf', 'video/mp4'] },
  { id: 'certificates', public: true, file_size_limit: 10485760, allowed_mime_types: ['application/pdf', 'image/png'] },
  { id: 'avatars', public: true, file_size_limit: 5242880, allowed_mime_types: ['image/png', 'image/jpeg', 'image/webp'] },
  { id: 'resumes', public: false, file_size_limit: 10485760, allowed_mime_types: ['application/pdf'] },
];

async function ensureBuckets() {
  for (const bucket of BUCKETS) {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: bucket.id, name: bucket.id, public: bucket.public, file_size_limit: bucket.file_size_limit, allowed_mime_types: bucket.allowed_mime_types }),
    });
    if (res.ok) {
      console.log(`Created bucket: ${bucket.id}`);
    } else {
      const text = await res.text();
      if (res.status === 409 || text.includes('already exists')) {
        console.log(`Bucket already exists: ${bucket.id}`);
      } else {
        console.warn(`Bucket ${bucket.id} status ${res.status}: ${text}`);
      }
    }
  }
}

async function uploadCourseJsons() {
  const files = fs.readdirSync(coursesDir).filter((f) => f.endsWith('.json'));
  for (const file of files) {
    const content = fs.readFileSync(path.join(coursesDir, file));
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/courses-json/${file}`, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
        'x-upsert': 'true',
      },
      body: content,
    });
    if (res.ok) {
      console.log(`Uploaded courses-json/${file}`);
    } else {
      console.warn(`Failed uploading ${file}: ${res.status} ${await res.text()}`);
    }
  }
}

async function seedCoursesTable() {
  const indexRaw = fs.readFileSync(path.join(coursesDir, 'index.json'), 'utf8');
  const courses = JSON.parse(indexRaw);
  const rows = courses.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    short_description: c.shortDescription || '',
    description: c.description || '',
    category: c.category || 'General',
    level: c.level || 'all_levels',
    duration: c.duration || '10 Hours',
    language: c.language || 'English',
    price: Number(c.price || 0),
    thumbnail_url: c.thumbnail || '',
    banner_url: c.banner || '',
    instructor: c.instructor || {},
    skills: c.skills || [],
    prerequisites: c.prerequisites || [],
    learning_outcomes: c.learningOutcomes || [],
    syllabus: c.syllabus || [],
    tags: c.tags || [],
    modules_count: c.modulesCount || 0,
    json_bucket_path: `${SUPABASE_URL}/storage/v1/object/public/courses-json/${c.slug}.json`,
    status: c.status || 'published',
    visibility: c.visibility || 'public',
    featured: Boolean(c.featured),
    rating: Number(c.rating || 5),
    rating_count: Number(c.ratingCount || 0),
    enrollment_count: Number(c.enrollmentCount || 0),
  }));

  const res = await fetch(`${SUPABASE_URL}/rest/v1/courses?on_conflict=id`, {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify(rows),
  });

  if (res.ok) {
    console.log(`Seeded ${rows.length} courses into public.courses table.`);
  } else {
    console.warn(`Failed seeding courses table: ${res.status} ${await res.text()}`);
  }
}

async function uploadAndSeedInternships() {
  const { readFileSync: readSync, existsSync: exists } = await import('fs');
  const { resolve } = await import('path');

  const envMap = {};
  for (const envPath of [resolve(process.cwd(), '.env'), resolve(process.cwd(), 'frontend/.env'), resolve(process.cwd(), 'backend-java/.env')]) {
    if (exists(envPath)) {
      for (const line of readSync(envPath, 'utf8').split(/\r?\n/)) {
        const idx = line.indexOf('=');
        if (idx > 0 && !line.trim().startsWith('#')) {
          envMap[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
        }
      }
    }
  }

  const sbUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || envMap.SUPABASE_URL || envMap.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || envMap.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!sbUrl || !sbKey) {
    console.warn('Skipping internships sync: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing.');
    return;
  }

  const internshipsPath = resolve(process.cwd(), 'data/internships.json');
  if (!exists(internshipsPath)) return;

  const rawJson = readSync(internshipsPath, 'utf8');
  const items = JSON.parse(rawJson);

  // 1. Upload data/internships.json to courses-json/internships.json bucket
  const uploadRes = await fetch(`${sbUrl}/storage/v1/object/courses-json/internships.json`, {
    method: 'POST',
    headers: {
      apikey: sbKey,
      Authorization: `Bearer ${sbKey}`,
      'Content-Type': 'application/json',
      'x-upsert': 'true',
    },
    body: rawJson,
  });
  if (uploadRes.ok) {
    console.log(`Uploaded internships.json (${items.length} roles) to courses-json bucket.`);
  } else {
    console.warn(`Failed uploading internships.json: ${uploadRes.status} ${await uploadRes.text()}`);
  }

  // 2. Seed public.internships table (succeeds once 001_initial_schema.sql has run)
  const rows = items.map((item) => ({
    id: item.id,
    slug: item.slug || item.id,
    title: item.title,
    company: item.company || 'KaizenQ',
    domain: item.domain || 'Full Stack',
    department: item.domain || 'Engineering',
    employment_type: 'INTERNSHIP',
    internship_type: (item.mode || 'REMOTE').toUpperCase(),
    mode: item.mode || 'Remote',
    duration: item.duration || '8 Weeks',
    location: item.location || 'Remote, India',
    openings: item.openings || 10,
    stipend_type: 'PERFORMANCE_BASED',
    stipend_amount: item.stipend || 'Performance-Based + Certificate',
    stipend: item.stipend || 'Performance-Based + Certificate',
    eligibility: item.eligibility || 'Engineering / CS Students & Graduates',
    required_skills: Array.isArray(item.skills) ? item.skills : [],
    skills: Array.isArray(item.skills) ? item.skills : [],
    course_slug: item.courseSlug || null,
    description: item.description || '',
    status: 'PUBLISHED',
    is_featured: true,
    active: true,
  }));

  const dbRes = await fetch(`${sbUrl}/rest/v1/internships?on_conflict=id`, {
    method: 'POST',
    headers: {
      apikey: sbKey,
      Authorization: `Bearer ${sbKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(rows),
  });
  if (dbRes.ok) {
    console.log(`Seeded ${rows.length} internships into public.internships table.`);
  } else {
    console.warn(`Skipping public.internships seed (run SQL schema first if 404): ${dbRes.status} ${await dbRes.text()}`);
  }
}

await ensureBuckets();
await uploadCourseJsons();
await seedCoursesTable();
await uploadAndSeedInternships();
console.log('Supabase setup & JSON seeding complete.');
