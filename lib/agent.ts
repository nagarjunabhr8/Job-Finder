import Anthropic from '@anthropic-ai/sdk';
import Groq from 'groq-sdk';
import { webSearch, fetchPage } from './search';
import type { CandidateProfile, Job } from '../types';

// ── Tool definitions (Anthropic format) ──────────────────────────────────────
const ANTHROPIC_TOOLS: Anthropic.Tool[] = [
  {
    name: 'web_search',
    description: 'Search the web for job listings on Naukri.com and LinkedIn Jobs.',
    input_schema: {
      type: 'object' as const,
      properties: {
        query: { type: 'string', description: 'Search query' },
      },
      required: ['query'],
    },
  },
  {
    name: 'fetch_page',
    description: 'Fetch the full content of a URL — use for job listing pages and company career portals.',
    input_schema: {
      type: 'object' as const,
      properties: {
        url: { type: 'string', description: 'Full URL to fetch' },
      },
      required: ['url'],
    },
  },
];

// ── Tool definitions (Groq / OpenAI format) ───────────────────────────────────
const GROQ_TOOLS: Groq.Chat.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'web_search',
      description: 'Search the web for job listings on Naukri.com and LinkedIn Jobs.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'fetch_page',
      description: 'Fetch the full content of a URL — use for job listing pages and company career portals.',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'Full URL to fetch' },
        },
        required: ['url'],
      },
    },
  },
];

// Strip UTF-16 BOM (0xFEFF) that PowerShell pipe encoding can embed in env var values
const stripBOM = (s: string) => (s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s);
const groqKey = () => stripBOM(process.env.GROQ_API_KEY ?? '');
const anthropicKey = () => stripBOM(process.env.ANTHROPIC_API_KEY ?? '');

