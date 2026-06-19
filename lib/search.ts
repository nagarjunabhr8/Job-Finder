export interface SearchResult {
  title: string;
  link: string;
  snippet: string;
}

// Strip UTF-16 BOM (0xFEFF) that PowerShell pipe encoding can embed in env var values
const stripBOM = (s: string) => (s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s);

export async function webSearch(query: string): Promise<SearchResult[]> {
  const apiKey = stripBOM(process.env.SERPER_API_KEY ?? '');
  if (!apiKey) throw new Error('SERPER_API_KEY is not configured in .env.local');

  const res = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: {
      'X-API-KEY': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ q: query, num: 10, gl: 'in', hl: 'en' }),
  });

  if (!res.ok) throw new Error(`Serper API error: ${res.status} ${res.statusText}`);

  const data = await res.json();
  return (data.organic ?? []) as SearchResult[];
}

export async function fetchPage(url: string, compact = false): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(12000),
    });

    const html = await res.text();

    return html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .slice(0, compact ? 3000 : 8000);
  } catch {
    return 'Could not fetch page content.';
  }
}
