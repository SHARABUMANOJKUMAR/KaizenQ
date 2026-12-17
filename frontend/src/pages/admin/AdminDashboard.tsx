import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Briefcase,
  Users,
  Clock,
  Plus,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Edit2,
  Tag,
  GraduationCap,
  ChevronRight,
  FileText,
  Globe,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCourses } from '@/contexts/CourseContext';
import { AdminDashboardCharts, SiteVisitorsModal } from '@/components/admin/AdminAnalyticsCharts';
import { studentService, type StudentUser } from '@/services/studentService';
import {
  internshipService,
  type Internship,
  type InternshipApplication,
} from '@/services/internshipService';

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { courses, toggleCourseStatus, refreshCourses } = useCourses();

  const [students, setStudents] = useState<StudentUser[]>([]);
  const [internships, setInternships] = useState<Internship[]>([]);
  const [applications, setApplications] = useState<InternshipApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [visitorsModalOpen, setVisitorsModalOpen] = useState(false);

  const loadWorkspaceData = async () => {
    setLoading(true);
    try {
      const [intRes, appRes] = await Promise.all([
        internshipService.adminGetInternships({ size: 50 }).catch(() => ({ content: [] })),
        internshipService.adminGetApplications({ size: 50 }).catch(() => ({ content: [] })),
      ]);
      setInternships(intRes.content || []);
      setApplications(appRes.content || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsubStudents = studentService.subscribeToStudents((list) => {
      setStudents(list || []);
    });
    void loadWorkspaceData();
    void refreshCourses?.();
    return () => unsubStudents();
  }, [refreshCourses]);

  const publishedCoursesCount = useMemo(
    () => courses.filter((c) => c.status === 'Published').length,
    [courses]
  );

  const openInternshipsCount = useMemo(
    () =>
      internships.filter(
        (i) => i.status === 'PUBLISHED' || i.status === 'OPEN'
      ).length,
    [internships]
  );

  const pendingApplications = useMemo(
    () =>
      applications.filter((a) => {
        const s = String(a.status || '').toUpperCase();
        return s === 'UNDER_REVIEW' || s === 'SUBMITTED' || s === 'NEW' || s === 'SHORTLISTED' || s === 'INTERVIEW_SCHEDULED';
      }),
    [applications]
  );

  const handleToggleCourse = async (id: string | number) => {
    try {
      await toggleCourseStatus(id);
      toast.success('Course visibility updated and synced to Supabase.');
    } catch {
      toast.error('Could not update course status.');
    }
  };

  const handleApplicationAction = async (
    app: InternshipApplication,
    nextStatus: 'SHORTLISTED' | 'SELECTED' | 'REJECTED'
  ) => {
    setBusyAppId(app.id);
    try {
      await internshipService.adminUpdateApplicationStatus(app.id, nextStatus);
      toast.success(
        nextStatus === 'SELECTED'
          ? `${app.fullName} approved and enrolled in active internship!`
          : `Application marked ${nextStatus.toLowerCase()}.`
      );
      await loadWorkspaceData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update application');
    } finally {
      setBusyAppId(null);
    }
  };

  const handleRefreshAll = async () => {
    toast.info('Syncing latest data from Supabase...');
    await Promise.all([refreshCourses?.(), loadWorkspaceData()]);
  };

  const formatDate = (iso?: string) => {
    if (!iso) return 'Recently';
    const d = new Date(iso);
    return Number.isNaN(d.getTime())
      ? 'Recently'
      : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  const statusPill = (status: string) => {
    const s = String(status || '').toUpperCase();
    if (s === 'SELECTED' || s === 'APPROVED' || s === 'PUBLISHED') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
    }
    if (s === 'REJECTED' || s === 'WITHDRAWN' || s === 'ARCHIVED') {
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800';
    }
    if (s === 'SHORTLISTED' || s === 'INTERVIEW_SCHEDULED') {
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
    }
    return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800';
  };

  return (
    <div className="space-y-6 text-slate-900 dark:text-slate-100 font-['Sora'] max-w-7xl mx-auto pb-12">
      {/* Clean Top Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Admin Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage courses, internships, student applications, and platform records synced to Supabase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setVisitorsModalOpen(true)}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-sky-200 dark:border-sky-800/80 bg-sky-50/80 dark:bg-sky-950/50 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <Globe className="w-3.5 h-3.5" />
            <span>Site Visitors</span>
          </button>
          <button
            onClick={handleRefreshAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync
          </button>
          <button
            onClick={() => navigate('/admin/internships/new')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Internship
          </button>
          <button
            onClick={() => navigate('/admin/courses/create')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Course
          </button>
        </div>
      </div>

      {/* 4 Flat Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/admin/courses"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Courses</span>
            <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{courses.length}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {publishedCoursesCount} published live
          </div>
        </Link>

        <Link
          to="/admin/careers"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Internships</span>
            <Briefcase className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{internships.length}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {openInternshipsCount} open tracks
          </div>
        </Link>

        <Link
          to="/admin/careers"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Applications</span>
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{applications.length}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {pendingApplications.length} pending review
          </div>
        </Link>

        <Link
          to="/admin/students"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Students</span>
            <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{students.length}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Active registered learners
          </div>
        </Link>
      </div>

      {/* Analytics Graphs: Visitors Trend, Course Enrollments & Category Distribution */}
      <AdminDashboardCharts
        courses={courses}
        studentsCount={students.length}
        applications={applications}
        onOpenVisitors={() => setVisitorsModalOpen(true)}
      />

      {/* Main Two-Column Management Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Internship Applications (Direct Review) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Internship Applications
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Approve candidates to activate their student internship workspace
              </p>
            </div>
            <Link
              to="/admin/careers"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Manage all <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {applications.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No internship applications submitted yet.
            </div>
          ) : (
            <div className="space-y-3">
              {applications.slice(0, 6).map((app) => {
                const st = String(app.status || 'UNDER_REVIEW').toUpperCase();
                const isDone = st === 'SELECTED' || st === 'REJECTED' || st === 'WITHDRAWN';
                return (
                  <div
                    key={app.id}
                    className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {app.fullName}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusPill(st)}`}>
                          {st.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {app.internshipTitle} · {app.email} · {formatDate(app.appliedAt)}
                      </p>
                    </div>

                    {!isDone && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          disabled={busyAppId === app.id}
                          onClick={() => handleApplicationAction(app, 'SELECTED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-[11px] font-semibold text-white disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Approve
                        </button>
                        <button
                          disabled={busyAppId === app.id}
                          onClick={() => handleApplicationAction(app, 'REJECTED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 disabled:opacity-50"
                        >
                          <XCircle className="w-3 h-3" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Courses Quick Catalog */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Courses Catalog
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Publish, edit, or organize modules across Supabase storage & DB
              </p>
            </div>
            <Link
              to="/admin/courses"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Manage all <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {courses.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No courses available. Click “New Course” to create one.
            </div>
          ) : (
            <div className="space-y-2.5">
              {courses.slice(0, 6).map((course) => (
                <div
                  key={course.id}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {course.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                      <span>{course.category || 'Engineering'}</span>
                      <span>·</span>
                      <span>{Number(course.price) > 0 ? `₹${course.price}` : 'Free'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleToggleCourse(course.id)}
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border transition-colors ${
                        course.status === 'Published'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                          : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {course.status === 'Published' ? 'Published' : 'Draft'}
                    </button>
                    <button
                      onClick={() => navigate(`/admin/courses/${course.id}/edit`)}
                      className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600"
                      title="Edit Course"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Quick Admin Shortcuts & Recent Students */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2.5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">
            Quick Management
          </h2>
          <Link
            to="/admin/course-content"
            className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="flex items-center gap-2.5 text-sm font-medium">
              <FileText className="w-4 h-4 text-indigo-600" />
              Course Content & Lessons
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>
          <Link
            to="/admin/coupons"
            className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="flex items-center gap-2.5 text-sm font-medium">
              <Tag className="w-4 h-4 text-emerald-600" />
              Coupons & Discounts
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>
          <Link
            to="/admin/instructors"
            className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="flex items-center gap-2.5 text-sm font-medium">
              <GraduationCap className="w-4 h-4 text-blue-600" />
              Instructors Directory
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>
        </div>

        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Recent Students
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Each student account maintains isolated enrollments, applications, and certificates
              </p>
            </div>
            <Link
              to="/admin/students"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              View roster <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {students.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No student profiles recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {students.slice(0, 5).map((st) => (
                <div key={st.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {st.name || st.fullName || st.email}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {st.email} · {st.courses || 0} course(s)
                    </div>
                  </div>
                  <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                    {st.status || 'Active'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <SiteVisitorsModal
        isOpen={visitorsModalOpen}
        onClose={() => setVisitorsModalOpen(false)}
        studentsCount={students.length}
      />
    </div>
  );
};

export default AdminDashboard;
