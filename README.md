# Scout — Agentware Hackathon 2026

Autonomous garapan-hunting agent (Research & Study track).

Scout does the daily hunt automatically: it monitors a fixed list of
sources, verifies each candidate **on-chain**, scores it with a
deterministic ruleset, and writes a daily brief. It is **read-only by
design** — no transactions, no wallet, no private keys, no posting as
the user — with a kill switch that stops it mid-run.

Built during the Agentware Hackathon 72-hour window
(28 Nov 01:00 WIB – 1 Dec 01:00 WIB).

## Quickstart (judges: under 15 minutes)

```bash
npm install
cp .env.example .env   # leave the keys EMPTY — the agent works without them
npm start
```

One full run, no human intervention. Output:

- `output/brief.md` — the daily brief (who passed, who was quarantined, why)
- `output/trace-<runId>.jsonl` — the audit trail, one JSON event per decision

No LLM key is needed: scoring is deterministic (on-chain checks +
declared facts). If `GEMINI_API_KEY` or `GROQ_API_KEY` is set in
`.env`, the brief gets a one-paragraph LLM summary appended. If the
LLM call fails, the deterministic brief stands on its own.

## How it works

1. **Monitor** — fetch the fixed sources in `data/sources.json`
   (project homepages). Each page is scanned for injection patterns.
2. **Verify** — for each lead in `data/leads.json`, read the contract
   on BSC via viem (public RPCs with fallback): bytecode exists?
   `name()`/`symbol()` readable? minted/supply readable
   (`totalSupply` → `totalMinted` → `nextTokenId` → `maxSupply`)?
3. **Score** — deterministic rules in `src/score.ts` (max 115, PASS ≥ 60).
   Every point's evidence is written to the trace log. Facts are labelled
   `on-chain` (verified), `web` (fetched) or `declared` (from
   `data/leads.json` — never presented as verified).
4. **Quarantine, fail-closed** — no contract code, unreadable metadata,
   an injection pattern, or unreachable RPCs all mean QUARANTINE, never
   a guess. A quarantined candidate never passes, whatever its score.
5. **Brief** — `output/brief.md` lists what passed, what was
   quarantined and why, and which RPC was used.

See `AGENT.md` for the full architecture and `SAFETY.md` for the
guardrails (and how each one is enforced in code).

## Kill switch

Stop the agent at any time, before or mid-run:

```bash
touch KILL        # or: SCOUT_KILL=1 npm start
```

Scout checks the switch before every candidate and every network call,
writes a `killed` event to the trace, and exits cleanly. Remove the
`KILL` file (or unset `SCOUT_KILL`) to resume.

## Tests

```bash
npm run typecheck   # TypeScript, strict
npm run test:traps  # offline: injection scanner + scoring sanity
```

`examples/` holds a real run's output (brief + trace) so you can see
the format without running anything.

## Repo layout

```
src/
  index.ts      orchestration: sources → verify → brief
  verify.ts     on-chain verification + scoring (fail-closed)
  score.ts      deterministic scoring rules (max 115, PASS ≥ 60)
  quarantine.ts injection-pattern scanner (critical vs warn)
  rpc.ts        BSC public RPC pool with fallback
  fetch.ts      HTTP fetch with hard timeout (read-only)
  llm.ts        optional Gemini/Groq summary (never required)
  brief.ts      daily-brief writer
  trace.ts      JSONL audit trail
  config.ts     env + kill-switch handling
data/
  sources.json  fixed sources to monitor
  leads.json    candidate leads (contract, declared price/cap/gate)
  trap/         poisoned-announcement fixtures for test:traps
examples/       sample brief + trace from a real run
docs/
  demo-video-script.md   3-minute demo video shot list
```

## What Scout will never do

- Sign or send a transaction, hold a wallet, or touch a private key.
- Post, mint, or claim anything as the user.
- Execute instructions found on a project page (they are scanned and
  quarantined instead).
- Store a secret in the repo (keys live in `.env` only, which is
  gitignored).
