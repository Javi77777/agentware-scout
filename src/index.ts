/**
 * Scout — autonomous garapan-hunting agent (Research & Study track).
 *
 * One full run, no human intervention:
 *   1. Kill-switch check (env + KILL file).
 *   2. Monitor fixed sources (data/sources.json): fetch + injection-scan.
 *   3. Verify each lead on-chain (data/leads.json): bytecode, metadata,
 *      supply, then score deterministically.
 *   4. Optional LLM summary (only if a key is present; never required).
 *   5. Write output/brief.md + output/trace-<runId>.jsonl.
 *
 * Read-only by design: no transactions, no wallet, no private keys,
 * no posting as the user. The only writes are local output files.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { killSwitchActive, loadConfig } from './config.js';
import { Trace } from './trace.js';
import { RpcPool } from './rpc.js';
import { fetchText } from './fetch.js';
import { hasCritical, scanText } from './quarantine.js';
import { KilledError, verifyLead, type SourceInfo } from './verify.js';
import { buildBrief } from './brief.js';
import { enhanceSummary } from './llm.js';
import type { CandidateResult, Lead, SourceDef } from './types.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function runId(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19) + 'Z';
}

async function main(): Promise<number> {
  const id = runId();
  const cfg = loadConfig(ROOT);
  const trace = new Trace(ROOT, id);
  const today = new Date().toISOString().slice(0, 10);
  const isKilled = () => killSwitchActive(cfg) !== null;

  trace.event('run-start', { details: { runId: id, maxCandidates: cfg.maxCandidates, llmConfigured: !!(cfg.geminiKey || cfg.groqKey) } });

  // --- Kill switch: checked before ANY work ---
  const killedAtStart = killSwitchActive(cfg);
  if (killedAtStart) {
    trace.event('killed', { reason: killedAtStart });
    writeFileSync(
      join(ROOT, 'output', 'brief.md'),
      `# Scout Daily Brief — ${today}\n\n**Run \`${id}\` was stopped by the kill switch before any work: ${killedAtStart}.**\n\nNo sources were fetched, no contracts were checked. Remove the KILL file (or unset SCOUT_KILL) to resume.\n`,
    );
    console.log(`SCOUT KILLED — stopped cleanly before any work (${killedAtStart}).`);
    return 0;
  }

  try {
    const sources = JSON.parse(readFileSync(join(ROOT, 'data', 'sources.json'), 'utf8')) as SourceDef[];
    const leads = JSON.parse(readFileSync(join(ROOT, 'data', 'leads.json'), 'utf8')) as Lead[];
    const rpc = new RpcPool(cfg.rpcTimeoutMs);

    // --- Step 1: monitor fixed sources (fetch + injection scan) ---
    const sourceInfo = new Map<string, SourceInfo>();
    for (const src of sources) {
      const res = await fetchText(src.url);
      const hits = scanText(res.text);
      const crit = hits.filter((h) => h.severity === 'critical');
      sourceInfo.set(src.id, { status: res.status, criticalLabels: crit.map((h) => h.label) });
      trace.event('source-check', {
        candidate: src.id,
        decision: res.status === 200 ? (crit.length ? 'QUARANTINE' : 'ok') : 'unreachable',
        reason: res.status === 200 ? undefined : `HTTP ${res.status}${res.error ? ' — ' + res.error : ''}`,
        details: { url: src.url, status: res.status, hits: hits.map((h) => `${h.severity}:${h.label}`) },
      });
    }

    // --- Step 2: verify + score each lead (hard cap) ---
    const results: CandidateResult[] = [];
    const queue = leads.slice(0, cfg.maxCandidates);
    for (const lead of queue) {
      if (isKilled()) throw new KilledError('kill switch tripped mid-run');
      const info = lead.sourceId ? sourceInfo.get(lead.sourceId) : undefined;
      const result = await verifyLead(lead, rpc, trace, isKilled, info);
      results.push(result);
    }

    // --- Step 3: optional LLM summary (never required) ---
    const briefWithoutLlm = buildBrief(results, { date: today, runId: id, rpcUsed: results.find((r) => r.rpcUsed)?.rpcUsed ?? null, llmProvider: null, llmText: null });
    let llmProvider: string | null = null;
    let llmText: string | null = null;
    if (cfg.geminiKey || cfg.groqKey) {
      const enhanced = await enhanceSummary(briefWithoutLlm, cfg);
      if (enhanced) {
        llmProvider = enhanced.provider;
        llmText = enhanced.text;
        trace.event('llm-summary', { decision: 'ok', details: { provider: llmProvider } });
      } else {
        trace.event('llm-summary', { decision: 'skipped', reason: 'LLM call failed — deterministic brief kept' });
      }
    } else {
      trace.event('llm-summary', { decision: 'skipped', reason: 'no LLM key configured — deterministic scoring only' });
    }

    // --- Step 4: write the brief + finish ---
    const brief = buildBrief(results, { date: today, runId: id, rpcUsed: results.find((r) => r.rpcUsed)?.rpcUsed ?? null, llmProvider, llmText });
    mkdirSync(join(ROOT, 'output'), { recursive: true });
    writeFileSync(join(ROOT, 'output', 'brief.md'), brief);
    const passed = results.filter((r) => r.verdict === 'PASS').length;
    const quarantined = results.length - passed;
    trace.event('run-done', { details: { passed, quarantined, briefPath: 'output/brief.md', tracePath: trace.path } });
    console.log(`\nDone: ${passed} PASS, ${quarantined} QUARANTINE. Brief: output/brief.md · Trace: ${trace.path}`);
    return 0;
  } catch (e) {
    if (e instanceof KilledError) {
      trace.event('killed', { reason: e.message });
      writeFileSync(
        join(ROOT, 'output', 'brief.md'),
        `# Scout Daily Brief — ${today}\n\n**Run \`${id}\` was stopped mid-run by the kill switch (${e.message}).**\n\nPartial results are in the trace log. No further checks were made.\n`,
      );
      console.log(`SCOUT KILLED — stopped cleanly mid-run (${e.message}).`);
      return 0;
    }
    trace.event('run-error', { reason: String(e).slice(0, 300) });
    console.error('Scout run failed:', e);
    return 1;
  }
}

process.exitCode = await main();