// ── Prompt ────────────────────────────────────────────────────────────────────
function buildAgentPrompt(p: CandidateProfile): string {
  const expMin = Math.max(0, p.experience - 2);
  const expMax = p.experience + 3;

  return `You are a Job Matching Agent for ${p.name}, a QA/Automation professional with ${p.experience} years of experience.

CANDIDATE PROFILE:
- Name: ${p.name}
- Experience: ${p.experience} years
- Skills: ${p.skills.join(', ')}
- Location: ${p.location} or Remote
- Target Roles: ${p.targetRoles.join(', ')}
- Match experience range: ${expMin}–${expMax} years

═══════════════════════════════════════════
STEP 1 — SEARCH NAUKRI (PRIMARY SOURCE)
═══════════════════════════════════════════
Run ALL 5 of these Naukri searches using web_search:
1. site:naukri.com "${p.targetRoles[0]}" OR "SDET" OR "automation engineer" ${p.location}
2. site:naukri.com "${p.skills[0]}" "${p.skills[1]}" ${p.location} automation
3. site:naukri.com "lead QA" OR "senior automation" OR "principal SDET" ${p.location}
4. site:naukri.com "test automation" ${p.location} ${p.skills[2] ?? 'Playwright'} ${p.skills[3] ?? 'Java'}
5. naukri ${p.skills[0]} ${p.location} ${p.experience} years ${p.targetRoles[2] ?? 'senior QA'}

═══════════════════════════════════════════
STEP 2 — SUPPLEMENT WITH LINKEDIN
═══════════════════════════════════════════
Run these 2 LinkedIn searches using web_search:
6. site:linkedin.com/jobs "automation engineer" OR "SDET" ${p.location} ${p.skills[0]}
7. site:linkedin.com/jobs "${p.targetRoles[1] ?? 'Lead QA'}" OR "${p.targetRoles[3] ?? 'senior SDET'}" India remote

═══════════════════════════════════════════
STEP 3 — FETCH EVERY PROMISING JOB PAGE
═══════════════════════════════════════════
For EACH job URL found in search results, call fetch_page to extract:
- Exact job title
- Company name
- Location
- Experience required (years)
- Job description (first 600 characters of the description section)
- Required skills
- Direct apply URL (the exact URL of the listing)
- Source: "Naukri" if from naukri.com, "LinkedIn" if from linkedin.com

⚠ If fetch_page returns "Could not fetch page content" → skip that job entirely.

═══════════════════════════════════════════
STEP 4 — FIND COMPANY CAREER PORTALS
═══════════════════════════════════════════
For each verified job, use web_search to find the company's own careers page:
- Query: "{exact company name} official careers page jobs"
- career_portal_url = the company's own site (e.g. careers.infosys.com, not naukri/linkedin)
- If not found, set career_portal_url to "Not available"

═══════════════════════════════════════════
STEP 5 — FILTER JOBS
═══════════════════════════════════════════
Keep only jobs where ALL of these are true:
- Experience required is ${expMin}–${expMax} years
- At least 3 of these skills appear: ${p.skills.join(', ')}
- Location is ${p.location}, Remote, Work From Home, or WFH
- apply_url is a real URL you found and fetched (no guessed or constructed URLs)

═══════════════════════════════════════════
STEP 6 — SCORE EACH JOB (0–100)
═══════════════════════════════════════════
- Skill match: up to 40 pts (4 pts per matched skill)
- Experience fit: 25 pts if ${expMin}–${p.experience + 2} yrs; 15 pts if close; 5 pts if far
- Location match: 20 pts for ${p.location}; 15 pts for Remote/WFH; 0 otherwise
- Company reputation: 15 pts top product co.; 10 good service co.; 7 startup; 5 unknown

═══════════════════════════════════════════
STEP 7 — SELECT UP TO 10 BEST MATCHES
═══════════════════════════════════════════
Rank by score. Return however many verified jobs you found — up to 10 maximum.
If you verified fewer than 10, return only those. Never pad with unverified jobs.

═══════════════════════════════════════════
STEP 8 — RETURN JSON
═══════════════════════════════════════════
Return ONLY a valid JSON array — no markdown, no backticks, nothing after the array:

[
  {
    "rank": 1,
    "score": 87,
    "source": "Naukri",
    "job_title": "Lead SDET",
    "company": "Actual Company Name",
    "location": "Hyderabad",
    "experience_required": "8–12 years",
    "description": "First 500 chars of the actual job description you fetched from the page...",
    "skills_matched": ["Selenium", "Playwright", "Java", "TestNG"],
    "skills_missing": ["Cypress"],
    "apply_url": "https://www.naukri.com/actual-job-url-from-search",
    "career_portal_url": "https://careers.company.com",
    "posted_date": "2 days ago / Today / Not specified",
    "linkedin_post": "🚀 Lead SDET Opportunity @ Actual Company\n\n📍 Hyderabad | 🏢 Hybrid | 💼 8–12 yrs\n\n✅ Key Skills: Selenium, Playwright, Java, TestNG\n\nWhy this role stands out:\n[2–3 lines based on the real job description you fetched]\n\n🔗 Apply: https://www.naukri.com/actual-url\n\n#Hiring #SDET #QAAutomation #Selenium #JobAlert #Hyderabad"
  }
]

ABSOLUTE RULES — NEVER BREAK:
- NEVER invent job listings, company names, URLs, or descriptions.
- Every job MUST have been verified with fetch_page before inclusion.
- apply_url MUST be a real URL from search results — never construct or guess URLs.
- description MUST come from the actual fetched page text — never write it yourself.
- source MUST be "Naukri", "LinkedIn", or "Both" — based on where you actually found the job.
- Return [] if no jobs passed verification. Never return fake jobs.
- Return the JSON array as the very last thing you output.`;
}

// ── JSON extractor ────────────────────────────────────────────────────────────
function extractJobs(text: string): Job[] {
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) return [];
  try {
    return JSON.parse(match[0]) as Job[];
  } catch {
    return [];
  }
}

// ── Tool executor (shared) ────────────────────────────────────────────────────
async function executeTool(
  name: string,
  args: Record<string, string>,
  onStatus: (msg: string) => void,
  compact = false,
): Promise<string> {
  if (name === 'web_search') {
    onStatus(`Searching: "${args.query}"`);
    const results = await webSearch(args.query);
    const limit = compact ? 4 : 6;
    const trimmed = results.slice(0, limit).map((r) => ({
      title: r.title,
      link: r.link,
      snippet: r.snippet?.slice(0, 200) ?? '',
    }));
    return JSON.stringify(trimmed);
  }
  if (name === 'fetch_page') {
    try {
      const hostname = new URL(args.url).hostname;
      onStatus(`Fetching job details from ${hostname}…`);
    } catch {
      onStatus(`Fetching page…`);
    }
    return await fetchPage(args.url, compact);
  }
  return 'Unknown tool';
}

