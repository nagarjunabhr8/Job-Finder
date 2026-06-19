'use client';

import { useState } from 'react';
import { BotMessageSquare, Mail, CheckCircle2, AlertCircle } from 'lucide-react';
import { ProfileForm } from '../components/ProfileForm';
import { JobCard } from '../components/JobCard';
import { StatusLog } from '../components/StatusLog';
import type { CandidateProfile, Job } from '../types';

type Phase = 'idle' | 'running' | 'done' | 'error';

export default function Home() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [statusLog, setStatusLog] = useState<string[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [emailSentTo, setEmailSentTo] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (profile: CandidateProfile) => {
    setPhase('running');
    setStatusLog(['Agent initialised — starting job search…']);
    setJobs([]);
    setErrorMsg('');
    setEmailSentTo('');

    try {
      const res = await fetch('/api/find-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      });

      if (!res.body) throw new Error('No response body from server');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';

        for (const part of parts) {
          if (!part.startsWith('data: ')) continue;
          const payload = JSON.parse(part.slice(6)) as { event: string; data: unknown };

          if (payload.event === 'status') {
            setStatusLog((prev) => [...prev, payload.data as string]);
          }
          if (payload.event === 'complete') {
            setJobs(payload.data as Job[]);
            setEmailSentTo(profile.email);
            setPhase('done');
          }
          if (payload.event === 'error') {
            setErrorMsg(payload.data as string);
            setPhase('error');
          }
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unknown error');
      setPhase('error');
    }
  };

  const showRightPanel = phase !== 'idle';

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 text-white px-6 py-5 shadow-md">
        <div className="max-w-7xl mx-auto flex items-center gap-3">
          <BotMessageSquare size={28} className="text-blue-200" />
          <div>
            <h1 className="text-xl font-bold tracking-tight">Job Finder Agent</h1>
            <p className="text-blue-200 text-xs mt-0.5">
              Naukri (primary) + LinkedIn · Up to 10 verified matches · Job description · Direct &amp; career portal apply links
            </p>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8">
        <div className={`grid gap-8 ${showRightPanel ? 'lg:grid-cols-[420px_1fr]' : 'max-w-lg mx-auto'}`}>
          {/* Left: Form */}
          <div>
            <ProfileForm onSubmit={handleSubmit} isLoading={phase === 'running'} />
          </div>

          {/* Right: Results */}
          {showRightPanel && (
            <div className="space-y-5 min-w-0">
              {/* Status log */}
              <StatusLog messages={statusLog} isLoading={phase === 'running'} />

              {/* Email confirmation */}
              {phase === 'done' && emailSentTo && (
                <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
                  <CheckCircle2 size={18} className="text-green-600 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-green-800">Email sent successfully!</p>
                    <p className="text-xs text-green-600 mt-0.5 flex items-center gap-1">
                      <Mail size={11} /> {emailSentTo}
                    </p>
                  </div>
                </div>
              )}

              {/* Error */}
              {phase === 'error' && (
                <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                  <AlertCircle size={18} className="text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-red-800">Something went wrong</p>
                    <p className="text-xs text-red-600 mt-1 font-mono">{errorMsg}</p>
                  </div>
                </div>
              )}

              {/* No results */}
              {phase === 'done' && jobs.length === 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-amber-800 text-sm">
                  <strong>No matching jobs found today.</strong>
                  <p className="mt-1 text-xs text-amber-700">
                    The agent searched Naukri &amp; LinkedIn but no listings matched your profile filters. You'll still receive an email. Try again tomorrow!
                  </p>
                </div>
              )}

              {/* Results header */}
              {jobs.length > 0 && (
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-gray-700">
                    {jobs.length} Matched Job{jobs.length !== 1 ? 's' : ''} Found
                  </h2>
                  <div className="flex items-center gap-2 text-xs text-gray-400">
                    <span>🔶 Naukri: {jobs.filter(j => j.source === 'Naukri' || j.source === 'Both').length}</span>
                    <span>🔷 LinkedIn: {jobs.filter(j => j.source === 'LinkedIn' || j.source === 'Both').length}</span>
                  </div>
                </div>
              )}

              {/* Job cards */}
              {jobs.map((job) => (
                <JobCard key={`${job.rank}-${job.company}`} job={job} />
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="border-t border-gray-200 py-4 text-center text-xs text-gray-400">
        Job Finder Agent · Powered by Claude claude-sonnet-4-6 · Sources: Naukri.com &amp; LinkedIn
      </footer>
    </div>
  );
}
