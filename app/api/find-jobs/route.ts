import { NextRequest } from 'next/server';
import { runJobFinderAgent } from '../../../lib/agent';
import { sendJobEmail } from '../../../lib/email';
import type { CandidateProfile } from '../../../types';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const profile = (await req.json()) as CandidateProfile;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ event, data })}\n\n`),
          );
        } catch {
          // Client disconnected
        }
      };

      try {
        send('status', 'Agent started — running 6 search queries…');

        const jobs = await runJobFinderAgent(profile, (msg) => send('status', msg));

        send('status', `Found ${jobs.length} matching job${jobs.length !== 1 ? 's' : ''}. Sending email digest…`);

        await sendJobEmail(jobs, profile);

        send('status', `✓ Email sent to ${profile.email}`);
        send('complete', jobs);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        send('error', msg);
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
