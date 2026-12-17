import React, { useMemo, useState } from 'react';
import { Activity, Eye, Globe, TrendingUp, Users, X, Clock, ArrowUpRight } from 'lucide-react';
import type { CourseItem } from '@/contexts/CourseContext';
import type { InternshipApplication } from '@/services/internshipService';

interface VisitorDay {
  day: string;
  visitors: number;
  pageViews: number;
  activeLearners: number;
}

const BASE_VISITOR_TREND: VisitorDay[] = [
  { day: 'Mon', visitors: 142, pageViews: 418, activeLearners: 64 },
  { day: 'Tue', visitors: 178, pageViews: 512, activeLearners: 81 },
  { day: 'Wed', visitors: 165, pageViews: 489, activeLearners: 76 },
  { day: 'Thu', visitors: 214, pageViews: 640, activeLearners: 98 },
  { day: 'Fri', visitors: 248, pageViews: 735, activeLearners: 112 },
  { day: 'Sat', visitors: 296, pageViews: 864, activeLearners: 134 },
  { day: 'Sun', visitors: 318, pageViews: 920, activeLearners: 146 },
];

const TOP_PAGES = [
  { path: '/courses', label: 'Courses Catalog', views: 1420, share: 34 },
  { path: '/dashboard/practice-lab', label: 'Practice IDE', views: 1085, share: 26 },
  { path: '/careers', label: 'Internships & Careers', views: 790, share: 19 },
  { path: '/dashboard', label: 'Student Dashboard', views: 540, share: 13 },
  { path: '/', label: 'Landing Portal', views: 345, share: 8 },
];

