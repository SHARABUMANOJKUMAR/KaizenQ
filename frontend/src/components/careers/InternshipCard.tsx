import React from 'react';
import {
  MapPin,
  Clock,
  Users,
  Sparkles,
  ArrowRight,
  DollarSign,
} from 'lucide-react';
import type { Internship } from '@/services/internshipService';

interface InternshipCardProps {
  internship: Internship;
  onApply: (internship: Internship) => void;
  onViewDetails: (internship: Internship) => void;
}

const getInternshipImage = (internship: Internship): string => {
  const text = `${internship.title || ''} ${internship.domain || ''} ${internship.requiredSkills || ''}`.toLowerCase();
  if (text.includes('ai') || text.includes('machine') || text.includes('data'))
    return 'https://images.unsplash.com/photo-1555949963-aa79dcee981c?auto=format&fit=crop&w=900&fm=webp&q=80';
  if (text.includes('cloud') || text.includes('devops') || text.includes('kubernetes') || text.includes('aws'))
    return 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=900&fm=webp&q=80';
  if (text.includes('mobile') || text.includes('android') || text.includes('flutter') || text.includes('ios'))
    return 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=900&fm=webp&q=80';
  if (text.includes('security') || text.includes('cyber') || text.includes('linux'))
    return 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=900&fm=webp&q=80';
  if (text.includes('java') || text.includes('backend') || text.includes('python') || text.includes('api'))
    return 'https://images.unsplash.com/photo-1504639725590-34d0984388bd?auto=format&fit=crop&w=900&fm=webp&q=80';
  return 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&fm=webp&q=80';
};

export const InternshipCard: React.FC<InternshipCardProps> = ({
  internship,
  onApply,
  onViewDetails,
}) => {
  const isRemote = internship.internshipType?.toUpperCase() === 'REMOTE';
  const isHybrid = internship.internshipType?.toUpperCase() === 'HYBRID';

  return (
    <article className="kq-intern-card">
      <img
        className="kq-intern-layer kq-intern-bg"
        src={getInternshipImage(internship)}
        alt={internship.title}
        loading="lazy"
      />

      <div className="kq-intern-layer kq-intern-badges">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-950/75 text-white border border-white/20 backdrop-blur-sm">
            {internship.domain}
          </span>
          <span
            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide border backdrop-blur-sm ${
              isRemote
                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-400/40'
                : isHybrid
                ? 'bg-amber-950/80 text-amber-300 border-amber-400/40'
                : 'bg-purple-950/80 text-purple-300 border-purple-400/40'
            }`}
          >
            {internship.internshipType}
          </span>
        </div>

        {internship.isFeatured && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/90 text-slate-950 shadow-sm">
            <Sparkles className="w-3 h-3" />
            Featured
          </span>
        )}
      </div>

      <div className="kq-intern-layer kq-intern-content">
        <div>
          <h3 className="kq-intern-title line-clamp-2">{internship.title}</h3>

          <div className="kq-intern-details space-y-2.5 mt-3">
            <p className="text-xs text-slate-200 line-clamp-2 leading-relaxed m-0">
              {internship.description ||
                'Structured enterprise-grade project deliverables and technical mentorship.'}
            </p>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                {internship.duration}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                {internship.openings} openings
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-rose-400" />
                {internship.location || 'Remote'}
              </span>
              <span className="inline-flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                {internship.stipendAmount || 'Performance Stipend'}
              </span>
            </div>
          </div>
        </div>

        <div className="kq-intern-actions flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onApply(internship)}
            className="kq-intern-btn"
          >
            <span>Apply Now</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onViewDetails(internship)}
            className="kq-intern-btn-ghost"
          >
            Details
          </button>
        </div>
      </div>
    </article>
  );
};
