import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  BookOpen,
  Terminal,
  HelpCircle,
  FileText,
  Globe,
  Award,
  UserCheck,
  Settings,
} from 'lucide-react';

interface DockItem {
  name: string;
  shortName: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  tileStyle: React.CSSProperties;
}

const STUDENT_DOCK_ITEMS: DockItem[] = [
  {
    name: 'Dashboard',
    shortName: 'Home',
    href: '/dashboard',
    icon: LayoutDashboard,
    tileStyle: {
      background: 'linear-gradient(160deg, #60a5fa 0%, #2563eb 55%, #1e40af 100%)',
      boxShadow: '0 8px 16px -4px rgba(37, 99, 235, 0.55), inset 0 1px 1px rgba(255,255,255,0.65)',
    },
  },
  {
    name: 'Internships',
    shortName: 'Interns',
    href: '/dashboard?tab=internships',
    icon: Briefcase,
    tileStyle: {
      background: 'linear-gradient(160deg, #34d399 0%, #059669 55%, #065f46 100%)',
      boxShadow: '0 8px 16px -4px rgba(5, 150, 105, 0.55), inset 0 1px 1px rgba(255,255,255,0.65)',
    },
  },
  {
    name: 'Courses',
    shortName: 'Courses',
    href: '/dashboard/courses',
    icon: BookOpen,
    tileStyle: {
      background: 'linear-gradient(160deg, #a78bfa 0%, #7c3aed 55%, #4c1d95 100%)',
      boxShadow: '0 8px 16px -4px rgba(124, 58, 237, 0.55), inset 0 1px 1px rgba(255,255,255,0.65)',
    },
  },
  {
    name: 'Practice IDE',
    shortName: 'IDE',
    href: '/dashboard/practice-lab',
    icon: Terminal,
    tileStyle: {
      background: 'linear-gradient(160deg, #334155 0%, #0f172a 60%, #020617 100%)',
      boxShadow: '0 8px 16px -4px rgba(15, 23, 42, 0.6), inset 0 1px 1px rgba(255,255,255,0.45)',
    },
  },
  {
    name: 'Interview Prep',
    shortName: 'Prep',
    href: '/dashboard?tab=interview-prep',
    icon: HelpCircle,
    tileStyle: {
      background: 'linear-gradient(160deg, #fbbf24 0%, #ea580c 60%, #9a3412 100%)',
      boxShadow: '0 8px 16px -4px rgba(234, 88, 12, 0.55), inset 0 1px 1px rgba(255,255,255,0.65)',
    },
  },
  {
    name: 'Resume Builder',
    shortName: 'Resume',
    href: '/dashboard?tab=resume-builder',
    icon: FileText,
    tileStyle: {
      background: 'linear-gradient(160deg, #fb7185 0%, #e11d48 58%, #9f1239 100%)',
      boxShadow: '0 8px 16px -4px rgba(225, 29, 72, 0.55), inset 0 1px 1px rgba(255,255,255,0.65)',
    },
  },
  {
    name: 'Portfolio',
    shortName: 'Portfolio',
    href: '/dashboard?tab=portfolio-builder',
    icon: Globe,
    tileStyle: {
      background: 'linear-gradient(160deg, #2dd4bf 0%, #0d9488 58%, #115e59 100%)',
      boxShadow: '0 8px 16px -4px rgba(13, 148, 136, 0.55), inset 0 1px 1px rgba(255,255,255,0.65)',
    },
  },
  {
    name: 'Certificates',
    shortName: 'Certs',
    href: '/dashboard?tab=certificates',
    icon: Award,
    tileStyle: {
      background: 'linear-gradient(160deg, #fde047 0%, #d97706 60%, #92400e 100%)',
      boxShadow: '0 8px 16px -4px rgba(217, 119, 6, 0.55), inset 0 1px 1px rgba(255,255,255,0.75)',
    },
  },
  {
    name: 'Profile',
    shortName: 'Profile',
    href: '/dashboard/profile',
    icon: UserCheck,
    tileStyle: {
      background: 'linear-gradient(160deg, #818cf8 0%, #4f46e5 58%, #312e81 100%)',
      boxShadow: '0 8px 16px -4px rgba(79, 70, 229, 0.55), inset 0 1px 1px rgba(255,255,255,0.65)',
    },
  },
  {
    name: 'Settings',
    shortName: 'Settings',
    href: '/dashboard/settings',
    icon: Settings,
    tileStyle: {
      background: 'linear-gradient(160deg, #94a3b8 0%, #475569 58%, #1e293b 100%)',
      boxShadow: '0 8px 16px -4px rgba(71, 85, 105, 0.55), inset 0 1px 1px rgba(255,255,255,0.6)',
    },
  },
];

export const StudentDockMenu: React.FC = () => {
  const location = useLocation();

  const isActive = (href: string) => {
    if (href === '/dashboard') {
      return location.pathname === '/dashboard' && (location.search === '' || location.search === '?tab=overview');
    }
    if (href.includes('?')) {
      return location.pathname + location.search === href;
    }
    return location.pathname === href || location.pathname.startsWith(href + '/');
  };

  return (
    <nav className="kq-dock-wrap" aria-label="Student Dashboard Quick Dock">
      <div className="kq-dock-container">
        {STUDENT_DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.name}
              to={item.href}
              aria-label={item.name}
              className={`kq-dock-item ${active ? 'is-active' : ''}`}
            >
              <span className="kq-dock-label">{item.name}</span>
              <span className="kq-dock-img" style={item.tileStyle}>
                <Icon className="w-[18px] h-[18px] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]" />
              </span>
              <span className="kq-dock-mobile-text">{item.shortName}</span>
              {active && <span className="kq-dock-dot" aria-hidden="true" />}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
