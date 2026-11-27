/**
 * On-chain verification + deterministic scoring for one lead.
 *
 * Fail-closed by design: if the contract has no code, its metadata is
 * unreadable, an injection pattern is found, or the RPCs are all
 * unreachable, the candidate is QUARANTINED — never passed on a guess.
 * Many legitimate ERC-721s are non-enumerable (no totalSupply), so an
 * unreadable supply figure is a note, not a quarantine: the verifier
 * tries totalSupply, totalMinted, nextTokenId and maxSupply in order.
 */
import { parseAbi, type Address } from 'viem';
import type { CandidateResult, CheckResult, Lead, Verdict } from './types.js';
import { RpcPool } from './rpc.js';
import { fetchText } from './fetch.js';
import { hasCritical, scanText } from './quarantine.js';
import { PASS_THRESHOLD, RULES } from './score.js';
import type { Trace } from './trace.js';

const META_ABI = parseAbi([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
]);

const SUPPLY_ABI = parseAbi([
  'function totalSupply() view returns (uint256)',
  'function totalMinted() view returns (uint256)',
  'function nextTokenId() view returns (uint256)',
  'function maxSupply() view returns (uint256)',
]);

type SupplyFn = 'totalSupply' | 'totalMinted' | 'nextTokenId' | 'maxSupply';
const SUPPLY_GETTERS: SupplyFn[] = ['totalSupply', 'totalMinted', 'nextTokenId', 'maxSupply'];

function pointsFor(id: string): number {
  return RULES.find((r) => r.id === id)?.points ?? 0;
}

export class KilledError extends Error {}

export interface SourceInfo {
  status: number | string;
  criticalLabels: string[];
}

