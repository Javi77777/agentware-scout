/**
 * Deterministic scoring rules.
 *
 * Every point is earned by a check whose evidence is written into the
 * trace log. `verified` says HOW the fact was established:
 * - on-chain: read from BSC via viem (the strongest evidence)
 * - web:      a live HTTP fetch
 * - declared: stated in data/leads.json by the operator (weakest — the
 *   brief labels it as such; the agent never presents it as verified)
 *
 * PASS threshold: 60 of max 115. Anything quarantined never passes,
 * whatever its score.
 */
export const PASS_THRESHOLD = 60;

export interface Rule {
  id: string;
  label: string;
  points: number;
  verified: 'on-chain' | 'declared' | 'web';
}

export const RULES: Rule[] = [
  { id: 'contract-exists', label: 'Contract bytecode exists at address', points: 30, verified: 'on-chain' },
  { id: 'metadata', label: 'ERC-721/20 name + symbol readable', points: 20, verified: 'on-chain' },
  { id: 'supply-readable', label: 'Minted/supply readable on-chain', points: 10, verified: 'on-chain' },
  { id: 'supply-within-cap', label: 'On-chain supply figure within declared cap', points: 10, verified: 'on-chain' },
  { id: 'free-mint', label: 'Mint is free (0 BNB)', points: 20, verified: 'declared' },
  { id: 'small-supply', label: 'Declared max supply <= 2,000', points: 10, verified: 'declared' },
  { id: 'market-live', label: 'Market/project URL answers HTTP 200', points: 10, verified: 'web' },
  { id: 'agentic-gate', label: 'Gated by Binance Agent ID', points: 5, verified: 'declared' },
];

export const MAX_SCORE = RULES.reduce((s, r) => s + r.points, 0);
