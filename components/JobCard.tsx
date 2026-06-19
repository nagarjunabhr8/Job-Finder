'use client';

import { useState } from 'react';
import { ExternalLink, Copy, Check, ChevronDown, ChevronUp, Building2, Briefcase } from 'lucide-react';
import type { Job } from '../types';

// ── Source badge ──────────────────────────────────────────────────────────────
function SourceBadge({ source }: { source: Job['source'] }) {
  const styles: Record<Job['source'], string> = {
    Naukri: 'bg-orange-100 text-orange-700 border-orange-200',
    LinkedIn: 'bg-blue-100 text-blue-700 border-blue-200',
    Both: 'bg-purple-100 text-purple-700 border-purple-200',
  };
  const icons: Record<Job['source'], string> = {
    Naukri: '🔶',
    LinkedIn: '🔷',
    Both: '✦',
  };
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${styles[source]}`}>
      {icons[source]} {source}
    </span>
  );
}

// ── Score badge ───────────────────────────────────────────────────────────────
function ScoreBadge({ score }: { score: number }) {
  const color =
    score >= 80 ? 'bg-green-100 text-green-800 border-green-200' :
    score >= 60 ? 'bg-blue-100 text-blue-800 border-blue-200' :
                  'bg-amber-100 text-amber-800 border-amber-200';
  return (
    <span className={`inline-flex items-center text-xs font-bold px-2.5 py-0.5 rounded-full border ${color}`}>
      {score}/100
    </span>
  );
}

// ── Main card ─────────────────────────────────────────────────────────────────
export function JobCard({ job }: { job: Job }) {
  const [copied, setCopied] = useState(false);
  const [showPost, setShowPost] = useState(false);
  const [showDesc, setShowDesc] = useState(false);

  const copyPost = async () => {
    await navigator.clipboard.writeText(job.linkedin_post);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const hasCareerPortal =
    job.career_portal_url &&
    job.career_portal_url !== 'Not available' &&
    job.career_portal_url !== 'Not found' &&
    job.career_portal_url.startsWith('http');

  const applyPortalLabel =
    job.source === 'LinkedIn' ? 'Apply on LinkedIn' :
    job.source === 'Both'     ? 'Apply on Naukri'  :
                                'Apply on Naukri';

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      {/* colour bar */}
      <div className={`h-1 ${job.source === 'LinkedIn' ? 'bg-blue-500' : job.source === 'Both' ? 'bg-gradient-to-r from-orange-400 to-blue-500' : 'bg-orange-500'}`} />

      <div className="p-5">

        {/* Row 1: rank + badges */}
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">#{job.rank}</span>
          <SourceBadge source={job.source} />
          <ScoreBadge score={job.score} />
        </div>

        {/* Row 2: title + company */}
        <h3 className="text-base font-semibold text-gray-900 leading-snug">{job.job_title}</h3>
        <p className="text-sm text-blue-600 font-medium mt-0.5">{job.company}</p>

        {/* Row 3: meta */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2.5 text-xs text-gray-500">
          <span>📍 {job.location}</span>
          <span>💼 {job.experience_required}</span>
          <span>📅 {job.posted_date}</span>
        </div>

        {/* Job description */}
        {job.description && (
          <div className="mt-3">
            <p className={`text-xs text-gray-600 leading-relaxed ${!showDesc ? 'line-clamp-2' : ''}`}>
              {job.description}
            </p>
            {job.description.length > 120 && (
              <button
                onClick={() => setShowDesc((v) => !v)}
                className="text-xs text-blue-500 hover:text-blue-700 mt-0.5 flex items-center gap-0.5"
              >
                {showDesc ? <><ChevronUp size={11} /> Show less</> : <><ChevronDown size={11} /> Read more</>}
              </button>
            )}
          </div>
        )}

        {/* Skills */}
        <div className="mt-3 space-y-1.5">
          {job.skills_matched.length > 0 && (
            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-xs text-gray-400 w-14 shrink-0">✅ Match</span>
              {job.skills_matched.map((s) => (
                <span key={s} className="bg-green-50 text-green-700 text-xs px-2 py-0.5 rounded-full border border-green-200">{s}</span>
              ))}
            </div>
          )}
          {job.skills_missing.length > 0 && (
            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-xs text-gray-400 w-14 shrink-0">❌ Missing</span>
              {job.skills_missing.map((s) => (
                <span key={s} className="bg-red-50 text-red-600 text-xs px-2 py-0.5 rounded-full border border-red-200">{s}</span>
              ))}
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap gap-2 mt-4">

          {/* Apply on portal (Naukri / LinkedIn) */}
          <a
            href={job.apply_url}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center gap-1.5 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors ${
              job.source === 'LinkedIn' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-orange-500 hover:bg-orange-600'
            }`}
          >
            <Briefcase size={12} />
            {applyPortalLabel}
          </a>

          {/* Apply on company career site */}
          {hasCareerPortal ? (
            <a
              href={job.career_portal_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-900 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
            >
              <Building2 size={12} />
              Company Career Site
            </a>
          ) : (
            <span className="flex items-center gap-1.5 bg-gray-100 text-gray-400 text-xs px-3 py-1.5 rounded-lg cursor-not-allowed">
              <Building2 size={12} />
              Career Site N/A
            </span>
          )}

          {/* LinkedIn post toggle */}
          <button
            onClick={() => setShowPost((v) => !v)}
            className="flex items-center gap-1.5 border border-gray-200 hover:bg-gray-50 text-gray-600 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ml-auto"
          >
            {showPost ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            LinkedIn Post
          </button>
        </div>

        {/* LinkedIn post draft */}
        {showPost && (
          <div className="mt-4 bg-gray-50 rounded-lg p-3 relative border border-gray-100">
            <button
              onClick={copyPost}
              className="absolute top-2 right-2 flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 bg-white border border-gray-200 px-2 py-1 rounded"
            >
              {copied ? <><Check size={11} className="text-green-500" /> Copied</> : <><Copy size={11} /> Copy</>}
            </button>
            <pre className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed font-sans pr-14">
              {job.linkedin_post}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
