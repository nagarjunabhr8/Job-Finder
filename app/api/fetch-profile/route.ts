import { NextRequest, NextResponse } from 'next/server';
import { fetchLinkedInProfile } from '../../../lib/profile-parser';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const { url } = (await req.json()) as { url: string };

    if (!url || !url.includes('linkedin.com/in/')) {
      return NextResponse.json(
        { error: 'Please provide a valid LinkedIn profile URL (linkedin.com/in/…)' },
        { status: 400 },
      );
    }

    const profile = await fetchLinkedInProfile(url.trim());
    return NextResponse.json({ profile });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch LinkedIn profile';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
