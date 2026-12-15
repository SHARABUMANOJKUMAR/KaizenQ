import React, { useState, useEffect } from 'react';
import { Award, Copy, Printer, Share2, X, Check, ExternalLink, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import type { Certificate } from '../../services/achievementService';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

interface CertificatePreviewModalProps {
  certificate: Certificate;
  onClose: () => void;
}

const LOCAL_CERT_REGISTRY_KEY = 'kaizenq_certificates_registry_v1';

export const CertificatePreviewModal: React.FC<CertificatePreviewModalProps> = ({
  certificate,
  onClose,
}) => {
  const { user, userProfile } = useAuth();
  const [copied, setCopied] = useState(false);

  const dynamicStudentName =
    certificate.studentName ||
    userProfile?.fullName ||
    userProfile?.name ||
    user?.displayName ||
    'Student Learner';

  const dynamicStudentId =
    certificate.studentId ||
    (user?.uid ? 'STU-' + user.uid.substring(0, 6).toUpperCase() : 'STU-KAIZENQ');

  const courseTitleMap: Record<string, string> = {
    course_linux_101: 'Linux Systems & Administration Mastery',
    'linux-systems-administration-mastery': 'Linux Systems & Administration Mastery',
    'git-github-mastery': 'Git & GitHub Mastery',
    'kubernetes-complete-course-beginner-to-advanced': 'Kubernetes Complete Course',
    'react-js-complete-course': 'React JS Complete Course',
    'c-programming': 'Complete C Programming Mastery',
    'python-through-oops': 'Python Through OOPs',
    'java-through-oops': 'Java Through OOPs',
  };

  const dynamicCourseTitle =
    certificate.courseTitle ||
    (certificate as any).courseName ||
    courseTitleMap[String(certificate.courseId || '').toLowerCase()] ||
    'Engineering & Systems Mastery';

  const dynamicDate =
    certificate.completionDate ||
    new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const safeVerificationId =
    certificate.verificationId ||
    `KQ-${(certificate.courseId || 'CERT').slice(0, 6).toUpperCase()}-${dynamicStudentId}`;

  const verifyPath = `/verify-certificate/${encodeURIComponent(safeVerificationId)}`;
  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${verifyPath}` : verifyPath;

  // Register certificate in local registry + Supabase + Java backend when opened
  useEffect(() => {
    const record = {
      certificateId: safeVerificationId,
      verificationId: safeVerificationId,
      studentId: dynamicStudentId,
      studentName: dynamicStudentName,
      studentEmail: user?.email || '',
      courseId: String(certificate.courseId || ''),
      courseTitle: dynamicCourseTitle,
      instructorName: certificate.instructorName || 'KaizenQ Academic Board',
      completionDate: dynamicDate,
      issueDate: dynamicDate,
      status: 'VALID',
    };

    try {
      const raw = localStorage.getItem(LOCAL_CERT_REGISTRY_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const arr = Array.isArray(list) ? list : [];
      if (!arr.some((c: any) => c.verificationId === safeVerificationId)) {
        arr.unshift(record);
        localStorage.setItem(LOCAL_CERT_REGISTRY_KEY, JSON.stringify(arr));
      }
    } catch {}

    if (db && user?.uid) {
      void setDoc(
        doc(db, 'certificates', safeVerificationId),
        {
          verificationId: safeVerificationId,
          verification_id: safeVerificationId,
          userId: user.uid,
          user_id: user.uid,
          courseId: String(certificate.courseId || '') || null,
          course_id: String(certificate.courseId || '') || null,
          studentName: dynamicStudentName,
          student_name: dynamicStudentName,
          courseTitle: dynamicCourseTitle,
          course_title: dynamicCourseTitle,
          instructorName: certificate.instructorName || 'KaizenQ Academic Board',
          issuedAt: new Date().toISOString(),
          issued_at: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    }

    fetch(`${API_BASE_URL}/certificates/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    }).catch(() => {});
  }, [safeVerificationId, dynamicStudentId, dynamicStudentName, dynamicCourseTitle, dynamicDate, certificate.courseId, certificate.instructorName, user?.uid, user?.email]);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(safeVerificationId);
      setCopied(true);
      toast.success('Verification ID copied.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy.');
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Verification link copied to clipboard.');
    } catch {
      toast.error('Unable to copy link.');
    }
  };

  const handlePrintPdf = () => {
    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>KaizenQ Certificate - ${dynamicStudentName}</title>
  <style>
    @page { size: landscape; margin: 12mm; }
    body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; margin: 0; padding: 32px; background: #fff; color: #0f172a; }
    .frame { border: 2px solid #cbd5e1; padding: 48px 56px; border-radius: 12px; text-align: center; max-width: 960px; margin: 0 auto; }
    .eyebrow { font-size: 12px; letter-spacing: 0.2em; text-transform: uppercase; color: #4f46e5; font-weight: 700; }
    h1 { font-size: 36px; margin: 12px 0 8px; }
    .subtitle { font-size: 14px; color: #64748b; }
    .name { font-size: 32px; font-weight: 800; color: #0f172a; margin: 28px 0 12px; border-bottom: 2px solid #e2e8f0; display: inline-block; padding: 0 28px 8px; }
    .course { font-size: 20px; font-weight: 700; color: #4f46e5; margin: 12px 0 28px; }
    .meta { display: flex; justify-content: space-between; margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #475569; text-align: left; }
  </style>
</head>
<body>
  <div class="frame">
    <div class="eyebrow">KaizenQ LMS &bull; Shaivika IT Technologies</div>
    <h1>Certificate of Completion</h1>
    <p class="subtitle">This certifies that</p>
    <div class="name">${dynamicStudentName}</div>
    <p class="subtitle">has successfully completed all modules and assessments for</p>
    <div class="course">${dynamicCourseTitle}</div>
    <div class="meta">
      <div><strong>Issue Date:</strong><br />${dynamicDate}</div>
      <div><strong>Issued By:</strong><br />${certificate.instructorName || 'KaizenQ Academic Board'}</div>
      <div><strong>Verification ID:</strong><br />${safeVerificationId}</div>
    </div>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`;

    const w = window.open('', '_blank');
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
    } else {
      window.print();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-4xl w-full shadow-lg space-y-5 font-['Sora']">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-950 dark:text-white">
                Official Course Certificate
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Issued to {dynamicStudentName} &bull; {dynamicStudentId}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean Printable Certificate Canvas */}
        <div className="bg-[#f8fafc] dark:bg-slate-950 border-2 border-slate-200 dark:border-slate-800 rounded-xl p-8 sm:p-12 text-center space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold tracking-widest uppercase text-indigo-600 dark:text-indigo-400">
              KaizenQ LMS
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" /> Verified Credential
            </span>
          </div>

          <div className="space-y-2 pt-2">
            <p className="text-xs uppercase tracking-widest text-slate-400 font-semibold">
              Certificate of Completion
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white">
              {dynamicStudentName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              has successfully completed the structured curriculum &amp; practical labs for
            </p>
            <p className="text-base sm:text-lg font-bold text-indigo-600 dark:text-indigo-400 pt-1">
              {dynamicCourseTitle}
            </p>
          </div>

          <div className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-left text-xs">
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Issued By</p>
              <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                {certificate.instructorName || 'Shaivika IT Technologies'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Completion Date</p>
              <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">{dynamicDate}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Verification ID</p>
              <p className="font-mono font-bold text-slate-800 dark:text-slate-200 mt-0.5 truncate">
                {safeVerificationId}
              </p>
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyId}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied ID' : 'Copy ID'}</span>
            </button>
            <Link
              to={verifyPath}
              onClick={onClose}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Verify Page</span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Copy Link</span>
            </button>

            <button
              type="button"
              onClick={handlePrintPdf}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
