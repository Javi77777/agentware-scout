/** Plain HTTP fetch with a hard timeout. Read-only; never sends data. */

export interface FetchResult {
  url: string;
  status: number | 'error';
  text: string;
  error?: string;
}

export async function fetchText(url: string, timeoutMs = 8000): Promise<FetchResult> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'User-Agent': 'agentware-scout/1.0 (read-only research agent)' },
    });
    const text = await res.text();
    return { url, status: res.status, text: text.slice(0, 20000) };
  } catch (e) {
    return { url, status: 'error', text: '', error: String(e).slice(0, 200) };
  }
}
