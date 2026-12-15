import React, { useEffect, useRef, useState } from 'react';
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
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [touchWaveIdx, setTouchWaveIdx] = useState<number | null>(null);

  const isActive = (href: string) => {
    if (href === '/dashboard') {
      return location.pathname === '/dashboard' && (location.search === '' || location.search === '?tab=overview');
    }
    if (href.includes('?')) {
      return location.pathname + location.search === href;
    }
    return location.pathname === href || location.pathname.startsWith(href + '/');
  };

  // Auto-center active route item on mobile horizontal dock
  useEffect(() => {
    const activeIdx = STUDENT_DOCK_ITEMS.findIndex((item) => isActive(item.href));
    if (activeIdx >= 0 && itemRefs.current[activeIdx]) {
      itemRefs.current[activeIdx]?.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [location.pathname, location.search]);

  const updateTouchWaveFromX = (clientX: number) => {
    let closestIdx: number | null = null;
    let minDist = Infinity;
    itemRefs.current.forEach((el, idx) => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const center = rect.left + rect.width / 2;
      const dist = Math.abs(clientX - center);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = idx;
      }
    });
    setTouchWaveIdx(closestIdx);
  };

  const getTouchWaveStyle = (idx: number, active: boolean): React.CSSProperties | undefined => {
    if (touchWaveIdx === null) {
      return active ? { transform: 'translateY(-3px) scale(1.1)' } : undefined;
    }
    const dist = Math.abs(idx - touchWaveIdx);
    if (dist === 0) return { transform: 'translateY(-10px) scale(1.42)', zIndex: 10 };
    if (dist === 1) return { transform: 'translateY(-5px) scale(1.22)', zIndex: 8 };
    if (dist === 2) return { transform: 'translateY(-2px) scale(1.08)', zIndex: 6 };
    return undefined;
  };

  return (
    <nav className="kq-dock-wrap" aria-label="Student Dashboard Quick Dock">
      <div
        ref={containerRef}
        className="kq-dock-container"
        onTouchStart={(e) => {
          if (e.touches[0]) updateTouchWaveFromX(e.touches[0].clientX);
        }}
        onTouchMove={(e) => {
          if (e.touches[0]) updateTouchWaveFromX(e.touches[0].clientX);
        }}
        onTouchEnd={() => setTouchWaveIdx(null)}
        onTouchCancel={() => setTouchWaveIdx(null)}
      >
        {STUDENT_DOCK_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          const isTouchFocused = touchWaveIdx === idx;
          return (
            <Link
              key={item.name}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              to={item.href}
              aria-label={item.name}
              style={getTouchWaveStyle(idx, active)}
              className={`kq-dock-item ${active ? 'is-active' : ''} ${isTouchFocused ? 'is-touch-active' : ''}`}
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
