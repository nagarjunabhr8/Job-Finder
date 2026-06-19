'use client';

import { useState } from 'react';
import { Search, Loader2, Link2, CheckCircle2, AlertCircle } from 'lucide-react';
import { TagInput } from './TagInput';
import type { CandidateProfile } from '../types';

const DEFAULT: CandidateProfile = {
  name: '',
  experience: 5,
  skills: [],
  location: '',
  targetRoles: [],
  email: '',
};

interface Props {
  onSubmit: (profile: CandidateProfile) => void;
  isLoading: boolean;
}

export function ProfileForm({ onSubmit, isLoading }: Props) {
  const [profile, setProfile] = useState<CandidateProfile>(DEFAULT);
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [importState, setImportState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [importMsg, setImportMsg] = useState('');

  const set = <K extends keyof CandidateProfile>(key: K, value: CandidateProfile[K]) =>
    setProfile((p) => ({ ...p, [key]: value }));

  const handleImport = async () => {
    if (!linkedinUrl.trim()) return;
    setImportState('loading');
    setImportMsg('');

    try {
      const res = await fetch('/api/fetch-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: linkedinUrl.trim() }),
      });

      const json = await res.json() as { profile?: Partial<CandidateProfile>; error?: string };

      if (!res.ok || json.error) {
        throw new Error(json.error ?? 'Failed to import profile');
      }

      const p = json.profile!;
      setProfile((prev) => ({
        ...prev,
        name: p.name || prev.name,
        experience: p.experience ?? prev.experience,
        skills: p.skills?.length ? p.skills : prev.skills,
        location: p.location || prev.location,
        targetRoles: p.targetRoles?.length ? p.targetRoles : prev.targetRoles,
      }));

      setImportState('done');
      setImportMsg('Profile imported! Review and adjust below, then click Find Jobs.');
    } catch (err) {
      setImportState('error');
      setImportMsg(err instanceof Error ? err.message : 'Import failed');
    }
  };

  const handleSubmit = (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (!profile.name.trim()) return alert('Please enter your full name.');
    if (!profile.skills.length) return alert('Add at least one skill.');
    if (!profile.targetRoles.length) return alert('Add at least one target role.');
    if (!profile.email.trim()) return alert('Please enter an email address.');
    onSubmit(profile);
  };

  const field =
    'block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500';
  const label = 'block text-sm font-medium text-gray-700 mb-1';

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5">
      <h2 className="text-lg font-semibold text-gray-900">Your Profile</h2>

      {/* ── LinkedIn Import ───────────────────────── */}
      <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Link2 size={16} className="text-blue-600" />
          <span className="text-sm font-medium text-blue-800">Import from LinkedIn Profile</span>
          <span className="text-xs text-blue-500 ml-auto">optional</span>
        </div>

        <div className="flex gap-2">
          <input
            type="url"
            value={linkedinUrl}
            onChange={(e) => {
              setLinkedinUrl(e.target.value);
              setImportState('idle');
              setImportMsg('');
            }}
            placeholder="https://www.linkedin.com/in/your-profile"
            className="flex-1 rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <button
            type="button"
            onClick={handleImport}
            disabled={importState === 'loading' || !linkedinUrl.trim()}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors whitespace-nowrap"
          >
            {importState === 'loading' ? (
              <><Loader2 size={13} className="animate-spin" /> Importing…</>
            ) : (
              'Auto-fill'
            )}
          </button>
        </div>

        {importState === 'done' && (
          <div className="flex items-start gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
            <CheckCircle2 size={13} className="mt-0.5 shrink-0" />
            <span>{importMsg}</span>
          </div>
        )}
        {importState === 'error' && (
          <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            <AlertCircle size={13} className="mt-0.5 shrink-0" />
            <span>{importMsg}</span>
          </div>
        )}

        <p className="text-xs text-blue-500">
          We use your public profile to auto-fill the form. You can edit any field before searching.
        </p>
      </div>

      {/* ── Manual Fields ─────────────────────────── */}

      <div>
        <label className={label}>Full Name</label>
        <input
          type="text"
          required
          value={profile.name}
          onChange={(e) => set('name', e.target.value)}
          placeholder="e.g. Nagarjuna Behara"
          className={field}
        />
      </div>

      <div>
        <label className={label}>Years of Experience</label>
        <input
          type="number"
          required
          min={0}
          max={40}
          value={profile.experience}
          onChange={(e) => set('experience', Number(e.target.value))}
          className={field}
        />
      </div>

      <div>
        <label className={label}>Preferred Location</label>
        <input
          type="text"
          required
          value={profile.location}
          onChange={(e) => set('location', e.target.value)}
          placeholder="e.g. Hyderabad"
          className={field}
        />
        <p className="mt-1 text-xs text-gray-400">Remote jobs are always included.</p>
      </div>

      <div>
        <label className={label}>
          Skills{' '}
          <span className="text-gray-400 font-normal">(press Enter or comma to add)</span>
        </label>
        <TagInput
          tags={profile.skills}
          onChange={(tags) => set('skills', tags)}
          placeholder="e.g. Selenium, Playwright, Java…"
        />
      </div>

      <div>
        <label className={label}>
          Target Roles{' '}
          <span className="text-gray-400 font-normal">(press Enter or comma to add)</span>
        </label>
        <TagInput
          tags={profile.targetRoles}
          onChange={(tags) => set('targetRoles', tags)}
          placeholder="e.g. SDET, Lead QA Engineer…"
        />
      </div>

      <div>
        <label className={label}>Send Results To (Email)</label>
        <input
          type="email"
          required
          value={profile.email}
          onChange={(e) => set('email', e.target.value)}
          placeholder="you@gmail.com"
          className={field}
        />
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors text-sm"
      >
        {isLoading ? (
          <><Loader2 size={16} className="animate-spin" /> Searching Jobs…</>
        ) : (
          <><Search size={16} /> Find Matching Jobs</>
        )}
      </button>
    </form>
  );
}
