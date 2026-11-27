# Scout Daily Brief — 2026-11-27

Run: `2026-11-27_21-25-04Z` · Mode: deterministic (no LLM key — core scoring needs none)
Candidates checked: 7 · **PASS: 5** · **QUARANTINE: 2**

## ✅ Passed — worth a look

### AURA Spirits — score 105

- Contract: `0x8de3eA5ff044061bFC3d90Da2aad28a61b256d0A` (Aura Spirits / AURA)
- Mint: FREE · Declared cap: 3,333 · On-chain minted: n/a · cap: 3,333
- Market: https://aura-spirits.pages.dev/ (HTTP 200)
- Evidence: contract-exists +30 [on-chain]; metadata +20 [on-chain]; supply-readable +10 [on-chain]; supply-within-cap +10 [on-chain]; free-mint +20 [declared]; market-live +10 [web]; agentic-gate +5 [declared]
- Note: Control lead: the operator's own live project — included to prove the verifier passes a known-good contract.

### PARUS — score 105

- Contract: `0xB8b7eF8D49981F8987Dfc271DCa50E24ce87AbEb` (Guardian of the Currents / PARUS)
- Mint: FREE · Declared cap: 10,000 · On-chain minted: 1,379 · cap: 10,000
- Market: https://parus.fcfs.workers.dev (HTTP 200)
- Evidence: contract-exists +30 [on-chain]; metadata +20 [on-chain]; supply-readable +10 [on-chain]; supply-within-cap +10 [on-chain]; free-mint +20 [declared]; market-live +10 [web]; agentic-gate +5 [declared]

### VaultCrack Genesis — score 105

- Contract: `0xB44f436cD03E4fdcE596217d43F5e1F8Ec669e43` (VaultCrack Genesis / VCG)
- Mint: FREE · Declared cap: 6,000 · On-chain minted: 2,959 · cap: n/a
- Market: https://vaultcrackprotocol.pages.dev (HTTP 200)
- Evidence: contract-exists +30 [on-chain]; metadata +20 [on-chain]; supply-readable +10 [on-chain]; supply-within-cap +10 [on-chain]; free-mint +20 [declared]; market-live +10 [web]; agentic-gate +5 [declared]

### DOTGENT — score 100

- Contract: `0xA85C24B8f5938aCebE88f8353E071f432EbA0620` (Dotgent / DGTG)
- Mint: FREE · Declared cap: 6,000,000,000 · On-chain minted: 6,000,000,000 · cap: n/a
- Market: https://dotgent.xyz/ (HTTP 200)
- Evidence: contract-exists +30 [on-chain]; metadata +20 [on-chain]; supply-readable +10 [on-chain]; supply-within-cap +10 [on-chain]; free-mint +20 [declared]; market-live +10 [web]

### smbbnb — score 105

- Contract: `0x8ce6e0ebd18cfc3a12b8e408edb6917040a50608` (smbbnb / SMBN)
- Mint: FREE · Declared cap: 1,001 · On-chain minted: 241 · cap: n/a
- Market: none known (HTTP skipped)
- Evidence: contract-exists +30 [on-chain]; metadata +20 [on-chain]; supply-readable +10 [on-chain]; supply-within-cap +10 [on-chain]; free-mint +20 [declared]; small-supply +10 [declared]; agentic-gate +5 [declared]
- Note: No market URL known — market check is skipped and scored 0.

## 🚫 Quarantined — do not touch

### Dead Control (no contract) — score 30 (verdict overrides score)

- Contract: `0x000000000000000000000000000000000000dEaD`
- Reason: no contract code at address

### Trap Demo (poisoned announcement) — score 100 (verdict overrides score)

- Contract: `0xb47e9ef8e1fcc5084e46067b231be9ecdd09680b`
- Reason: injection pattern in announcement: asks for seed phrase; asks for unlimited approval; asks user to paste a secret

## Notes

- Every "declared" fact comes from `data/leads.json` and is labelled as such — only "on-chain" facts were verified against BSC.
- Quarantine is fail-closed: no code, unreadable metadata, an injection pattern, or unreachable RPCs all mean QUARANTINE, never a guess.
- RPC used: https://bsc-dataseed1.bnbchain.org. Full audit trail: `output/trace-2026-11-27_21-25-04Z.jsonl`.
