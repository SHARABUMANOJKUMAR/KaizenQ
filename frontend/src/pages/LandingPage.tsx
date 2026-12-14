import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Star,
  Terminal,
} from 'lucide-react';
import { toast } from 'sonner';
import { courseService } from '@/services/courseService';
import type { ICourse } from '../../../shared/types/course';
import { SEOHead } from '@/components/seo/SEOHead';
import { OrganizationSchema, CoFounderSchema } from '@/components/seo/StructuredData';
import { useAuth } from '@/contexts/AuthContext';
import { getOptimizedImageUrl } from '@/utils/imageOptimizer';

const CheckoutModal = React.lazy(() =>
  import('../components/courses/CheckoutModal').then((m) => ({ default: m.CheckoutModal }))
);

const getCourseImage = (course: any): string => {
  const rawThumb =
    course.thumbnail ||
    course.thumbnailUrl ||
    course.imageUrl ||
    course.image ||
    course.coverImage ||
    course.banner;
  if (rawThumb && typeof rawThumb === 'string' && rawThumb.trim() !== '' && !rawThumb.includes('placeholder')) {
    return rawThumb;
  }
  const t = (course.title || '').toLowerCase();
  const cat = (course.category || '').toLowerCase();
  if (t.includes('linux') || cat.includes('linux')) return '/assets/images/linux_course_thumbnail.webp';
  if (t.includes('git') || t.includes('github')) return '/assets/images/github_course_banner.webp';
  if (t.includes('c programming') || t.includes('c language')) return '/assets/images/c_course_thumbnail.webp';
  if (t.includes('python')) return '/assets/images/python_course_thumbnail.webp';
  if (t.includes('java')) return '/assets/images/java_course_thumbnail.webp';
  if (t.includes('react') || t.includes('web') || t.includes('javascript'))
    return 'https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=500&fm=webp&q=80';
  if (t.includes('devops') || t.includes('cloud') || t.includes('kubernetes'))
    return 'https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?auto=format&fit=crop&w=500&fm=webp&q=80';
  return 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=500&fm=webp&q=80';
};

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [featuredCourses, setFeaturedCourses] = useState<ICourse[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);

  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutCourses, setCheckoutCourses] = useState<{ id: string; title: string }[]>([]);
  const [checkoutPrice, setCheckoutPrice] = useState(0);

  useEffect(() => {
    const fetchPreviewCourses = async () => {
      try {
        const result = await courseService.getCourses({ status: 'published', limit: 12 });
        const list = (result.courses || []).filter(
          (c) => (c.status === 'published' || !c.status) && c.visibility !== 'private'
        );
        setFeaturedCourses(list.slice(0, 6));
      } catch (err) {
        console.warn('Failed to load preview courses:', err);
      } finally {
        setLoadingCourses(false);
      }
    };
    fetchPreviewCourses();
  }, []);

  const handlePracticeClick = (e: React.MouseEvent) => {
    if (!user) {
      e.preventDefault();
      toast.info('Please sign in to open the Practice IDE.');
      navigate('/auth/login?redirect=%2Fdashboard%2Fpractice-lab');
    }
  };

  return (
    <div className="space-y-8">
      <SEOHead
        title="KaizenQ — Engineering Courses, Virtual Internships & Verified Certificates"
        description="Learn core computer science, practice in browser labs, join mentored virtual internships, and earn verifiable credentials with KaizenQ by Shaivika IT Technologies."
      />
      <OrganizationSchema />
      <CoFounderSchema />

      {/* 1. Hero Section (Full Screen + Main Background + Light Glow + Subtle Dot Grid) */}
      <section className="relative min-h-[calc(100vh-4.5rem)] flex items-center justify-center overflow-hidden">
        {/* Subtle dot grid pattern fading softly at edges */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-75 dark:opacity-55"
          style={{
            backgroundImage: 'radial-gradient(rgba(99, 102, 241, 0.22) 1.25px, transparent 1.25px)',
            backgroundSize: '22px 22px',
            maskImage: 'radial-gradient(ellipse at center, black 25%, transparent 72%)',
            WebkitMaskImage: 'radial-gradient(ellipse at center, black 25%, transparent 72%)',
          }}
        />

        {/* Soft center light glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-80 w-80 sm:h-96 sm:w-96 rounded-full bg-indigo-500/15 dark:bg-indigo-500/20 blur-3xl"
        />

        <div className="relative z-10 flex items-center justify-center py-4 sm:py-6">
          <div className="relative flex flex-col items-center justify-center select-none group">
            {/* Soft ambient radial glow aura */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute w-64 h-64 sm:w-72 sm:h-72 rounded-full"
            >
              <div
                className="absolute inset-0 rounded-full dark:opacity-0 transition-opacity duration-300"
                style={{
                  background:
                    'radial-gradient(circle, rgba(99,102,241,0.20) 0%, rgba(37,99,235,0.12) 35%, rgba(236,72,153,0.06) 65%, transparent 80%)',
                  filter: 'blur(36px)',
                }}
              />
              <div
                className="absolute inset-0 rounded-full opacity-0 dark:opacity-100 transition-opacity duration-300"
                style={{
                  background:
                    'radial-gradient(circle, rgba(99,102,241,0.45) 0%, rgba(37,99,235,0.30) 35%, rgba(236,72,153,0.15) 65%, transparent 80%)',
                  filter: 'blur(40px)',
                }}
              />
            </div>

            <div className="relative z-10 transition-transform duration-200 group-hover:scale-[1.03]">
              <img
                src="/brand/kaizenq-logo.webp"
                alt="KaizenQ"
                width="224"
                height="224"
                fetchPriority="high"
                decoding="async"
                draggable={false}
                className="w-44 h-44 sm:w-56 sm:h-56 object-contain select-none"
                style={{
                  filter:
                    'drop-shadow(0 8px 24px rgba(99,102,241,0.30)) drop-shadow(0 3px 8px rgba(0,0,0,0.12))',
                }}
              />
            </div>

            <span className="relative z-10 mt-4 text-[14px] sm:text-[15px] font-semibold tracking-[0.32em] uppercase text-slate-600 dark:text-slate-300">
              KAIZEN Q
            </span>
          </div>
        </div>
      </section>

      {/* 2. What We Provide (4 Interactive 3D Stacked Pillars on Original Site Background) */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-950 dark:text-white tracking-tight">
            What We Provide
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Everything learners need from foundational modules to verified project credentials
          </p>
        </div>

        <div className="px-4 py-6 sm:py-8 flex items-center justify-center">
          <ul className="kaizenq-provide-stack w-full">
            <li
              style={{ '--i': 1 } as React.CSSProperties}
              className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
            >
              <Link to="/courses" className="flex items-center gap-3.5 w-full h-full">
                <div className="w-10 h-10 shrink-0 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div className="w-full min-w-0">
                  <h3 className="text-xs sm:text-sm font-semibold text-slate-950 dark:text-white mb-1 leading-none">
                    Structured Courses
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 opacity-85 leading-snug">
                    Module-by-module tracks covering Linux, Git, DBMS, Java, Python, React, and Kubernetes.
                  </p>
                </div>
              </Link>
            </li>

            <li
              style={{ '--i': 2 } as React.CSSProperties}
              className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
            >
              <Link to="/careers" className="flex items-center gap-3.5 w-full h-full">
                <div className="w-10 h-10 shrink-0 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div className="w-full min-w-0">
                  <h3 className="text-xs sm:text-sm font-semibold text-slate-950 dark:text-white mb-1 leading-none">
                    Virtual Internships
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 opacity-85 leading-snug">
                    Hands-on engineering cohorts with milestone deliverables, code reviews, and completion letters.
                  </p>
                </div>
              </Link>
            </li>

            <li
              style={{ '--i': 3 } as React.CSSProperties}
              className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
            >
              <Link
                to="/dashboard/practice-lab"
                onClick={handlePracticeClick}
                className="flex items-center gap-3.5 w-full h-full"
              >
                <div className="w-10 h-10 shrink-0 rounded-lg bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <Terminal className="w-5 h-5" />
                </div>
                <div className="w-full min-w-0">
                  <h3 className="text-xs sm:text-sm font-semibold text-slate-950 dark:text-white mb-1 leading-none">
                    Practice IDE &amp; Labs
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 opacity-85 leading-snug">
                    Run Java, Python, SQL, and Linux commands directly in the browser with instant feedback.
                  </p>
                </div>
              </Link>
            </li>

            <li
              style={{ '--i': 4 } as React.CSSProperties}
              className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
            >
              <Link to="/verify-certificate" className="flex items-center gap-3.5 w-full h-full">
                <div className="w-10 h-10 shrink-0 rounded-lg bg-amber-50 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <div className="w-full min-w-0">
                  <h3 className="text-xs sm:text-sm font-semibold text-slate-950 dark:text-white mb-1 leading-none">
                    Verified Certificates
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 opacity-85 leading-snug">
                    Printable A4 digital certificates backed by unique verification IDs for instant employer checks.
                  </p>
                </div>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      {/* 3. Featured Courses Preview (Static catalog preview, zero user progress) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-950 dark:text-white tracking-tight">
              Popular Courses
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Preview our core engineering tracks or explore the complete catalog
            </p>
          </div>
          <Link
            to="/courses"
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 shrink-0"
          >
            <span>View all courses</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loadingCourses ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
              >
                <div className="h-40 rounded-lg bg-slate-100 dark:bg-slate-800" />
                <div className="h-4 w-1/3 rounded bg-slate-100 dark:bg-slate-800" />
                <div className="h-5 w-4/5 rounded bg-slate-100 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredCourses.map((course) => {
              const price = course.price ?? 199;
              const courseId = course.id || course.slug;
              return (
                <div
                  key={courseId}
                  className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <div>
                    <Link
                      to={`/courses/${course.slug || courseId}`}
                      className="block h-40 bg-slate-100 dark:bg-slate-800 overflow-hidden relative"
                    >
                      <img
                        src={getOptimizedImageUrl(getCourseImage(course), { width: 520, quality: 80 })}
                        alt={course.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </Link>

                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                          {course.category || 'Engineering'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {course.duration || '20 hrs'}
                        </span>
                      </div>

                      <Link
                        to={`/courses/${course.slug || courseId}`}
                        className="block text-sm font-bold text-slate-950 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 leading-snug line-clamp-2 transition-colors"
                      >
                        {course.title}
                      </Link>

                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {course.shortDescription || course.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-950 dark:text-white">
                        {price === 0 ? 'Free' : `₹${price}`}
                      </span>
                      <span className="text-[11px] text-amber-500 inline-flex items-center gap-0.5 font-semibold">
                        <Star className="w-3 h-3 fill-current" />
                        {(course.rating || 4.8).toFixed(1)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/courses/${course.slug || courseId}`}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                      >
                        <BookOpen className="w-3 h-3" />
                        Syllabus
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          if (!user) {
                            toast.info('Please sign in to enroll in this course.');
                            navigate(`/auth/login?redirect=${encodeURIComponent(`/courses/${course.slug || courseId}`)}`);
                            return;
                          }
                          setCheckoutCourses([{ id: courseId, title: course.title }]);
                          setCheckoutPrice(price);
                          setIsCheckoutOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Enroll
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Internships & Certificate Verification Summary */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-base font-bold text-slate-950 dark:text-white">
                Virtual Internship Programs
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Apply for structured cohorts in Full-Stack Web Development, AI/ML, Data Science, Cloud &amp; DevOps, and UI/UX Design. Sign in to submit applications and track milestones.
            </p>
            <ul className="space-y-1.5 pt-1 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>8–12 week project deliverables with mentor feedback</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Verified completion certificates upon milestone sign-off</span>
              </li>
            </ul>
          </div>

          <Link
            to="/careers"
            className="w-fit px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <span>View Internship Openings</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-base font-bold text-slate-950 dark:text-white">
                Certificate Verification Registry
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Every course and internship certificate issued on KaizenQ carries a unique credential ID. Recruiters and institutions can verify authenticity online in seconds.
            </p>
            <ul className="space-y-1.5 pt-1 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Unlocked automatically upon 100% syllabus completion</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Instant public verification &amp; clean PDF printing</span>
              </li>
            </ul>
          </div>

          <Link
            to="/verify-certificate"
            className="w-fit px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Verify a Certificate ID</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* 5. About Us Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 max-w-2xl">
          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4 text-slate-700 dark:text-slate-300" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
              About KaizenQ &amp; Shaivika IT Technologies
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Built to make technical education practical and verifiable — combining structured software engineering courses, browser-based practice labs, and real project mentorship in one clean platform.
            </p>
          </div>
        </div>
        <a
          href="https://www.shaivikaittechnologies.in"
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-indigo-300 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0 w-fit transition-colors"
        >
          Visit Company Site →
        </a>
      </section>

      {isCheckoutOpen && (
        <React.Suspense fallback={null}>
          <CheckoutModal
            isOpen={isCheckoutOpen}
            onClose={() => setIsCheckoutOpen(false)}
            courses={checkoutCourses}
            totalPrice={checkoutPrice}
          />
        </React.Suspense>
      )}
    </div>
  );
};

export default LandingPage;
