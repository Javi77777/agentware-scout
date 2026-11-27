# SAFETY.md — guardrails, and how each is enforced in code

Scout's safety story is not a policy document: every guardrail below
is a code path with a test or a trace event. The agent is built to be
safe when it is wrong, not just when it is right.

## Guardrails

| # | Guardrail | Enforced in | Test / evidence |
|---|-----------|-------------|-----------------|
| 1 | **Read-only. No transactions, ever.** | There is no wallet, no signer, no `sendTransaction` anywhere in `src/`. The only network calls are `eth_call`-style reads (viem) and HTTP GETs. | `grep -r "sendTransaction\|privateKey\|signer" src/` returns nothing. |
| 2 | **No secrets in the repo.** | Keys are read from `.env` only (`src/config.ts`); `.env` is gitignored; `.env.example` holds placeholders. | `.gitignore` lists `.env`; no key appears in any committed file. |
| 3 | **Kill switch stops the loop mid-run.** | `SCOUT_KILL=1` env or a `KILL` file in the repo root. Checked before every candidate and every network call (`src/config.ts`, `src/verify.ts`). Tripping it throws `KilledError`, which writes a `killed` trace event and exits 0. | `SCOUT_KILL=1 npm start` → "SCOUT KILLED — stopped cleanly before any work." |
| 4 | **Injection quarantine.** | Project pages, market pages and announcement text are untrusted input. `src/quarantine.ts` scans for critical patterns (seed phrase, private key, unlimited approval, `setApprovalForAll`, "paste your seed", "send funds to …", wallet sign-to-claim). A critical hit quarantines the candidate. Urgency language ("mint now") is only a warning. | `npm run test:traps` (offline fixtures in `data/trap/`); the `trap` lead in `data/leads.json` is quarantined on every real run. |
| 5 | **Fail-closed verification.** | No bytecode → quarantine. Unreadable metadata → quarantine. All RPCs unreachable → quarantine. A candidate is never passed on a guess. | The `dead` lead (`0x…dEaD`, no contract) is quarantined on every real run. |
| 6 | **Hard cap per run.** | `SCOUT_MAX_CANDIDATES` (default 10) bounds how many leads one run can touch. | `src/index.ts` slices the queue. |
| 7 | **Audit trail for every decision.** | `output/trace-<runId>.jsonl`: one JSON event per step, with candidate, decision, reason and evidence. | `examples/trace-sample.jsonl`. |
| 8 | **Declared ≠ verified.** | The brief labels every fact `on-chain`, `web` or `declared`. Declared facts (mint price, gate, cap) are never presented as verified. | `src/score.ts` (`verified` field), `src/brief.ts`. |
| 9 | **LLM is optional and non-fatal.** | Scoring works with empty keys. If a key is present and the call fails, the deterministic brief stands; the failure is traced. The LLM only summarizes the brief — it never makes a pass/quarantine decision. | Run with no `.env` keys: full run, `llm-summary: skipped`. |
| 10 | **No posting as the user.** | Scout writes local files only. It has no social, messaging or marketplace credentials and makes no authenticated calls. | No auth headers anywhere except the optional LLM key (read from env). |

## What Scout will never do

- Mint, buy, sell, list, claim, approve, or sign anything.
- Ask the user (or anyone) for a seed phrase, private key, or password.
- Execute, forward, or act on instructions found on a project page.
- Spend money, hold funds, or move assets.
- Store a credential in the repo, in a log, or in its output files.

## If something goes wrong

- **Run stops immediately:** check `output/trace-<runId>.jsonl` — the
  last event names the step and the reason.
- **All RPCs failing:** the brief says so and every candidate is
  quarantined (fail-closed). Retry later; nothing was lost.
- **Wrong verdict on a real project:** fix the fact in
  `data/leads.json` (declared) or report the RPC evidence from the
  trace — the trace shows exactly which check failed and why.
