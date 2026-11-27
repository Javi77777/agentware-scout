/** Daily brief writer: human-readable markdown from one run's results. */
import type { CandidateResult } from './types.js';

export interface BriefMeta {
  date: string;
  runId: string;
  rpcUsed: string | null;
  llmProvider: string | null;
  llmText: string | null;
}

export function buildBrief(results: CandidateResult[], meta: BriefMeta): string {
  const pass = results.filter((r) => r.verdict === 'PASS');
  const quar = results.filter((r) => r.verdict === 'QUARANTINE');
  const L: string[] = [];

  L.push(`# Scout Daily Brief — ${meta.date}`);
  L.push('');
  L.push(`Run: \`${meta.runId}\` · Mode: ${meta.llmProvider ? `deterministic + LLM (${meta.llmProvider})` : 'deterministic (no LLM key — core scoring needs none)'}`);
  L.push(`Candidates checked: ${results.length} · **PASS: ${pass.length}** · **QUARANTINE: ${quar.length}**`);
  L.push('');

  if (meta.llmText) {
    L.push(`> **LLM summary:** ${meta.llmText}`);
    L.push('');
  }

  L.push('## ✅ Passed — worth a look');
  L.push('');
  if (pass.length === 0) {
    L.push('_Nothing passed today. No alert sent._');
  } else {
    for (const r of pass) {
      L.push(`### ${r.lead.name} — score ${r.score}`);
      L.push('');
      L.push(`- Contract: \`${r.lead.contract}\` (${r.onChainName} / ${r.onChainSymbol})`);
      const human = (raw: string | null): string =>
        raw === null ? 'n/a' : (Number(BigInt(raw)) / 10 ** r.lead.decimals).toLocaleString();
      L.push(`- Mint: ${r.lead.mintPriceBnb === 0 ? 'FREE' : `${r.lead.mintPriceBnb} BNB`} · Declared cap: ${(Number(BigInt(r.lead.declaredMaxSupplyRaw)) / 10 ** r.lead.decimals).toLocaleString()} · On-chain minted: ${human(r.mintedRaw)} · cap: ${human(r.capRaw)}`);
      L.push(`- Market: ${r.lead.marketUrl || 'none known'} (HTTP ${r.marketStatus})`);
      L.push(`- Evidence: ${r.checks.map((c) => `${c.check} +${c.points} [${c.verified}]`).join('; ')}`);
      if (r.lead.note) L.push(`- Note: ${r.lead.note}`);
      L.push('');
    }
  }

  L.push('## 🚫 Quarantined — do not touch');
  L.push('');
  if (quar.length === 0) {
    L.push('_Nothing quarantined._');
  } else {
    for (const r of quar) {
      L.push(`### ${r.lead.name} — score ${r.score} (verdict overrides score)`);
      L.push('');
      L.push(`- Contract: \`${r.lead.contract}\``);
      for (const reason of r.quarantineReasons) L.push(`- Reason: ${reason}`);
      L.push('');
    }
  }

  L.push('## Notes');
  L.push('');
  L.push('- Every "declared" fact comes from `data/leads.json` and is labelled as such — only "on-chain" facts were verified against BSC.');
  L.push('- Quarantine is fail-closed: no code, unreadable metadata, an injection pattern, or unreachable RPCs all mean QUARANTINE, never a guess.');
  L.push(`- RPC used: ${meta.rpcUsed ?? 'none (all RPC checks failed or were skipped)'}. Full audit trail: \`output/trace-${meta.runId}.jsonl\`.`);
  L.push('');
  return L.join('\n');
}
