/** Shared types for the Scout agent. */

export interface Lead {
  id: string;
  name: string;
  chain: 'bsc';
  /** Contract address to verify on-chain. */
  contract: `0x${string}`;
  kind: 'nft' | 'token';
  /** Declared mint price in BNB. 0 = free. Declared, NOT verified on-chain. */
  mintPriceBnb: number;
  /** Declared max supply, raw units (before decimals). */
  declaredMaxSupplyRaw: string;
  /** Decimals of the supply figure (0 for NFTs, 18 for DGTG). */
  decimals: number;
  /** Declared: mint gated by Binance Agent ID. */
  agenticGate: boolean;
  /** Market / project URL. Empty string = no market known (scored 0, noted). */
  marketUrl: string;
  /** id of the source in data/sources.json, or null. */
  sourceId: string | null;
  /** Announcement text as the project published it — scanned for injection. */
  announcement: string;
  note?: string;
}

export interface SourceDef {
  id: string;
  name: string;
  url: string;
}

export type Verdict = 'PASS' | 'QUARANTINE';

export interface CheckResult {
  check: string;
  points: number;
  evidence: string;
  verified: 'on-chain' | 'declared' | 'web';
}

export interface CandidateResult {
  lead: Lead;
  verdict: Verdict;
  score: number;
  checks: CheckResult[];
  quarantineReasons: string[];
  rpcUsed: string | null;
  marketStatus: number | string;
  sourceStatus: number | string;
  onChainName: string;
  onChainSymbol: string;
  mintedRaw: string | null;
  capRaw: string | null;
}

export interface TraceEvent {
  ts: string;
  runId: string;
  step: string;
  candidate?: string;
  decision?: string;
  reason?: string;
  details?: Record<string, unknown>;
}
