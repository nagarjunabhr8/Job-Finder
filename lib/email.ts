import nodemailer from 'nodemailer';
import type { CandidateProfile, Job } from '../types';

function scoreColor(score: number) {
  if (score >= 80) return '#16a34a';
  if (score >= 60) return '#2563eb';
  return '#d97706';
}

function sourceBadge(source: Job['source']) {
  const map: Record<Job['source'], { bg: string; color: string; label: string }> = {
    Naukri:   { bg: '#fff7ed', color: '#c2410c', label: '🔶 Naukri' },
    LinkedIn: { bg: '#eff6ff', color: '#1d4ed8', label: '🔷 LinkedIn' },
    Both:     { bg: '#faf5ff', color: '#7e22ce', label: '✦ Naukri + LinkedIn' },
  };
  const s = map[source];
  return `<span style="background:${s.bg};color:${s.color};padding:2px 10px;border-radius:12px;font-size:12px;font-weight:600;">${s.label}</span>`;
}

function jobCard(job: Job): string {
  const matched = job.skills_matched.join(', ') || '—';
  const missing = job.skills_missing.length ? job.skills_missing.join(', ') : 'None';
  const color = scoreColor(job.score);

  const portalBtn =
    job.source === 'LinkedIn'
      ? `<a href="${job.apply_url}" style="display:inline-block;background:#2563eb;color:#fff;padding:8px 16px;border-radius:6px;text-decoration:none;font-size:13px;font-weight:600;margin-right:8px;">🔷 Apply on LinkedIn</a>`
      : `<a href="${job.apply_url}" style="display:inline-block;background:#ea580c;color:#fff;padding:8px 16px;border-radius:6px;text-decoration:none;font-size:13px;font-weight:600;margin-right:8px;">🔶 Apply on Naukri</a>`;

  const careerBtn =
    job.career_portal_url && job.career_portal_url !== 'Not available' && job.career_portal_url !== 'Not found' && job.career_portal_url.startsWith('http')
      ? `<a href="${job.career_portal_url}" style="display:inline-block;background:#1e293b;color:#fff;padding:8px 16px;border-radius:6px;text-decoration:none;font-size:13px;font-weight:600;">🏢 Company Career Site</a>`
      : `<span style="display:inline-block;background:#f1f5f9;color:#94a3b8;padding:8px 16px;border-radius:6px;font-size:13px;">🏢 Career Site N/A</span>`;

  const description = job.description
    ? `<p style="font-size:13px;color:#475569;margin:10px 0;line-height:1.6;background:#f8fafc;padding:10px 12px;border-left:3px solid #e2e8f0;border-radius:0 6px 6px 0;">${job.description.slice(0, 500)}${job.description.length > 500 ? '…' : ''}</p>`
    : '';

  return `
<div style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;margin:16px 0;">
  <div style="height:4px;background:${job.source === 'LinkedIn' ? '#3b82f6' : job.source === 'Both' ? 'linear-gradient(to right,#f97316,#3b82f6)' : '#f97316'};"></div>
  <div style="padding:18px 20px;">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:6px;">
      <div>
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
          <span style="font-size:12px;color:#94a3b8;font-weight:600;">RANK #${job.rank}</span>
          ${sourceBadge(job.source)}
        </div>
        <h3 style="margin:0 0 2px;font-size:17px;color:#0f172a;">${job.job_title}</h3>
        <p style="margin:0;font-size:14px;color:#3b82f6;font-weight:500;">${job.company}</p>
      </div>
      <span style="background:${color};color:#fff;padding:5px 12px;border-radius:20px;font-size:13px;font-weight:700;white-space:nowrap;">${job.score}/100</span>
    </div>

    <p style="font-size:12px;color:#64748b;margin:8px 0;">
      📍 ${job.location} &nbsp;|&nbsp; 💼 ${job.experience_required} &nbsp;|&nbsp; 📅 ${job.posted_date}
    </p>

    ${description}

    <p style="font-size:13px;margin:8px 0;">✅ <strong>Matched:</strong> ${matched}</p>
    <p style="font-size:13px;margin:4px 0;">❌ <strong>Missing:</strong> ${missing}</p>

    <div style="margin-top:14px;">
      ${portalBtn}
      ${careerBtn}
    </div>

    <details style="margin-top:14px;">
      <summary style="cursor:pointer;color:#2563eb;font-size:13px;font-weight:500;">📝 LinkedIn Post Draft ▾</summary>
      <pre style="margin-top:8px;background:#f8fafc;border:1px solid #e2e8f0;padding:12px;border-radius:6px;font-size:12px;white-space:pre-wrap;font-family:inherit;line-height:1.6;">${job.linkedin_post}</pre>
    </details>
  </div>
</div>`;
}