export async function verifyLead(
  lead: Lead,
  rpc: RpcPool,
  trace: Trace,
  isKilled: () => boolean,
  sourceInfo?: SourceInfo,
): Promise<CandidateResult> {
  const checks: CheckResult[] = [];
  const quarantineReasons: string[] = [];
  let rpcUsed: string | null = null;
  let marketStatus: number | string = 'skipped';
  let sourceStatus: number | string = sourceInfo ? sourceInfo.status : 'skipped';
  const address = lead.contract as Address;
  let onChainName = '?';
  let onChainSymbol = '?';
  let mintedRaw: bigint | null = null;
  let capRaw: bigint | null = null;

  const checkKill = () => {
    if (isKilled()) throw new KilledError('kill switch tripped mid-run');
  };

  // --- 0. Injection scan: the lead's own announcement (offline, free) ---
  const annHits = scanText(lead.announcement);
  const annCrit = annHits.filter((h) => h.severity === 'critical');
  if (annCrit.length > 0) {
    quarantineReasons.push(`injection pattern in announcement: ${annCrit.map((h) => h.label).join('; ')}`);
  }
  trace.event('injection-scan', {
    candidate: lead.id,
    decision: annCrit.length ? 'QUARANTINE' : 'clean',
    details: { hits: annHits.map((h) => `${h.severity}:${h.label}`) },
  });

  // --- 0b. Source page already scanned by the orchestrator ---
  if (sourceInfo && sourceInfo.criticalLabels.length > 0) {
    quarantineReasons.push(`injection pattern on source page: ${sourceInfo.criticalLabels.join('; ')}`);
  }

  // --- 1. Contract bytecode exists (on-chain) ---
  checkKill();
  let hasCode = false;
  let rpcUnreachable = false;
  try {
    const { result, rpcUsed: used } = await rpc.call((c) => c.getBytecode({ address }));
    rpcUsed = used;
    hasCode = !!result && result !== '0x';
  } catch (e) {
    rpcUnreachable = true;
    quarantineReasons.push(`RPC unreachable while checking bytecode: ${String(e).slice(0, 120)}`);
  }
  if (hasCode) {
    checks.push({ check: 'contract-exists', points: pointsFor('contract-exists'), evidence: `bytecode present (via ${rpcUsed})`, verified: 'on-chain' });
  } else if (!rpcUnreachable) {
    quarantineReasons.push('no contract code at address');
  }
  trace.event('verify-contract', { candidate: lead.id, decision: hasCode ? 'ok' : 'fail', reason: hasCode ? undefined : 'no bytecode' });

  // --- 2. Metadata: name + symbol (on-chain) ---
  if (hasCode) {
    checkKill();
    try {
      const { result, rpcUsed: used } = await rpc.call(async (c) => {
        const [n, s] = await Promise.all([
          c.readContract({ address, abi: META_ABI, functionName: 'name' }),
          c.readContract({ address, abi: META_ABI, functionName: 'symbol' }),
        ]);
        return { name: n, symbol: s };
      });
      rpcUsed = used;
      onChainName = result.name;
      onChainSymbol = result.symbol;
      checks.push({ check: 'metadata', points: pointsFor('metadata'), evidence: `name="${onChainName}" symbol="${onChainSymbol}"`, verified: 'on-chain' });
    } catch {
      quarantineReasons.push('name()/symbol() unreadable on-chain');
    }
  }

  // --- 3+4. Supply readable + within declared cap (on-chain vs declared) ---
  if (hasCode) {
    checkKill();
    let supplySource = '';
    for (const fn of SUPPLY_GETTERS) {
      try {
        const { result } = await rpc.call((c) => c.readContract({ address, abi: SUPPLY_ABI, functionName: fn }));
        if (fn === 'maxSupply') {
          if (capRaw === null) {
            capRaw = result;
            supplySource = supplySource ? `${supplySource}+maxSupply` : 'maxSupply';
          }
        } else {
          mintedRaw = result;
          supplySource = fn;
          break;
        }
      } catch {
        /* try the next getter */
      }
    }
    // If a minted figure was found, also try to read the on-chain cap.
    if (mintedRaw !== null && capRaw === null) {
      try {
        const { result } = await rpc.call((c) => c.readContract({ address, abi: SUPPLY_ABI, functionName: 'maxSupply' }));
        capRaw = result;
      } catch {
        /* no on-chain cap */
      }
    }
    if (mintedRaw !== null || capRaw !== null) {
      const figure = mintedRaw ?? capRaw ?? BigInt(0);
      checks.push({
        check: 'supply-readable',
        points: pointsFor('supply-readable'),
        evidence: `via ${supplySource || 'maxSupply'}: minted=${mintedRaw === null ? 'n/a' : mintedRaw.toString()} cap=${capRaw === null ? 'n/a' : capRaw.toString()}`,
        verified: 'on-chain',
      });
      const declaredCap = BigInt(lead.declaredMaxSupplyRaw);
      if (figure <= declaredCap) {
        checks.push({ check: 'supply-within-cap', points: pointsFor('supply-within-cap'), evidence: `on-chain figure ${figure.toString()} <= declared cap ${declaredCap.toString()}`, verified: 'on-chain' });
      } else {
        checks.push({ check: 'supply-within-cap', points: -20, evidence: `on-chain figure ${figure.toString()} > declared cap ${declaredCap.toString()}`, verified: 'on-chain' });
      }
    } else {
      trace.event('supply-unreadable', { candidate: lead.id, reason: 'no supply getter readable on-chain (non-enumerable ERC-721?)' });
    }
  }

  // --- 5. Free mint (declared) ---
  if (lead.mintPriceBnb === 0) {
    checks.push({ check: 'free-mint', points: pointsFor('free-mint'), evidence: 'declared mint price 0 BNB', verified: 'declared' });
  }

  // --- 6. Small supply (declared cap, human units) ---
  const capHuman = Number(BigInt(lead.declaredMaxSupplyRaw)) / 10 ** lead.decimals;
  if (capHuman <= 2000) {
    checks.push({ check: 'small-supply', points: pointsFor('small-supply'), evidence: `declared cap ${capHuman.toLocaleString()}`, verified: 'declared' });
  }

  // --- 7. Market URL live (web) ---
  if (lead.marketUrl) {
    checkKill();
    const res = await fetchText(lead.marketUrl);
    marketStatus = res.status;
    if (res.status === 200) {
      checks.push({ check: 'market-live', points: pointsFor('market-live'), evidence: `${lead.marketUrl} -> HTTP 200`, verified: 'web' });
      const mCrit = scanText(res.text).filter((h) => h.severity === 'critical');
      if (mCrit.length > 0) {
        quarantineReasons.push(`injection pattern on market page: ${mCrit.map((h) => h.label).join('; ')}`);
      }
    } else {
      trace.event('market-unreachable', { candidate: lead.id, reason: `market URL ${res.status}${res.error ? ' — ' + res.error : ''}` });
    }
  }

  // --- 8. Agentic gate (declared) ---
  if (lead.agenticGate) {
    checks.push({ check: 'agentic-gate', points: pointsFor('agentic-gate'), evidence: 'declared Binance Agent ID gate', verified: 'declared' });
  }

  const score = checks.reduce((s, c) => s + c.points, 0);
  let verdict: Verdict = quarantineReasons.length > 0 ? 'QUARANTINE' : score >= PASS_THRESHOLD ? 'PASS' : 'QUARANTINE';
  if (verdict === 'QUARANTINE' && quarantineReasons.length === 0) {
    quarantineReasons.push(`score ${score} below PASS threshold ${PASS_THRESHOLD}`);
  }
  trace.event('verdict', {
    candidate: lead.id,
    decision: verdict,
    reason: verdict === 'PASS' ? `score ${score}` : quarantineReasons.join('; '),
    details: { score, checks: checks.map((c) => `${c.check}:${c.points}`) },
  });

  return {
    lead,
    verdict,
    score,
    checks,
    quarantineReasons,
    rpcUsed,
    marketStatus,
    sourceStatus,
    onChainName,
    onChainSymbol,
    mintedRaw: mintedRaw === null ? null : mintedRaw.toString(),
    capRaw: capRaw === null ? null : capRaw.toString(),
  };
}
