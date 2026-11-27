/**
 * Optional LLM enhancement.
 *
 * The core pipeline NEVER needs an LLM: scoring is deterministic and
 * every check works with empty keys. If GEMINI_API_KEY (or GROQ_API_KEY)
 * is present in .env, the brief gets a one-paragraph plain-language
 * summary appended. Any failure here is silent and non-fatal — the
 * deterministic brief is the deliverable; the LLM text is a bonus.
 * Keys are read from the environment only, never logged.
 */
import type { ScoutConfig } from './config.js';

export async function enhanceSummary(briefText: string, cfg: ScoutConfig): Promise<{ provider: string; text: string } | null> {
  const prompt =
    'Summarize this crypto-opportunity research brief in 2 plain sentences for a non-technical reader. ' +
    'Do not add facts that are not in the brief.\n\n' +
    briefText.slice(0, 4000);

  if (cfg.geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(cfg.geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
          signal: AbortSignal.timeout(15000),
        },
      );
      if (!res.ok) return null;
      const j = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
      const text = j?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim();
      return text ? { provider: 'gemini', text } : null;
    } catch {
      return null;
    }
  }

  if (cfg.groqKey) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.groqKey}` },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [{ role: 'user', content: prompt }],
          max_tokens: 200,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) return null;
      const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const text = j?.choices?.[0]?.message?.content?.trim();
      return text ? { provider: 'groq', text } : null;
    } catch {
      return null;
    }
  }

  return null;
}
