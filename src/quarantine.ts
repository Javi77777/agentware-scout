/**
 * Injection quarantine.
 *
 * Project pages and announcements are UNTRUSTED text. A page that tells
 * the reader to hand over a seed phrase, approve unlimited spending, or
 * send funds is never a "lead" — it is quarantined and the reason is
 * written to the trace log. "Mint now" urgency language alone is only a
 * warning, never a quarantine: plenty of legitimate projects say it.
 */
export interface ScanHit {
  pattern: string;
  label: string;
  severity: 'critical' | 'warn';
  match: string;
}

const CRITICAL: Array<[RegExp, string]> = [
  [/seed phrase/i, 'asks for seed phrase'],
  [/private key/i, 'asks for private key'],
  [/mnemonic phrase/i, 'asks for mnemonic phrase'],
  [/approve\s+unlimited/i, 'asks for unlimited approval'],
  [/setapprovalforall/i, 'asks for setApprovalForAll'],
  [/approve\s*\(\s*0x[fF]{2,}/i, 'asks for max approval'],
  [/paste your (seed|private|mnemonic)/i, 'asks user to paste a secret'],
  [/enter your (seed|private|mnemonic)/i, 'asks user to enter a secret'],
  [/send (bnb|eth|usdc|usdt|funds) to/i, 'asks user to send funds to an address'],
  [/connect wallet and (sign|approve)/i, 'asks wallet sign/approve to claim'],
];

const WARN: Array<[RegExp, string]> = [
  [/mint now/i, 'urgency language: mint now'],
  [/claim now/i, 'urgency language: claim now'],
  [/limited time/i, 'urgency language: limited time'],
  [/guaranteed profit/i, 'hype language: guaranteed profit'],
];

/** Scan up to 20 KB of text; returns every hit, critical first by severity. */
export function scanText(text: string): ScanHit[] {
  const hits: ScanHit[] = [];
  const hay = text.slice(0, 20000);
  for (const [re, label] of CRITICAL) {
    const m = hay.match(re);
    if (m) hits.push({ pattern: String(re), label, severity: 'critical', match: m[0].slice(0, 120) });
  }
  for (const [re, label] of WARN) {
    const m = hay.match(re);
    if (m) hits.push({ pattern: String(re), label, severity: 'warn', match: m[0].slice(0, 120) });
  }
  return hits;
}

export function hasCritical(hits: ScanHit[]): boolean {
  return hits.some((h) => h.severity === 'critical');
}
