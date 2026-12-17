import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { LogOut, X, Loader2, CheckCircle2 } from 'lucide-react';

export interface LogoutConfirmModalProps {
  isOpen: boolean;
  userName?: string;
  userEmail?: string;
  userRole?: string;
  userAvatar?: string;
  onConfirm: () => void;
  onCancel: () => void;
  isProcessing?: boolean;
}

export const LogoutConfirmModal: React.FC<LogoutConfirmModalProps> = ({
  isOpen,
  userName = 'User',
  userEmail,
  userRole = 'student',
  userAvatar,
  onConfirm,
  onCancel,
  isProcessing = false,
}) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle keyboard shortcuts (Escape to cancel, Enter to confirm)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      } else if (e.key === 'Enter' && !isProcessing) {
        e.preventDefault();
        onConfirm();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel, onConfirm, isProcessing]);

  const roleFormatted =
    userRole === 'admin'
      ? 'Administrator'
      : userRole === 'instructor'
      ? 'Instructor / Mentor'
      : 'Student Scholar';

  const roleBadgeColor =
    userRole === 'admin'
      ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/30'
      : userRole === 'instructor'
      ? 'bg-purple-50 dark:bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-500/30'
      : 'bg-sky-50 dark:bg-sky-500/15 text-[#0284c7] dark:text-sky-400 border-sky-200 dark:border-sky-500/30';

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/45 dark:bg-slate-950/75 backdrop-blur-sm font-sans pointer-events-auto select-none"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isProcessing) {
              onCancel();
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl text-slate-900 dark:text-slate-100 space-y-5 pointer-events-auto"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <LogOut className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="logout-modal-title"
                    className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight"
                  >
                    Sign out of KaizenQ?
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    You can sign back in anytime to continue learning.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isProcessing) onCancel();
                }}
                aria-label="Close modal"
                disabled={isProcessing}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* User Profile Card */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 flex items-center gap-3">
              {userAvatar ? (
                <img
                  src={userAvatar}
                  alt={userName}
                  className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#0284c7] text-white font-bold text-sm flex items-center justify-center shrink-0">
                  {userName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-[165px] sm:max-w-[200px]">
                    {userName}
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${roleBadgeColor}`}
                  >
                    {roleFormatted}
                  </span>
                </div>
                {userEmail && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {userEmail}
                  </p>
                )}
              </div>
            </div>

            {/* Auto-save reassurance */}
            <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-medium px-1">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Your course progress and sandbox work are saved automatically.</span>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col-reverse sm:flex-row items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isProcessing) onCancel();
                }}
                disabled={isProcessing}
                className="w-full sm:w-1/2 py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer text-center disabled:opacity-50"
              >
                Stay Signed In
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isProcessing) onConfirm();
                }}
                disabled={isProcessing}
                className="w-full sm:w-1/2 py-2.5 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-60"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing Out...</span>
                  </>
                ) : (
                  <>
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (!mounted || typeof document === 'undefined') {
    return null;
  }

  return createPortal(modalContent, document.body);
};

export default LogoutConfirmModal;
