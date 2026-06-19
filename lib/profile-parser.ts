import Groq from 'groq-sdk';
import Anthropic from '@anthropic-ai/sdk';
import { webSearch, fetchPage } from './search';
import type { CandidateProfile } from '../types';

const stripBOM = (s: string) => (s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s);
const groqKey = () => stripBOM(process.env.GROQ_API_KEY ?? '');
const anthropicKey = () => stripBOM(process.env.ANTHROPIC_API_KEY ?? '');

type PartialProfile = Omit<CandidateProfile, 'email'>;

const PARSE_PROMPT = (rawText: string) => `
You are a LinkedIn profile parser. Extract structured information from the text below.

TEXT FROM LINKEDIN PROFILE:
${rawText}

Return ONLY valid JSON — no markdown, no explanation — with this exact shape:
{
  "name": "Full Name",
  "experience": 8,
  "skills": ["Skill1", "Skill2"],
  "location": "City",
  "targetRoles": ["Role1", "Role2"]
}

Rules:
- "experience": total years, estimated from work history or profile headline. Default 0 if unknown.
- "skills": technical skills only (tools, languages, frameworks). Infer from job titles if not listed.
- "location": city or city+country only.
- "targetRoles": suggest 4–5 roles that fit the profile (e.g. SDET, Lead QA Engineer).
- If a field cannot be determined, use a sensible default (empty array for skills/roles, "" for strings).
- NEVER invent credentials or companies not in the text.
`;

async function parseWithAI(text: string): Promise<PartialProfile> {
  let raw = '';

  if (groqKey()) {
    const client = new Groq({ apiKey: groqKey() });
    const res = await client.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      max_tokens: 1024,
      messages: [{ role: 'user', content: PARSE_PROMPT(text) }],
    });
    raw = res.choices[0].message.content ?? '';
  } else if (anthropicKey()) {
    const client = new Anthropic({ apiKey: anthropicKey() });
    const res = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      messages: [{ role: 'user', content: PARSE_PROMPT(text) }],
    });
    const block = res.content.find((b) => b.type === 'text');
    raw = block?.type === 'text' ? block.text : '';
  }

  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('AI returned no parseable JSON for the LinkedIn profile.');

  return JSON.parse(match[0]) as PartialProfile;
}

export async function fetchLinkedInProfile(profileUrl: string): Promise<PartialProfile> {
  // Step 1: Try direct fetch (works on some public profiles)
  let pageText = await fetchPage(profileUrl, true);
  const isBlocked =
    pageText.includes('Join now') ||
    pageText.includes('Sign in') ||
    pageText.length < 300;

  // Step 2: If blocked, search Google for the profile via Serper
  if (isBlocked) {
    const handle = profileUrl.replace(/\/$/, '').split('/').pop() ?? '';
    const searchResults = await webSearch(`site:linkedin.com/in/${handle}`);

    if (searchResults.length === 0) {
      // Broader fallback search
      const fallback = await webSearch(`linkedin.com/in/${handle} QA automation engineer`);
      pageText = fallback
        .map((r) => `${r.title}\n${r.snippet}`)
        .join('\n\n')
        .slice(0, 3000);
    } else {
      pageText = searchResults
        .map((r) => `${r.title}\n${r.snippet}`)
        .join('\n\n')
        .slice(0, 3000);
    }
  }

  if (!pageText || pageText.length < 50) {
    throw new Error(
      'Could not retrieve LinkedIn profile data. Make sure the profile is public.',
    );
  }

  return parseWithAI(pageText);
}