// ── Anthropic runner ──────────────────────────────────────────────────────────
async function runWithAnthropic(
  profile: CandidateProfile,
  onStatus: (msg: string) => void,
): Promise<Job[]> {
  onStatus('Provider: Claude (Anthropic)');
  const client = new Anthropic({ apiKey: anthropicKey() });
  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: buildAgentPrompt(profile) },
  ];

  for (let i = 0; i < 25; i++) {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 8096,
      tools: ANTHROPIC_TOOLS,
      messages,
    });

    messages.push({ role: 'assistant', content: response.content });

    if (response.stop_reason === 'end_turn') {
      const text = response.content.find((b) => b.type === 'text');
      return text?.type === 'text' ? extractJobs(text.text) : [];
    }

    if (response.stop_reason === 'tool_use') {
      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type !== 'tool_use') continue;
        const result = await executeTool(block.name, block.input as Record<string, string>, onStatus);
        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: result });
      }
      messages.push({ role: 'user', content: toolResults });
    }
  }
  return [];
}

// ── Groq runner ───────────────────────────────────────────────────────────────
async function runWithGroq(
  profile: CandidateProfile,
  onStatus: (msg: string) => void,
): Promise<Job[]> {
  onStatus('Provider: Llama 3.3 70B (Groq)');
  const client = new Groq({ apiKey: groqKey() });

  const systemPrompt = buildAgentPrompt(profile);
  const messages: Groq.Chat.ChatCompletionMessageParam[] = [
    { role: 'user', content: systemPrompt },
  ];

  for (let i = 0; i < 25; i++) {
    const trimmedHistory: Groq.Chat.ChatCompletionMessageParam[] =
      messages.length > 13 ? [messages[0], ...messages.slice(-12)] : messages;

    const response = await client.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      max_tokens: 4096,
      tools: GROQ_TOOLS,
      tool_choice: 'auto',
      messages: trimmedHistory,
    });

    const choice = response.choices[0];
    const msg = choice.message;
    messages.push(msg);

    if (choice.finish_reason === 'stop') {
      return extractJobs(msg.content ?? '');
    }

    if (choice.finish_reason === 'tool_calls' && msg.tool_calls) {
      for (const call of msg.tool_calls) {
        const args = JSON.parse(call.function.arguments) as Record<string, string>;
        const result = await executeTool(call.function.name, args, onStatus, true);
        messages.push({ role: 'tool', content: result, tool_call_id: call.id });
      }
    }
  }
  return [];
}

// ── Rate-limit detector ───────────────────────────────────────────────────────
function isRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  // Groq returns 429 (TPM or TPD) and 413 (request too large)
  return (
    msg.includes('rate_limit_exceeded') ||
    msg.includes('Rate limit') ||
    msg.includes('Request too large') ||
    msg.includes('429') ||
    msg.includes('413')
  );
}

// ── Entry point ───────────────────────────────────────────────────────────────
export async function runJobFinderAgent(
  profile: CandidateProfile,
  onStatus: (msg: string) => void,
): Promise<Job[]> {
  // Try Groq first
  if (groqKey()) {
    try {
      return await runWithGroq(profile, onStatus);
    } catch (err) {
      if (isRateLimitError(err)) {
        const msg = err instanceof Error ? err.message : String(err);
        const waitMatch = msg.match(/try again in ([\d]+m[\d.]+s)/);
        const waitTime = waitMatch ? ` (resets in ${waitMatch[1]})` : '';
        onStatus(`⚠ Groq rate limit reached${waitTime} — switching to Anthropic Claude…`);

        if (anthropicKey()) {
          return await runWithAnthropic(profile, onStatus);
        }
        throw new Error(
          `Groq daily limit reached${waitTime}. Add ANTHROPIC_API_KEY to .env.local as fallback, or wait for Groq to reset.`,
        );
      }
      throw err;
    }
  }

  // Anthropic only
  if (anthropicKey()) return runWithAnthropic(profile, onStatus);

  throw new Error('No AI provider configured. Set GROQ_API_KEY or ANTHROPIC_API_KEY in .env.local');
}
