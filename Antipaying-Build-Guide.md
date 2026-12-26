# Antipaying | Codex build guide

**Start with one independently verifiable testnet payout.** The first engineering milestone is a deterministic comparison of a payment plan against ledger operations. The first end-to-end milestone is a wallet-approved plan that another person can replay without a dashboard account.

This is an implementation brief. The bundled Node application is a local reference pilot. The production application, deployed contract and hosted services still need to be built.

## 1. Start on Windows

Extract Antipaying-Codex.zip into a new folder. Open that folder in PowerShell. The root must contain AGENTS.md, Antipaying-PRD.md, this guide, references and pilot. The pilot is already extracted. Keep the previous working copy separate.

```powershell
Get-Location
Get-ChildItem -Name
node --version
node .\pilot\test.cjs
```

Use Node 22.14 or a later compatible release with node:sqlite for the pilot. No dependency install is needed for this test. The expected final line starts with PASS. An experimental SQLite warning alone does not indicate failure. The tests use temporary data and a simulated ledger. A connection reset is an inconclusive run. Retry once, then inspect the failing test and local networking before treating it as a regression.

To preview the reference application, run `node .\pilot\server.cjs` and open [the demo](http://127.0.0.1:4173/demo). Stop it with Ctrl+C. See pilot/README.md for operator-issued codes. Keep the pilot on loopback. Never put an access code in a prompt, screenshot or commit.

Open this same root as the Codex workspace. If using an installed Codex CLI, start `codex` from here and complete sign-in if requested. Use the first prompt below. No Nexus integration is required by Antipaying. Use a new private working repository or an existing project repository. Do not initialize inside pilot or overwrite unrelated work. Public release is a separate step.

## 2. What to read

| File | Purpose |
|---|---|
| AGENTS.md | Persistent engineering instructions for this workspace |
| Antipaying-PRD.md | Product decisions, P01–P16 routes, thresholds and appendices A–C |
| references/Antipaying-Campaigns.html | Public experience, language selector, onboarding, campaign states and sample audits |
| references/Antipaying-Admin.html | Staff workflows and role simulation |
| pilot/engine.cjs, server.cjs and test.cjs | Existing reconciliation, API and regression examples |
| pilot/contract | Uncompiled Soroban draft. Review before reuse. |

Resolve conflicts in favor of the PRD’s main decisions. Treat prototypes as interaction examples. Keep an explicit simulation label wherever data is synthetic. Record intentional deviations and unselected providers in docs/decisions.md.

## 3. Proposed repository layout

Use npm workspaces with a single committed lockfile, strict TypeScript and pinned compatible toolchains. Adapt existing project conventions where appropriate.

| Path | Responsibility |
|---|---|
| apps/web | Next.js public site, organization app, identity callbacks and scoped HTTP endpoints |
| apps/worker | Durable scan jobs, cursor checkpoints, retry limits and approval confirmation |
| apps/verifier | Independent CLI with no dashboard session or database dependency |
| apps/admin | Separately protected staff application and metadata API |
| packages/domain | Money, import validation, canonical encoding, allocation and verdicts |
| packages/stellar | Testnet provider adapters, XDR checks, contract reads and wallet interfaces |
| packages/db | PostgreSQL migrations, tenant policies, fixtures and transactions |
| packages/ui and packages/i18n | Accessible components, tokens, message catalogs and RTL support |
| contracts/commitments | Production Soroban crate, Rust tests and deployment manifest |
| tests/fixtures and tests/e2e | Synthetic datasets, browser flows and replay tests |
| docs | Decisions, test evidence, deployment, recovery and judging guide |

Dependencies point inward. Domain imports no database, HTTP, wallet or UI modules. The verifier shares the public algorithm and independently fetches the evidence. Staff services have no write credentials for payment records.

## 4. Build order and copy-ready prompts

Run these in order. Each prompt is scoped so an interrupted session can resume from documented evidence. These build commands are targets for Codex to implement, not existing commands in the pilot.

### Phase 1 · Project foundation and matching engine

```text
Read AGENTS.md, Antipaying-PRD.md and Antipaying-Build-Guide.md. Inspect the current project and run node pilot/test.cjs. Preserve pilot and references. Implement Phase 1 now. Scaffold the production TypeScript workspace, create the pure domain package and port the two PRD fixtures into executable tests. Validate CSV size, headers, unique IDs, Stellar checksums and exact stroop totals. Implement deterministic operation-level reconciliation, a versioned canonical plan and a checked-in golden hash vector. Include npm scripts for typecheck, lint and tests. Run them and write docs/progress.md with commands, results, changed files and remaining blockers. Do not deploy, sign or publish.
```

| Test fixture | Approved | Sent | Credited | Outstanding | Excess | Unlisted |
|---|---:|---:|---:|---:|---:|---:|
| Four awards | 400 | 385 | 260 | 140 | 100 | 25 |
| Ten awards | 1,000 | 885 | 760 | 240 | 100 | 25 |

Both must balance in integer stroops. Test one-stroop changes, repeated pages, distinct operations in one transaction, overpayment, wrong issuer, altered recipients and reordering. Canonicalize with RFC 8785 after sorting rows by ASCII ID and validating unique keys. Use decimal strings for amounts. An independent implementation must reproduce the golden digest.

### Phase 2 · Identity, database and campaign approval queue

```text
Read docs/progress.md and PRD gates A–B. Implement PostgreSQL migrations, organization policies, scoped sessions and owner, distributor and reviewer permissions. Build P02–P08 through the frozen review screen. Include a documented local identity adapter isolated from hosted builds. For hosted authentication use a managed provider through an adapter and fail closed if configuration is absent. Add CSV preview, correction and version locking. Test tenant isolation with pooled connections, invite reuse, role changes, revocation mid-job, competing approvals and a restart. Record what passed.
```

Exit when a distributor can prepare a plan, an independent owner can review the same bytes and a reviewer cannot alter them. No server-only digest may be labeled wallet-approved.

### Phase 3 · Stellar approval and independent replay

```text
Implement PRD Appendix A against Stellar testnet only. Start with contract unit tests and the canonical vector. Implement wallet connection, local XDR inspection, signed-envelope validation, idempotent submission, receipt polling and contract-state verification. Start payment eligibility strictly after the commitment ledger. Pin coverage through the deadline. Build the worker and independent verifier with exit codes 0 agreement, 1 mismatch, 2 insufficient evidence. Provide an offline fixture adapter and a separate live command. Run every available test. Do not request a seed phrase. Pause actual wallet signing, deployment and transactions for explicit operator action. Record missing tools or connectivity as blockers, never invented IDs.
```

First live test uses one synthetic payout and separate trusted owner and sender identities. Then reproduce the four-award round. Preserve the exact network, signer, deployed code hash, contract ID, confirmation ledger, payment operation IDs, cutoff and CLI output. Alter one row and require a mismatch. Disconnect the provider and require insufficient evidence. An accurate report with outstanding amounts can pass replay.

### Phase 4 · Complete organization and public experience

```text
Implement P01–P15 against the working services. Follow the approved white, charcoal and yellow design and the reference ledger layout. Finish the nine locales, accessible navigation, mobile layouts and RTL. Bind campaigns, exceptions, reports and activity to real scoped data. Separate the public demo from authenticated state. Add review notes, corrections, immutable snapshots and expiring aggregate links. Test missing, stale, partial, rejected, pending and empty states. Capture desktop and mobile evidence and update the route checklist.
```

Check 320, 768 and 1440 pixel widths. Verify every locale, keyboard focus, long German labels, Arabic and Hebrew directions, LTR wallet values and language switching mid-form. Do not translate signed bytes or change machine-import headers.

### Phase 5 · Staff tools and security

```text
Implement P16 and Appendix B as an isolated staff application. Enforce MFA and server-side scope. Replace the demonstration role switcher with verified staff identity. Test claim races, redaction, cross-tenant denial, stale revisions and immutable financial state after closure. Implement the remaining Appendix C controls. Produce a gate-by-gate evidence matrix with pass, fail or untested, the tested commit and supporting commands. Do not mark hosted release ready while required controls remain untested.
```

### Phase 6 · Clean checkout and judging package

```text
Perform a clean-checkout rehearsal using only documented prerequisites, synthetic data and public testnet references. Verify installation, migrations, startup, demo, independent replay and outage handling. Add an environment template with no secrets, a one-command start after setup, a three-minute walkthrough, architecture notes and honest limitations. Scan the proposed release for private data and credentials. Report blockers and provide a release candidate for review. Do not publish or submit automatically.
```

## 5. Engineering and delivery rules

- Define root scripts for dev, lint, typecheck, test, test:db, test:e2e, verify and build. Document Rust checks separately. Use npm ci after the lockfile exists. Add real assertions. No placeholder success scripts.
- Keep public environment settings limited to non-secret values. Illustrative server names include DATABASE_URL, APP_ORIGIN, STELLAR_RPC_URL, HORIZON_URL and COMMITMENT_CONTRACT_ID. Pin the network and trusted contract on the server. Keep secrets in a managed store and never in browser bundles.
- For every phase log the implementation status, test command, result, unresolved issues and next action. Keep offline, browser, staging and live testnet evidence separate. An unavailable tool is a blocked check.
- Prioritize the independently replayable payout. If time is short, defer optional dashboards and public sharing before weakening identity, evidence coverage, exact arithmetic or isolation. Use a local reproducible submission if hosting requirements remain open.
- Target the December 28 rehearsal ahead of the December 29, 2026, 9 PM Lagos submission deadline. Confirm the organizer countdown before submission.

## 6. Three-minute demo

1. 0:00–0:30 — Introduce the foundation’s question and the four approved 100 XLM payments.
2. 0:30–1:00 — Show the approved fingerprint, owner, transaction and ledger. State explicitly if using fixtures.
3. 1:00–1:50 — Inspect the 40 XLM shortfall, missing 100 XLM, extra 100 XLM and unlisted 25 XLM. Show why 385 sent yields 260 credited.
4. 1:50–2:30 — Replay the private synthetic bundle from another terminal. Compare against the expected contract and owner. Show a changed row failing.
5. 2:30–3:00 — Demonstrate that review notes preserve the original numbers. Close with limitations and the next customer validation step.
