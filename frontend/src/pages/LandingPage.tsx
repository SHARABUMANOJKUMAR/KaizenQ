import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lottie } from 'lottie-react';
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

const HERO_LOTTIE_URL = 'https://lottie.host/46f25cb0-c79d-4885-9f4a-944612c61f20/1xgvsl0382.json';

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

      {/* 1. Professional Hero Section */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-gradient-to-br from-white via-slate-50/70 to-indigo-50/60 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30 p-7 sm:p-10 lg:p-12 shadow-sm">
        {/* Subtle ambient background accents */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl dark:bg-sky-500/10"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/80 dark:border-indigo-800/70 text-[11px] font-semibold tracking-wide text-indigo-700 dark:text-indigo-300">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
              <span>KaizenQ by Shaivika IT Technologies</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.15]">
              Structured engineering courses,{' '}
              <span className="text-indigo-600 dark:text-indigo-400">mentored internships</span>, and verified certificates.
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Build job-ready fundamentals across Systems, Full-Stack Development, Cloud, and Databases through step-by-step syllabi, in-browser coding labs, and practical internship cohorts.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/courses"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-sm shadow-indigo-600/20 transition-all hover:-translate-y-0.5"
              >
                <BookOpen className="w-4 h-4" />
                <span>Browse Courses</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/careers"
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-950/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-xs transition-all hover:-translate-y-0.5"
              >
                <Briefcase className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Explore Internships</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-slate-200/70 dark:border-slate-800/80 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                In-Browser Practice IDE
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Mentored Internship Cohorts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                QR-Verified Credentials
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-center justify-center lg:justify-end">
            <div className="w-full max-w-[380px] rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-950/60 backdrop-blur-md p-4 shadow-lg shadow-indigo-500/5">
              <Lottie
                src={HERO_LOTTIE_URL}
                loop
                autoplay
                className="w-full h-64 sm:h-72 lg:h-80"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. What We Provide (4 Clean Pillars) */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-950 dark:text-white tracking-tight">
            What We Provide
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Everything learners need from foundational modules to verified project credentials
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/courses"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-xl p-5 space-y-2.5 transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
              Structured Courses
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Module-by-module tracks covering Linux, Git, DBMS, Java, Python, React, and Kubernetes.
            </p>
          </Link>

          <Link
            to="/careers"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-xl p-5 space-y-2.5 transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Briefcase className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
              Virtual Internships
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Hands-on engineering cohorts with milestone deliverables, code reviews, and completion letters.
            </p>
          </Link>

          <Link
            to="/dashboard/practice-lab"
            onClick={handlePracticeClick}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-xl p-5 space-y-2.5 transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Terminal className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
              Practice IDE &amp; Labs
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Run Java, Python, SQL, and Linux commands directly in the browser with instant feedback.
            </p>
          </Link>

          <Link
            to="/verify-certificate"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-xl p-5 space-y-2.5 transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
              Verified Certificates
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Printable A4 digital certificates backed by unique verification IDs for instant employer checks.
            </p>
          </Link>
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
