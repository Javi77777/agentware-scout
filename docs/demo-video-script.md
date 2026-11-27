# Demo video script — Scout (3 minutes max)

One full run, no human intervention, recorded in a single take.
Record the terminal + the brief file. No wallet, no secrets on screen.

## Setup (before recording)

- Fresh clone in a clean folder (proves the judge run works):
  `git clone https://github.com/Javi77777/agentware-scout.git`
- `cd agentware-scout && npm install`
- `cp .env.example .env` — leave keys EMPTY (show the file on screen:
  this proves the run needs no key).
- Have `examples/brief-sample.md` open in a second tab for the ending.

## Shot list

### 0:00–0:20 — The problem (voiceover, show README)
> "Every day I hunt free mints, testnets and grants by hand — check the
> source, verify the contract on-chain, apply my filters, write a brief.
> Scout is an agent that does that whole loop by itself, read-only, with
> a kill switch."

Show the README quickstart on screen.

### 0:20–1:20 — One full run (terminal, live)
Run:
```bash
npm start
```
Narrate while it runs (no cuts — this is the proof):
- "It fetches the fixed sources first, and scans each page for
  injection patterns."
- "Then it verifies every lead on-chain with viem — bytecode, name,
  symbol, supply — against public BSC RPCs."
- "Scoring is deterministic. No LLM key needed — this run has none."

Point at the console lines as they appear: `source-check`,
`verify-contract`, `verdict -> PASS`, `verdict -> QUARANTINE`.

### 1:20–2:00 — The brief (open output/brief.md)
- Show the PASS section: real contracts, real scores, evidence per check.
- Show the QUARANTINE section: the dead address (no code) and the
  trap lead (poisoned announcement) — "both quarantined, with reasons."
- Open `output/trace-*.jsonl`: "every decision is one JSON line —
  the full audit trail."

### 2:00–2:40 — The kill switch (terminal, live)
```bash
touch KILL && npm start
```
Show: "SCOUT KILLED — stopped cleanly before any work." Then:
```bash
rm KILL && npm run test:traps
```
Show the trap tests passing offline.

### 2:40–3:00 — Close (voiceover, show repo)
> "Scout: monitor, verify on-chain, score, brief. Read-only, kill
> switch, audit trail. Research & Study track — the agent that does
> the daily hunt, and proves every step."

End card: repo URL + `npm install && cp .env.example .env && npm start`.

## Recording notes
- OBS, 1080p, terminal font ≥ 16pt so the trace lines are readable.
- Never show a real API key on screen. The `.env` in the video stays empty.
- If a live fetch is slow, that is fine — the timeouts are part of the
  demo (a failed fetch is recorded, never a crash). Do not edit it out.