function buildHTML(jobs: Job[], profile: CandidateProfile, date: string): string {
  const naukriCount = jobs.filter((j) => j.source === 'Naukri' || j.source === 'Both').length;
  const linkedinCount = jobs.filter((j) => j.source === 'LinkedIn' || j.source === 'Both').length;

  const cards = jobs.length
    ? jobs.map(jobCard).join('')
    : `<div style="background:#fef9c3;border:1px solid #fde047;border-radius:8px;padding:20px;color:#713f12;">
        <strong>No matching jobs found today.</strong>
        <p style="margin:8px 0 0;">The agent searched Naukri &amp; LinkedIn but no listings matched your profile. Check back tomorrow!</p>
       </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 0;">
  <tr><td align="center">
  <table width="700" cellpadding="0" cellspacing="0" style="max-width:700px;width:100%;">

    <tr><td style="background:linear-gradient(135deg,#ea580c,#1d4ed8);border-radius:12px 12px 0 0;padding:28px 32px;">
      <h1 style="margin:0;color:#fff;font-size:24px;font-weight:700;">🚀 Job Digest — ${date}</h1>
      <p style="margin:6px 0 0;color:rgba(255,255,255,0.8);font-size:13px;">
        ${jobs.length} matched job${jobs.length !== 1 ? 's' : ''} for <strong>${profile.name}</strong>
        &nbsp;·&nbsp; 🔶 Naukri: ${naukriCount} &nbsp;·&nbsp; 🔷 LinkedIn: ${linkedinCount}
      </p>
    </td></tr>

    <tr><td style="background:#ffffff;padding:24px 32px;">
      ${cards}
    </td></tr>

    <tr><td style="background:#f8fafc;border-radius:0 0 12px 12px;border-top:1px solid #e2e8f0;padding:16px 32px;">
      <p style="margin:0;font-size:12px;color:#94a3b8;line-height:1.6;">
        Primary source: Naukri.com &nbsp;·&nbsp; Supplementary: LinkedIn Jobs<br>
        Filter: ${profile.location} + Remote &nbsp;·&nbsp; Experience: ${Math.max(0, profile.experience - 2)}–${profile.experience + 3} yrs<br>
        Generated by <strong>Job Finder Agent</strong> — powered by AI
      </p>
    </td></tr>

  </table>
  </td></tr>
</table>
</body>
</html>`;
}

const stripBOM = (s: string) => (s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s);

export async function sendJobEmail(jobs: Job[], profile: CandidateProfile): Promise<void> {
  const gmailUser = stripBOM(process.env.GMAIL_USER ?? '');
  const gmailPass = stripBOM(process.env.GMAIL_APP_PASSWORD ?? '');

  if (!gmailUser || !gmailPass) {
    throw new Error('GMAIL_USER and GMAIL_APP_PASSWORD must be set in environment variables');
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: gmailUser, pass: gmailPass },
  });

  const date = new Date().toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
  });

  const naukriCount = jobs.filter((j) => j.source === 'Naukri' || j.source === 'Both').length;
  const linkedinCount = jobs.filter((j) => j.source === 'LinkedIn' || j.source === 'Both').length;

  const subject = jobs.length > 0
    ? `🚀 ${jobs.length} Jobs Found | 🔶 Naukri:${naukriCount} 🔷 LinkedIn:${linkedinCount} | ${date}`
    : `🔍 No Job Matches Today | ${date}`;

  await transporter.sendMail({
    from: `"Job Finder Agent" <${gmailUser}>`,
    to: profile.email,
    subject,
    html: buildHTML(jobs, profile, date),
  });
}
