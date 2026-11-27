# AGENT.md — Scout architecture

## What Scout is

An autonomous research agent for one job: the daily hunt for free,
verifiable opportunities ("garapan"). It replaces a manual routine —
check sources, verify the contract on-chain, apply the user's filters,
write a brief — with a pipeline a judge can run end to end in one
command and audit line by line from the trace log.

Track: **Research & Study**. Stack: **Node.js 20+ · TypeScript
(strict) · viem · BSC public RPCs**. No database, no server, no
wallet. State is two JSON files (`data/sources.json`,
`data/leads.json`) plus the outputs it writes.

## Pipeline

```
data/sources.json ──fetch+scan──▶ source status (HTTP + injection hits)
                                     │
data/leads.json ──verify (viem)─────▶ checks + score + verdict
   │                                   │
   │   bytecode? name/symbol? supply?  │
   │   free? small supply? market 200? │
   │   agentic gate? injection?        │
   ▼                                   ▼
output/brief.md  ◀── buildBrief ── results (PASS / QUARANTINE)
output/trace-<runId>.jsonl ◀── every step, decision + reason
```

### Step 1 — Monitor (`src/index.ts` + `src/fetch.ts`)

Each source in `data/sources.json` is fetched (8 s timeout, read-only
`User-Agent`). The page text is scanned for injection patterns
(`src/quarantine.ts`). A source page containing a critical pattern
quarantines every lead tied to it. An unreachable source is recorded,
not fatal: the on-chain checks still run.

### Step 2 — Verify (`src/verify.ts` + `src/rpc.ts`)

For each lead (hard cap `SCOUT_MAX_CANDIDATES`, default 10), in order:

1. **Announcement scan** (offline) — critical hit → quarantine.
2. **Bytecode** — `getBytecode` via `RpcPool` (5 BSC public RPCs,
   first success wins, recorded in the trace). Empty → quarantine
   ("no contract code"). All RPCs down → quarantine ("RPC
   unreachable"). Fail-closed either way.
3. **Metadata** — `name()` + `symbol()` readable → +20; else
   quarantine.
4. **Supply** — tries `totalSupply` → `totalMinted` → `nextTokenId`
   → `maxSupply` (many legit ERC-721s are non-enumerable, so an
   unreadable supply is a *note*, not a quarantine). If a figure is
   readable: +10, and +10 more if it is within the declared cap
   (−20 if it exceeds it).
5. **Free mint** (declared) — price 0 → +20.
6. **Small supply** (declared cap ≤ 2,000, human units) → +10.
7. **Market live** — market URL answers HTTP 200 → +10; page also
   injection-scanned. No URL known → skipped, scored 0, noted.
8. **Agentic gate** (declared) → +5.

The kill switch is checked before every candidate and every network
call; tripping it throws `KilledError`, which the orchestrator turns
into a clean stop (trace event + brief note, exit 0).

### Step 3 — Score (`src/score.ts`)

Deterministic rules, max 115 points, **PASS ≥ 60**. A quarantined
candidate never passes, whatever its score. Every check records its
evidence and its verification level (`on-chain` / `web` /
`declared`) — the brief labels declared facts as declared, never as
verified.

### Step 4 — Brief (`src/brief.ts` + `src/llm.ts`)

`output/brief.md`: passed candidates with scores and evidence,
quarantined candidates with reasons, and notes (RPC used, LLM status).
If `GEMINI_API_KEY` or `GROQ_API_KEY` is present, a 2-sentence LLM
summary is appended; if the call fails, the deterministic brief stands
alone. No key is required for any of this.

### Step 5 — Trace (`src/trace.ts`)

`output/trace-<runId>.jsonl`, one JSON object per event:
`{ts, runId, step, candidate?, decision?, reason?, details?}`.
Steps: `run-start`, `source-check`, `injection-scan`,
`verify-contract`, `supply-unreadable`, `market-unreachable`,
`verdict`, `llm-summary`, `run-done`, `killed`, `run-error`.
This file is the audit trail: a judge can replay every decision.

## How to extend

- **Add a lead:** append an entry to `data/leads.json`
  (`contract`, `mintPriceBnb`, `declaredMaxSupplyRaw`, `decimals`,
  `agenticGate`, `marketUrl`, `sourceId`, `announcement`). The
  verifier does the rest; no code change needed.
- **Add a source:** append to `data/sources.json` and reference its
  `id` from a lead's `sourceId`.
- **Change the rules:** edit `RULES` / `PASS_THRESHOLD` in
  `src/score.ts` — the brief and the trap tests read the same table,
  so docs and code cannot drift apart.
- **Change the chain:** `src/rpc.ts` (`RPC_URLS`) and the `chain`
  import; the verifier is chain-agnostic otherwise.

## Known limitations (honest)

- Mint price, the Agent ID gate and the declared cap are **declared**
  facts from `data/leads.json`. The agent cannot generically prove a
  mint price on-chain without calling each project's mint function
  (which would be a transaction). The brief labels them as declared.
- Market "liveness" is an HTTP 200 on the project/market URL, not a
  count of completed sales — that needs per-marketplace logic.
- Web fetches can fail in sandboxed judge environments; a failed fetch
  costs the candidate its market points and is recorded, but never
  crashes the run.
