import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  FileText,
  Briefcase,
  UserCheck,
  GraduationCap,
  Tag,
} from 'lucide-react';

export interface AdminIsoNavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DEFAULT_ADMIN_ITEMS: AdminIsoNavItem[] = [
  { name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
  { name: 'Courses', href: '/admin/courses', icon: BookOpen },
  { name: 'Content', href: '/admin/course-content', icon: FileText },
  { name: 'Internships', href: '/admin/careers', icon: Briefcase },
  { name: 'Students', href: '/admin/students', icon: UserCheck },
  { name: 'Instructors', href: '/admin/instructors', icon: GraduationCap },
  { name: 'Coupons', href: '/admin/coupons', icon: Tag },
];

interface AdminIsometricMenuProps {
  items?: AdminIsoNavItem[];
  isItemActive: (href: string) => boolean;
  onNavigate?: () => void;
}

export const AdminIsometricMenu: React.FC<AdminIsometricMenuProps> = ({
  items = DEFAULT_ADMIN_ITEMS,
  isItemActive,
  onNavigate,
}) => {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [isDimmed, setIsDimmed] = useState(false);
  const idleTimerRef = useRef<number | null>(null);

  const resetIdleTimer = React.useCallback(() => {
    setIsDimmed(false);
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      setIsDimmed(true);
    }, 10000);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setIsDimmed(false);
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      return;
    }
    resetIdleTimer();
    return () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
    };
  }, [isOpen, resetIdleTimer]);

  const activeIdx = Math.max(
    0,
    items.findIndex((item) => isItemActive(item.href))
  );
  const count = items.length || 1;
  const activeAngleDeg = (360 / count) * activeIdx - 90;
  const currentItem = items[activeIdx];

  const handleToggleKnob = () => {
    setIsOpen((prev) => !prev);
  };

  const handleSelect = (href: string) => {
    navigate(href);
    onNavigate?.();
    setIsOpen(false);
  };

  return (
    <div
      className={`kq-rotary-dock ${isDimmed && !isOpen ? 'is-dimmed' : ''}`}
      onMouseEnter={resetIdleTimer}
      onFocus={resetIdleTimer}
      onTouchStart={resetIdleTimer}
      aria-label="Admin Rotary Navigation"
    >
      <div
        className={`kq-rotary-selector ${isOpen ? 'active' : ''}`}
        style={
          {
            '--angle': `${isOpen ? activeAngleDeg : -90}deg`,
          } as React.CSSProperties
        }
      >
        <button
          type="button"
          onClick={handleToggleKnob}
          className="kq-rotary-knob"
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Close admin menu' : 'Open admin menu'}
          title={isOpen ? 'Close Admin Menu' : `Admin Menu (${currentItem?.name || 'Dashboard'})`}
        >
          <span className="sr-only">Toggle Admin Menu</span>
        </button>

        <ul>
          {items.map((item, idx) => {
            const Icon = item.icon;
            const selected = idx === activeIdx;
            const itemDeg = (360 / count) * idx;

            return (
              <li
                key={item.href}
                className={selected ? 'is-selected' : ''}
                style={
                  {
                    '--item-deg': `${itemDeg}deg`,
                    '--item-delay': `${idx * 0.04}s`,
                  } as React.CSSProperties
                }
              >
                <button
                  type="button"
                  onClick={() => handleSelect(item.href)}
                  title={item.name}
                  aria-label={item.name}
                  aria-current={selected ? 'page' : undefined}
                  className="kq-rotary-item-btn"
                >
                  <span
                    className="kq-rotary-icon-wrap"
                    style={{ transform: `rotate(${-itemDeg}deg)` }}
                  >
                    <Icon className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                  </span>
                </button>
                <span
                  className="kq-rotary-tooltip"
                  style={{ transform: `rotate(${-itemDeg}deg)` }}
                >
                  {item.name}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};
