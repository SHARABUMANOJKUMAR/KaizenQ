import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  Award,
  Calendar,
  User,
  BookOpen,
  Loader2,
  Search,
  Printer,
} from 'lucide-react';
import { API_BASE_URL } from '@/config/api';
import { supabase } from '@/lib/supabase';

export interface VerifiedCertificate {
  certificateId: string;
  verificationId?: string;
  studentName: string;
  studentEmail?: string;
  studentId?: string;
  courseName?: string;
  courseTitle?: string;
  instructorName?: string;
  issueDate?: string;
  completionDate?: string;
  status?: string;
}

const LOCAL_CERT_REGISTRY_KEY = 'kaizenq_certificates_registry_v1';

export const VerifyCertificate: React.FC = () => {
  const { verificationId: routeParamId } = useParams<{ verificationId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const certId = routeParamId || searchParams.get('id') || searchParams.get('certificateId') || '';
  const [lookupInput, setLookupInput] = useState(certId);
  const [loading, setLoading] = useState<boolean>(Boolean(certId));
  const [certificate, setCertificate] = useState<VerifiedCertificate | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLookupInput(certId);
    if (!certId) {
      setLoading(false);
      setCertificate(null);
      setError(null);
      return;
    }

    const fetchVerification = async () => {
      setLoading(true);
      setError(null);
      try {
        // 1. Check Java backend API
        try {
          const res = await fetch(`${API_BASE_URL}/certificates/verify/${encodeURIComponent(certId)}`);
          if (res.ok) {
            const data = await res.json();
            const certPayload = data.data || data.certificate;
            if (data.success && certPayload) {
              setCertificate(certPayload);
              return;
            }
          }
        } catch {}

        // 2. Check Supabase certificates table if configured
        if (supabase) {
          try {
            const { data } = await supabase
              .from('certificates')
              .select('*')
              .eq('verification_id', certId)
              .maybeSingle();
            if (data) {
              setCertificate({
                certificateId: data.verification_id || data.id,
                verificationId: data.verification_id || data.id,
                studentName: data.student_name,
                courseTitle: data.course_title,
                instructorName: 'KaizenQ Academic Board',
                issueDate: data.issued_at ? new Date(data.issued_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
                status: 'VALID',
              });
              return;
            }
          } catch {}
        }

        // 3. Check local browser registry
        const raw = localStorage.getItem(LOCAL_CERT_REGISTRY_KEY);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) {
            const found = arr.find(
              (c: any) =>
                String(c.verificationId || '').toLowerCase() === certId.toLowerCase() ||
                String(c.certificateId || '').toLowerCase() === certId.toLowerCase()
            );
            if (found) {
              setCertificate(found);
              return;
            }
          }
        }

        setCertificate(null);
        setError('No matching certificate found for this Verification ID.');
      } finally {
        setLoading(false);
      }
    };

    void fetchVerification();
  }, [certId]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupInput.trim();
    if (!cleaned) return;
    navigate(`/verify-certificate/${encodeURIComponent(cleaned)}`);
  };

  const isRevoked = certificate?.status?.toUpperCase() === 'REVOKED';

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-950 dark:text-white tracking-tight">
          Verify Certificate
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Check authenticity of any KaizenQ &amp; Shaivika IT Technologies course or internship credential
        </p>
      </div>

      {/* Verification Search Card */}
      <form
        onSubmit={handleSearch}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row gap-2.5"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
            placeholder="Enter Certificate Verification ID (e.g. KQ-LINUX-STU-...)..."
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-indigo-500"
          />
        </div>
        <button
          type="submit"
          className="h-10 px-5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer shrink-0"
        >
          Verify ID
        </button>
      </form>

      {/* States */}
      {!certId && !loading && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-12 px-6 text-center space-y-2">
          <Award className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Enter a Verification ID above
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Paste the certificate ID printed on a KaizenQ certificate to verify recipient, course title, and issue date.
          </p>
        </div>
      )}

      {loading && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-12 text-center space-y-2">
          <Loader2 className="w-6 h-6 text-indigo-600 animate-spin mx-auto" />
          <p className="text-xs text-slate-500">Verifying credential...</p>
        </div>
      )}

      {!loading && error && certId && (
        <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-xl p-6 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
          <h3 className="text-sm font-bold text-slate-950 dark:text-white">Certificate Not Found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Verification ID <span className="font-mono font-semibold">{certId}</span> was not found in the credential registry.
          </p>
        </div>
      )}

      {!loading && certificate && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div
            className={`p-3.5 rounded-lg border flex items-center gap-3 ${
              isRevoked
                ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
                : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {isRevoked ? <ShieldAlert className="w-5 h-5 shrink-0" /> : <ShieldCheck className="w-5 h-5 shrink-0" />}
            <div>
              <p className="text-xs font-bold">
                {isRevoked ? 'Credential Revoked' : 'Valid Official Credential'}
              </p>
              <p className="text-[11px] opacity-80">
                Verified by KaizenQ Credential Registry &bull; Shaivika IT Technologies
              </p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500 inline-flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" /> Recipient
              </span>
              <span className="font-bold text-slate-950 dark:text-white">{certificate.studentName}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500 inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" /> Track
              </span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400">
                {certificate.courseTitle || certificate.courseName}
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500 inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> Issue Date
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {certificate.issueDate || certificate.completionDate}
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-500 inline-flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5" /> Verification ID
              </span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {certificate.certificateId || certificate.verificationId}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Verification Record</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default VerifyCertificate;