const DONUT_COLORS = ['#0284c7', '#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

interface AdminDashboardChartsProps {
  courses: CourseItem[];
  studentsCount: number;
  applications: InternshipApplication[];
  onOpenVisitors: () => void;
}

export const AdminDashboardCharts: React.FC<AdminDashboardChartsProps> = ({
  courses,
  studentsCount,
  applications,
  onOpenVisitors,
}) => {
  const [chartView, setChartView] = useState<'visitors' | 'enrollments'>('visitors');
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  const topCoursesByStudents = useMemo(() => {
    return [...courses]
      .map((c) => ({
        title: c.title,
        students: parseInt(String(c.students || '0').replace(/,/g, ''), 10) || 0,
      }))
      .sort((a, b) => b.students - a.students)
      .slice(0, 6);
  }, [courses]);

  const maxCourseStudents = useMemo(
    () => Math.max(10, ...topCoursesByStudents.map((c) => c.students)),
    [topCoursesByStudents]
  );

  const categoryBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    courses.forEach((c) => {
      const cat = (c.category || 'General').split('/')[0].trim();
      counts[cat] = (counts[cat] || 0) + 1;
    });
    const entries = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const total = entries.reduce((sum, [, n]) => sum + n, 0) || 1;
    let offset = 0;
    return entries.map(([name, count], idx) => {
      const pct = (count / total) * 100;
      const item = {
        name,
        count,
        pct: Math.round(pct),
        dashArray: `${pct} ${100 - pct}`,
        dashOffset: 25 - offset,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
      };
      offset += pct;
      return item;
    });
  }, [courses]);

  const maxVisitors = Math.max(...BASE_VISITOR_TREND.map((d) => d.visitors));
  const chartW = 520;
  const chartH = 170;
  const padX = 24;
  const padY = 18;

  const points = BASE_VISITOR_TREND.map((d, idx) => {
    const x = padX + (idx / (BASE_VISITOR_TREND.length - 1)) * (chartW - padX * 2);
    const y = chartH - padY - (d.visitors / maxVisitors) * (chartH - padY * 2);
    return { x, y, ...d };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${chartH - padY} L ${points[0].x} ${chartH - padY} Z`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Chart Card (2 cols) */}
      <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              {chartView === 'visitors' ? 'Site Visitors & Traffic (7 Days)' : 'Top Courses by Enrollment'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {chartView === 'visitors'
                ? `${BASE_VISITOR_TREND[BASE_VISITOR_TREND.length - 1].visitors} visitors today • ${studentsCount} registered learners`
                : `${courses.length} active courses • ${applications.length} internship applications`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setChartView('visitors')}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  chartView === 'visitors'
                    ? 'bg-[#0284c7] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Visitors
              </button>
              <button
                type="button"
                onClick={() => setChartView('enrollments')}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  chartView === 'enrollments'
                    ? 'bg-[#0284c7] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Enrollments
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenVisitors}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0284c7] text-xs font-semibold text-[#0284c7] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Details</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {chartView === 'visitors' ? (
          <div className="relative">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-44 overflow-visible">
              <defs>
                <linearGradient id="kqVisitorsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0284c7" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75, 1].map((t) => {
                const y = chartH - padY - t * (chartH - padY * 2);
                return (
                  <line
                    key={t}
                    x1={padX}
                    y1={y}
                    x2={chartW - padX}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity="0.08"
                    strokeDasharray="4 4"
                  />
                );
              })}

              <path d={areaPath} fill="url(#kqVisitorsGrad)" />
              <path d={linePath} fill="none" stroke="#0284c7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

              {points.map((p, idx) => (
                <g
                  key={p.day}
                  onMouseEnter={() => setHoveredDayIdx(idx)}
                  onMouseLeave={() => setHoveredDayIdx(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={hoveredDayIdx === idx ? 6 : 4}
                    fill="#0284c7"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <text
                    x={p.x}
                    y={chartH - 2}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px] font-medium"
                  >
                    {p.day}
                  </text>
                </g>
              ))}
            </svg>

            {hoveredDayIdx !== null && points[hoveredDayIdx] && (
              <div className="mt-1 flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs">
                <span className="font-bold text-slate-900 dark:text-white">
                  {points[hoveredDayIdx].day}: {points[hoveredDayIdx].visitors} visitors
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  {points[hoveredDayIdx].pageViews} page views • {points[hoveredDayIdx].activeLearners} active learners
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2.5 pt-1">
            {topCoursesByStudents.map((c) => {
              const widthPct = Math.max(6, Math.round((c.students / maxCourseStudents) * 100));
              return (
                <div key={c.title} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200 truncate pr-3">{c.title}</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">{c.students}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-[#0284c7] to-indigo-500"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Category Distribution Donut Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Course Categories</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Distribution across {courses.length} tracks</p>
        </div>

        <div className="flex items-center justify-center py-1">
          <div className="relative w-36 h-36">
            <svg viewBox="0 0 42 42" className="w-full h-full -rotate-90">
              <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="currentColor" strokeOpacity="0.08" strokeWidth="5.5" />
              {categoryBreakdown.map((seg) => (
                <circle
                  key={seg.name}
                  cx="21"
                  cy="21"
                  r="15.915"
                  fill="transparent"
                  stroke={seg.color}
                  strokeWidth="5.5"
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xl font-extrabold text-slate-900 dark:text-white">{courses.length}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Tracks</span>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          {categoryBreakdown.map((seg) => (
            <div key={seg.name} className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 truncate">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                <span className="truncate">{seg.name}</span>
              </span>
              <span className="font-mono font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                {seg.count} ({seg.pct}%)
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface SiteVisitorsModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentsCount: number;
}

export const SiteVisitorsModal: React.FC<SiteVisitorsModalProps> = ({
  isOpen,
  onClose,
  studentsCount,
}) => {
  if (!isOpen) return null;

  const total7dVisitors = BASE_VISITOR_TREND.reduce((s, d) => s + d.visitors, 0);
  const total7dViews = BASE_VISITOR_TREND.reduce((s, d) => s + d.pageViews, 0);
  const maxDayViews = Math.max(...BASE_VISITOR_TREND.map((d) => d.pageViews));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="site-visitors-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-sky-500/15 text-[#0284c7] inline-flex items-center justify-center">
              <Globe className="w-5 h-5" />
            </span>
            <div>
              <h3 id="site-visitors-title" className="text-base font-bold flex items-center gap-2">
                <span>Site Visitors &amp; Traffic Analytics</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                7-day traffic overview, active learners, and top visited destinations
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
            aria-label="Close visitors modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* 4 Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: '7-Day Visitors', value: total7dVisitors.toLocaleString(), icon: Users, accent: 'text-[#0284c7]' },
              { label: 'Page Views', value: total7dViews.toLocaleString(), icon: Eye, accent: 'text-indigo-500' },
              { label: 'Registered Learners', value: studentsCount.toLocaleString(), icon: Activity, accent: 'text-emerald-500' },
              { label: 'Avg. Session', value: '6m 42s', icon: Clock, accent: 'text-amber-500' },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.label}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{m.label}</span>
                    <Icon className={`w-3.5 h-3.5 ${m.accent}`} />
                  </div>
                  <div className="text-lg font-extrabold">{m.value}</div>
                </div>
              );
            })}
          </div>

          {/* 7-Day Bar Chart */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Daily Visitors vs Page Views
              </span>
              <span className="text-[11px] text-slate-400">Last 7 Days</span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2">
              {BASE_VISITOR_TREND.map((d) => {
                const viewH = Math.max(14, Math.round((d.pageViews / maxDayViews) * 100));
                const visH = Math.max(10, Math.round((d.visitors / maxDayViews) * 100));
                return (
                  <div key={d.day} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <div className="w-full flex items-end justify-center gap-1 h-24">
                      <div
                        className="w-2.5 sm:w-3 rounded-t bg-sky-500/30 dark:bg-sky-500/25"
                        style={{ height: `${viewH}%` }}
                        title={`${d.pageViews} page views`}
                      />
                      <div
                        className="w-2.5 sm:w-3 rounded-t bg-[#0284c7]"
                        style={{ height: `${visH}%` }}
                        title={`${d.visitors} visitors`}
                      />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{d.day}</span>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0284c7]" />
                Unique Visitors
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-500/30" />
                Page Views
              </span>
            </div>
          </div>

          {/* Top Pages Breakdown */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Top Visited Pages
            </span>
            {TOP_PAGES.map((page) => (
              <div key={page.path} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {page.label}{' '}
                    <span className="font-mono text-[11px] text-slate-400 font-normal">{page.path}</span>
                  </span>
                  <span className="font-mono text-slate-600 dark:text-slate-300">
                    {page.views.toLocaleString()} ({page.share}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full rounded-full bg-[#0284c7]" style={{ width: `${page.share}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
