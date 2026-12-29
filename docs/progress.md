## Phase 3B · 23 December 2026 · Freighter ownership

Added explicit connection, disconnection, wallet change detection, Testnet balance and copy controls, separate verification and removal, nine translations, audit events and a two-minute single-use SEP-53 challenge. Used `npm.cmd install --ignore-scripts --no-fund --no-audit -w @antipaying/web @stellar/varial-sdk@7.0.0` after removing the deprecated Freighter API. No trusted signer changes. The manual check is in README.md.

Passed `node pilot/test.cjs` (experimental SQLite warning), `npm.cmd run check` (41 tests, two vectors, types, lint, format), `npm.cmd run test:db` (13), `npm.cmd run build`, `$env:TEST_CHROME='1'; npm.cmd run test:e2e` (5). Fixed a validator argument, hook dependencies and Windows EBUSY from opening an active PostgreSQL log. `npm.cmd run db:dev` verified migrations 001–003, preserving .env.local. Chrome used an emulated extension and test keys in a disposable database. Confirmed local workspace 200 and unauthenticated network API 401. Live user extension check outstanding. No payments, contract deployment or Phase 3C.

## Phase 3A · 23 December 2026 · Testnet reads

Installed `npm.cmd install --ignore-scripts --no-fund --no-audit -w @antipaying/stellar @stellar/stellar-sdk@17.5.0 zod@4.6.7`. Added pinned RPC reads, dashboard health, translations, environment example and operating notes. No wallet access, writes, deployment or Phase 3B.

Passed `node pilot/test.cjs` (experimental SQLite warning), `npm.cmd run check` (37 tests, two vectors, types, lint, format), `npm.cmd run test:db` (12), `npm.cmd run build` and `$env:TEST_CHROME='1'; npm.cmd run test:e2e` (5, isolated offline status, six widths and nine locales). Early compilation during SDK installation lacked declarations. Retried after completion. Fixed test formatting via `npm.cmd run format`. Localhost timed out during recompilation then returned 200 for home and workspace and 401 for unauthenticated status.

`npm.cmd run test:stellar` reached Testnet but an incomplete sample address was rejected. Final `node scripts/testnet.mjs GCPLRCGM7ZAJVY2WONHDNEATWNVWP2CDZT4IZ2WGE6BCZNC3KFCSC6Y4 76ed6b3ab2aac1be9f67426d6609b6cb7a1d2aeb373b76dc53d0846866d641b9` read healthy ledger 6402898, protocol 30, a public account with 19581.0951650 XLM and SUCCESS at 6402759. Public observations only. No campaign or personal wallet verification.

## Password reset · 23 December 2026

Added request-scoped recovery session validation, verified TOTP elevation before update for enrolled accounts, redacted stage diagnostics and nine-language fields. Local logs did not identify the live failure. No live email or password change. Passed node pilot/test.cjs (SQLite warning), npm.cmd run typecheck, npm.cmd test (28 including mocked SDK recovery plus two vectors), npm.cmd run lint, npm.cmd run format:check and GET /reset (200).

## Recovery investigation · 23 December 2026

Reviewed saved Next logs, validation and anonymous ap.limits counts. Initial standalone query lacked schema qualification, corrected to ap.limits. Mocked SDK responses only (200, 429, 500). No live email, authentication changes or confirmed provider diagnosis.

## Phase 2.5 · 23 December 2026 · Navigation

Replaced the authenticated sidebar with a sticky header, role-filtered links, organization and profile disclosures and a modal drawer below 1024px. Increased main width to 1440px. Preserved dashboard, session and permission logic.

Passed `node pilot/test.cjs` (SQLite experimental warning), `npm.cmd run test:db` (12), `npm.cmd run check` (26 and two vectors after renaming a lint-conflicting handler), `npm.cmd run build` and `$env:TEST_CHROME='1'; npm.cmd run test:e2e` (5). Isolated Chrome sessions covered three roles, keyboard focus, six widths and nine locales including RTL. Reviewed private/workspace-1440.png and private/workspace-375.png header crops. No live account changes.

## Phase 2.4 · 23 December 2026 · Authenticated dashboard

Added a tenant-scoped overview using the latest version of each campaign including drafts. Verified and outstanding figures remain unavailable without verified evidence. Added responsive navigation, organization selection, account controls, clearer forms and nine-language copy. Existing permissions, migrations, reconciliation and user records remain unchanged.

Passed `npm.cmd run check` (26 tests, two vectors, lint, format, types), `npm.cmd run test:db` (12), `npm.cmd run build`, `$env:TEST_CHROME='1'; npm.cmd run test:e2e` (5) and `node pilot/test.cjs` (experimental SQLite warning). Fixed a CSS encoding lint error. Chrome rejected secure test cookies on HTTP, so isolated navigation uses the test server's validated session responses. Tested all roles, switch denial, keyboard navigation, labels and six widths across nine locales. Desktop and mobile test screenshots in private/workspace-1440.png and private/workspace-375.png. No live user changes, deployment or Phase 3 work.

## Phase 2.3 - 23 December 2026 - Live authentication preflight

Corrected both local Supabase variable names. Verified Next.js loading and Git exclusion. Started PostgreSQL with pg_ctl and verified both unchanged database roles. Started npm.cmd run dev on localhost:3000. Supabase Auth settings returned HTTP 200 with email, signup and required confirmation enabled. GET checks passed for home, register, auth/verify, sign-in, recover, reset, enroll and the CSRF endpoint. No accounts, mail or authentication submissions. Brevo delivery, template codes, TOTP and live sessions await manual testing.

## Phase 2.2 · 15 December 2026 · UI and live authentication preparation

Added the brand favicon, corrected the right checkmark, revised the localized introduction and clarified scheduled counts. Exceptions expose unlisted destinations and operation amounts separately. The wrong-asset drawer shows the synthetic asset and issuer. No auth, financial or migration changes. See [manual Supabase setup](supabase-local.md). Live credentials and provider tests remain pending.

The development database startup script encountered a stale PID file. PostgreSQL recovered through pg_ctl start. The first Chrome run caught 18px of overflow at 320 and 375px. Constraining the chevron cell fixed it. Verified the expanded exception at 320px in all nine locales.

Passed `npm.cmd run check` (25 tests and two vectors), `npm.cmd run test:db` (11), `npm.cmd run build`, `$env:TEST_CHROME='1'; npm.cmd run test:e2e` (5 including keyboard and responsive coverage), `node pilot/test.cjs` (experimental SQLite warning) and `npm.cmd audit` (zero vulnerabilities). Rechecked lint and formatting. Screenshots in private/phase-2.2. No standalone accessibility audit suite is configured.

## Phase 2.1 · 15 December 2026 · Public interface

Refined the homepage, three-payment preview, simulated audit, responsive navigation and contextual authentication screens in all nine locales. The audit uses the existing ten-award engine fixture. File comparison checks an exported sample locally. Independent Stellar verification remains planned.

Password sign-in now returns a challenge when a verified factor needs a code. This response issues no app session. The subsequent request checks the password and requires provider verification and AAL2. Provider tests use mocks. Live Supabase email and MFA delivery remain unverified.

- `npm.cmd run check` passed TypeScript, lint, formatting, 25 tests and two independent digest checks after correcting the pending status icon, accessible markup and a shadowed identifier.
- `npm.cmd run build` passed. `npm.cmd run test:db` passed 11 PostgreSQL tests. `$env:TEST_CHROME='1'; npm.cmd run test:e2e` passed five HTTP and Chrome tests.
- Reviewed full-page Chrome screenshots for home, demo, sign-in, registration and recovery at 1440 and 375 CSS pixels under ignored `private/phase-2.1/`. Browser checks include mobile navigation, FAQ, search, exceptions, details, reset, CSV matching and edits, password visibility and RTL.
- `node pilot/test.cjs` passed with Node's experimental SQLite warning. `npm.cmd audit` reported zero vulnerabilities.

## Phase 2 · 15 December 2026 · Local implementation

Status: local database and web workflows exercised with synthetic data. Live Supabase verification is pending. No hosted readiness, deployment, publication, approval, transaction or Phase 3 claim.

### Environment and dependencies

Under the Windows user, checked where.exe psql pg_ctl docker pgadmin4, service registry, uninstall registry and common installation directories. No usable PostgreSQL or Docker installation was found. Node 22.14.0 and npm 10.9.2 were available via NVM. Checked package engines and peer constraints before installation. The Windows package selector @embedded-postgres/windows-x64@17 failed with ETARGET because the wrapper uses beta tags. The exact 17.12.0-beta.19 package under private/tools provides PostgreSQL 17.12, verified with postgres.exe --version. No global installation or service.

Pinned direct additions: Next 16.5.1, React and React DOM 19.3.1, Tailwind CSS and @tailwindcss/postcss 4.3.5, Supabase JS 2.120.1, Zod 4.6.7, Drizzle ORM 0.45.4, pg 8.23.1, @types/pg 8.23.1, @types/react 19.3.4, @types/react-dom 19.3.0 and playwright-core 1.66.0. Development cluster runs at 127.0.0.1:54821 with a separate randomized cluster per test run. Generated secrets and databases are ignored. Test clusters are stopped after runs and their ignored directories retained. No remote configured.

### Files and behavior

- packages/db/migrations/001_foundation.sql and 002_integrity.sql, packages/db/src/service.ts and scripts/database.mjs implement transaction-local tenancy, restricted application and identity access, migration checksums, authentication sessions, team controls, audit, draft versioning and frozen schedule verification. Both migrations applied to development and fresh test clusters.
- apps/web/app, lib, proxy.ts, tsconfig and Next/PostCSS config implement public sample and identity pages, organization onboarding and switching, team, activity, campaign preparation, version history and unsigned review. Server reads use the authenticated store. Form mutations use /api/v1 with CSRF and Origin checks. /api/template serves the invariant header.
- Added tests/auth.test.ts, tests/database.test.mjs, tests/web.test.mjs, tests/e2e/browser.mjs, .env.example and biome.json. Updated workspace manifests, lockfile, compiler settings, ignore rules, README, e2e notes, decisions and progress. Phase 1 financial source, fixtures, domain tests, pilot, references and supplied requirements preserved.

### Commands and evidence

- npm.cmd ci --ignore-scripts --prefer-offline --no-fund installed 90 packages, audited 106. npm.cmd audit found zero known vulnerabilities.
- npm.cmd run db:dev applied both migrations. pg_ctl status -D private/dev/data confirmed the loopback instance.
- npm.cmd run format and npm.cmd run check passed. Strict application and package type checks, lint and formatting checks passed. npm test ran 24 tests, 24 passed, 0 skipped, 0 failed. These include all 19 original domain tests and 5 tests of the Supabase adapter using mocked HTTP, plus both independent vector comparisons.
- npm.cmd run test:db passed 11/11 against real PostgreSQL. Coverage includes RLS and pooled context forgery, expired and replayed invitations, separation of roles, MFA gating, session revocation, last owner, rollback after failed audit insertion, persisted CSV drafts, revision conflicts, competing freezes and reservations, author denial after role change, revocation between work and persistence, team and profile history. Reservation tests insert synthetic pending records with the test administrator to exercise database constraints. No live signer or worker.
- npm.cmd run build compiled the production Next app. Set $env:TEST_CHROME='1' and ran npm.cmd run test:e2e. Four of four passed including production HTTP rendering, all locales and RTL, CSRF, missing provider, injected synthetic session flow through invitation, upload, freeze, role-restricted unsigned review, logout, and installed Chrome checks at 320/768/1440. Browser checks cover the public sample and registration form. Authenticated checks use HTTP. No real inbox or wallet.
- node pilot/test.cjs passed before and after, with the expected experimental SQLite warning. No user secrets were supplied.
- Early database run passed 8/10. Drizzle returned timestamp text; explicit conversion fixed the failed freeze and dependent reservation test. Biome initially rejected Tailwind directives; enabled its Tailwind parser and simplified the import. Fixed a named JSON import warning and adjusted narrow sample layout after screenshot review.

### Open checks

Live signup, mailbox verification, sign-in, TOTP enrollment/challenge and recovery need a configured Supabase development project and authorized test inbox. Use README and .env.example locally. Real freeze requires independently verified testnet owner and contract public identifiers. Language quality, exhaustive keyboard and screen-reader checks, persistent job processing, external hosting controls and gates A–G remain open. Invitations are delivered manually. No Phase 3 work is authorized.

## Phase 1 complete · 15 December 2026

Local offline evidence only. Phase 2 awaits approval. No commit, remote, deployment, wallet activity or publication. Original assessment below is historical.

### Environment and changes

Windows NVM 1.2.2 already had 22.14.0 (active) and 24.12.0. Process and machine PATH include NVM. The sandbox identity could not access its directory. Under the Windows user, `where.exe node npm nvm`, `nvm list`, `node --version` and `npm.cmd --version` confirmed Node 22.14.0 and npm 10.9.2. No global changes. `git init -b main` created the repository. Corrected ownership on .git only after Git rejected the sandbox owner. `git status --short` succeeded and `git remote -v` was empty.

Added root tooling, lockfile, README, ignore rules, CI workflow, nine npm workspaces, domain source, UI tokens, locale metadata, contract and e2e directory notes, tests/domain.test.ts, two tests/fixtures vectors, scripts/vector.mjs and docs/decisions.md. Updated this log. Compared SHA-256 hashes before and after for all 12 pilot and reference files with no differences.

### Commands and results

- `npm.cmd install --ignore-scripts --no-fund` found a moderate advisory in csv-parse 6.1.0. `npm.cmd install -w @antipaying/domain csv-parse@7.0.3 --save-exact --ignore-scripts --no-fund` resolved it. `npm.cmd audit` returned zero known vulnerabilities.
- `npm.cmd ci --ignore-scripts --prefer-offline --no-fund` added 16 packages, audited 26, zero reported vulnerabilities. `npm.cmd ls --depth=0` confirmed csv-parse 7.0.3, jsonc-parser 3.3.1, TypeScript 5.9.3, @types/node 22.15.30 and Biome 2.3.11.
- First vector generation failed on missing tests/fixtures. Created the directory and ran `node scripts/vector.mjs --generate` and later `node scripts/vector.mjs --generate-ten`. Vectors use a separate fixed-order encoder and Node crypto. The production codec uses sorted keys and Web Crypto. .NET SHA-256 also matched the first canonical string.
- Initial typecheck caught three accesses without result narrowing. Added final status assertions. Initial 17 tests passed on bundled Node 24.24.0. Added two more tests. Fixed formatter drift in scripts/vector.mjs using `npm.cmd run format`.
- Final `npm.cmd run check` on 22.14.0 exited 0. `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` including `npm run build`, `node --test dist/tests/domain.test.js` and `node scripts/vector.mjs` passed. Biome checked 20 files. 19 passed, 0 failed, 0 skipped, 0 cancelled, 0 todo. Both independent vectors matched.
- `node pilot/test.cjs` passed before and after production work with the expected SQLite experimental warning.

| Synthetic XLM | Sent | Credited | Outstanding | Excess | Unlisted |
| --- | --- | --- | --- | --- | --- |
| 400 | 385 | 260 | 140 | 100 | 25 |
| 1,000 | 885 | 760 | 240 | 100 | 25 |

Four-award SHA-256 `386c28ffd16fca3e30583652a2896ae627fcd4a5e0c652dc21264530210c59f8`

Ten-award SHA-256 `aa26f4f925bcdccf9aa02f3da30f6e585458e76d4f1232425b1382a64e5c2d6a`

### Boundaries and next action

The engine consumes normalized operations and declared coverage. No provider proof, signing, database allocation, browser verification, hosted CI run or security gate completion is claimed. Wrong networks are rejected before hashing. Phase 2 should first confirm PostgreSQL availability under the actual Windows user and choose the managed identity adapter, then prove pooled tenant isolation, roles, immutable review and audit rollback. Defer all live actions.

# Antipaying assessment · 15 December 2026

Planning only. Read AGENTS.md, the PRD and build guide. Inspected both HTML references, pilot source, tests and draft contract. Only docs/progress.md added. No repository commit available. All release gates remain open.

## Local evidence

Windows PowerShell, workspace root. Get-Location and Get-ChildItem -Name confirmed the extracted layout. git --version returned 2.52.0.windows.1. git status --short failed because this is outside a Git repository. Get-Command checks found no npm.cmd, psql, pg_isready, docker, rustup, rustc, cargo, stellar or tsc.cmd on PATH. WSL executable present, distribution unverified.

Both node --version and node pilot/test.cjs failed with CommandNotFoundException on the default PATH. Recovered in a temporary process with these commands.

```powershell
$env:Path="$HOME\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin;$env:Path"
node --version
where.exe npm
node pilot/test.cjs
```

Node v24.24.0. npm still missing. Test exit 0.

> PASS: OTP replay, session, origin, roles, tenant isolation, invalid budget, approval lock, offline scan, evidence reuse, deduplication, restart, logout

Real HTTP and temporary SQLite. Injected ledger, server approval only. Duplicate 100 XLM operation credited once, 300 outstanding. No live network, wallet, browser, PostgreSQL, contract or independent replay validation.

## Proposed checklist for review

- [ ] 1. Establish private version control, pin Node/npm, strict TypeScript workspaces and CI. Preserve references. Test pure stroop math, bounded CSV, canonical v2 bytes, independent digest vector and both PRD fixtures. Document root commands.
- [ ] 2. Add PostgreSQL, default-deny tenant policies, managed identity adapter, MFA, sessions, invitations and atomic auditing. Test pooled isolation, revocation and author separation through frozen review.
- [ ] 3. Pin Rust, Soroban SDK and Stellar CLI. Test immutable commitments, events and restoration. Validate wallet envelopes, ambiguous retries, worker coverage and independent CLI. With separate authorization rehearse one synthetic payout then four awards. Require agreement, tamper detection and insufficient-evidence outcomes.
- [ ] 4. Finish P01–P15, separate simulation, immutable reports, exceptions and private exports. Check nine locales, RTL, keyboard, screen reader and 320/768/1440 px layouts.
- [ ] 5. Isolate P16 staff metadata and cases. Test races, redaction and unchanged financial evidence. Document gates A–F with reviewer, commit, environment, date and evidence before hosting. Require G before customer data.
- [ ] 6. Rehearse clean checkout and three-minute walkthrough. Record synthetic references, limitations, outage behavior and secret scan. Confirm competition timing. Publication and submission require separate authorization.

Next action pending plan review. Resolve route collision, immutable replacement IDs, signer enrollment authority and the boundary between replayable ledger facts and private allocation conflicts.

### Phase 2.3 registration diagnostics (23 December 2026)

Both roles connected. Supabase settings returned 200. Origin and CSRF negative controls returned 403 and malformed data returned 422. Added sanitized server diagnostics including SDK-discarded 5xx codes. npm.cmd run check passed 26 tests and both vectors after correcting the 5xx handling. node pilot/test.cjs passed. Original upstream error unavailable. Await manual retry or sanitized provider logs. No live signup submitted.

## Phase 3C, 23 December 2026

Added the owner-pinned Testnet contract, v2 key and digest invocation, RPC simulation, envelope inspection, explicit local Freighter rehearsal, receipt checks, additive migration 004 and localized approval controls. No deployment, transaction submission, payment, live wallet prompt or Phase 3D work. See [deployment requirements and limitations](commitments.md).

- Ubuntu WSL in `contracts/commitments` with `export CARGO_TARGET_DIR="$HOME/ap-target"` ran `cargo fmt`, `cargo test --locked` (2 passed, including ledger advancement beyond TTL), `stellar contract build --locked` and `sha256sum ~/ap-target/wasm32v1-none/release/commitments.wasm`. Both builds produced the same 2,097-byte artifact. Windows GNU Rust 1.100.1 was also installed without editing PATH. WSL used existing Rust 1.99.1, added wasm32v1-none and installed verified Stellar CLI 30.1.0.
- `node pilot/test.cjs` passed. `npm.cmd run format` and `npm.cmd run check` passed both type checks, lint, format, 43 tests and 2 vectors. Fixed SDK XDR typing, account narrowing and semantic output markup during checks.
- `npm.cmd run test:db` passed 14 tests after retrying a Windows-denied test port and correcting a fixture to run in the authenticated audit context. `npm.cmd run db:dev` applied migration 004 with the local environment preserved.
- `npm.cmd run build` passed. `$env:TEST_CHROME='1'; npm.cmd run test:e2e` passed 5 tests. After the final signing preflight and additional HTTP denial assertions, `npm.cmd run lint` and `npm.cmd run test:e2e` passed all 3 HTTP tests. Localhost port 3000 returned 200. No live contract or Freighter transaction test was possible within the deployment restriction.

## Phase 3C.2, 23 December 2026

Added server verification, encrypted signature holds, idempotent delivery and evidence-gated expiry recovery. Updated the nine locales and [Stellar Lab runbook](commitments.md). Read-only checks found one funded verified owner wallet capable of independent Testnet signing and no matching sender in stored schedules. No trust settings changed. No deployment, wallet prompt or submission occurred. Rechecked the reviewed SHA-256 with `sha256sum ~/ap-target/wasm32v1-none/release/commitments.wasm` in WSL. It matched the runbook.

`CARGO_TARGET_DIR=~/ap-target cargo test --locked --quiet` passed 2 tests. `node pilot/test.cjs` passed. `npm.cmd run format`, `npm.cmd run check` (43 tests plus two vectors, lint and type checks), `npm.cmd run test:db` (14), `npm.cmd run build` and `$env:TEST_CHROME='1'; npm.cmd run test:e2e` (5) passed. Migration 005 was tested only in disposable clusters. Apply it and provision the independent encryption key before app signing. Live Lab signing, deployment and ledger inclusion remain untested. The application cannot broadcast.

## Phase 3C.3, 23 December 2026

Stopped local services for a PostgreSQL 17 cold backup. The protected archive under `private/backups/pre005-20261223-201921/cluster.tar.gz.dpapi` contains the cluster and database credentials. Windows DPAPI CurrentUser requires the original Windows profile. Verified decryption, SHA-256 equality and tar contents in memory. No full restore drill performed. For recovery, decrypt under the same profile into a separate restricted location, extract there and validate with matching PostgreSQL binaries on an isolated loopback port. Preserve the current cluster and environment file separately. The archive predates the independent signing encryption key.

`node scripts/database.mjs dev` applied 005. Verified checksum, RLS, grants, cleanup trigger and equality of all 22 prior tables. Appended an independent 32-byte key in lowercase hex to the owner-restricted Git-ignored environment file. A synthetic signed envelope round-tripped via a rolled-back temporary PostgreSQL table with the configured key. Cross-tenant decryption failed as expected. No trust changes or broadcasts.

`node pilot/test.cjs`, `npm.cmd run check` (43 and two vectors), `npm.cmd run test:db` (14), `npm.cmd run build`, `$env:TEST_CHROME='1'; npm.cmd run test:e2e` (5) and WSL `CARGO_TARGET_DIR=~/ap-target cargo test --locked --quiet` (2) passed. An npm notice interrupted PowerShell after the checks. Build and browser tests ran separately. `sha256sum ~/ap-target/wasm32v1-none/release/commitments.wasm` matched the reviewed artifact. Updated [the deployment guide](commitments.md) and checked the shell blocks with `bash -n`. `npm.cmd run dev` restarted on localhost port 3000. Home and sign-in returned HTTP 200. Live wallet signing and deployment await authorization.

## Phase 3C.5, 24 December 2026

Revalidated the Testnet passphrase, deployment receipt and ledger header 6416630, live owner(), stored owner, executable pin and SHA-256 of installed code. See [deployment record](commitments.md). `npm.cmd run db:dev` initially failed because of a stale PID file. Started the bundled `postgres.exe -D private/dev/data -h 127.0.0.1 -p 54821` directly. PostgreSQL completed crash recovery. Bound one verified organization using the guarded operator update and protected server environment. Verified readback with the application validator. Rejected a mismatched contract and Wasm digest. No distributor is currently assigned. No membership changes, live campaigns, signatures, payments, submissions or redeployment. Independent human configuration review remains advisable.

Updated Testnet status API, dashboard, translations, signing preflight and domain regressions. `node pilot/test.cjs` passed. Fixed binding type and route scope errors during development. `npm.cmd run check` passed (44 plus two vectors), `npm.cmd run test:db` passed (14), WSL `CARGO_TARGET_DIR=~/ap-target cargo test --locked --quiet` passed (2), `npm.cmd run build` passed and `$env:TEST_CHROME='1'; npm.cmd run test:e2e` passed (5, isolated database). `npm.cmd run dev` on localhost:3000 returned 200 for home and 401 for unauthenticated Testnet status. Live campaign signing and confirmation remain untested. Submission stays disabled.

## 24 December 2026 — Approval simulation diagnostics

The generic HTTP 503 occurred after successful RPC simulation during the assembled envelope fee check. Authorization, MFA freshness at inspection, wallet proof, deployed instance, configuration and frozen bytes matched. No attempts were present. The read-only replay returned only feeLimit, 68,878,241 stroops and the unchanged 1,000,000-stroop limit. No live reservation, signing, submission or campaign modification. Added localized safe diagnostics and tests at the cap, one stroop over and a high fee. See docs/commitments.md.

`node pilot/test.cjs` and type checks passed. `npm.cmd run check` flagged a semantic accessibility lint issue, corrected with a polite live region. `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd test` (44 plus two vectors), `npm.cmd run test:db` (14), `npm.cmd run build`, and `$env:TEST_CHROME='1'; npm.cmd run test:e2e` (5) passed. Localhost returned 200 and the protected endpoint returned 401 without authentication.

## Testnet fee investigation, 24 December 2026

Read-only `simulateTransaction` at 6418656 returned 68,904,037 resource stroops, 530,530 instructions, two read-only entries, zero disk bytes and one 156-byte write. Separate maximum TTL simulations at 6418669 quoted 67,985,103 for code and 471,951 for instance. At 6418670 a 241,920-ledger target for both quoted 2,828,487. These include independent transaction overhead. A temporary Wasm harness with mock authorization measured 1,215,646 memory bytes via `cargo test --offline --locked measure_cost -- --nocapture` after correcting harness output. No fee policy, deployment or ledger changes.

## Phase 3C.6, 24 December 2026

Scoped the 80,000,000-stroop limit to the reviewed Testnet contract and owner. Kept the 1,000,000 default and network rejection. Added explicit fee confirmation, sequence and expiry checks, wallet copy buttons, editable allocations, percentages, CSV downloads and nine-language guidance. Documented future retention requirements in commitments.md. Read-only campaign simulation returned 68,908,300 stroops and passed preflight with matching canonical bytes, digest and no reservations. No live signing, broadcast, deployment, trust changes or campaign writes.

`node pilot/test.cjs` passed. `npm.cmd run check` passed type checks and identified a clipboard accessibility lint issue. Corrected it and passed `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd test` (45 tests plus both vectors) and `npm.cmd run build`. Windows denied a random test port on `npm.cmd run test:db`. `node scripts/database.mjs test` passed all 14 on retry. `$env:TEST_CHROME='1'; node scripts/database.mjs test --http` passed 5, including sample import, manual editing, a one-stroop overrun, nine locales and six widths. Localhost returned 200 and both CSV downloads worked.

## Phase 3C.7, 24 December 2026

Enabled manual commitment submission for the pinned organization, Testnet instance, immutable owner and Wasm only. The server validates the held envelope, frozen digest, exact hash, identity, live account sequence, expiry, 8 XLM cap and empty receipt. Migration 006 commits a signer-scoped single-use claim and audit entry before the sole RPC write. Use Check ledger after submission or interruption. Only verified ledger evidence plus matching contract state changes the displayed campaign status to confirmed. No live signatures, submissions, payments or deployments during testing.

`node pilot/test.cjs`, `npm.cmd run check` (47 tests and two vectors) and `npm.cmd run build` passed. `node_modules\.bin\biome.cmd check --write apps/web/lib/approval.tsx` corrected import order after a standalone check flagged it. `npm.cmd run test:db` initially failed when Windows denied a random test port. Switched disposable clusters to OS-assigned ports. `node scripts/database.mjs test` passed 14 tests including concurrent claims. `npm.cmd run db:dev` applied and verified migration 006. Local GET / returned 200 and unauthenticated GET /api/v1/testnet returned 401. Read-only Testnet checks verified instance pins, ledger header hashing and the empty receipt response for a synthetic key. Live end-to-end confirmation still requires manual owner action.
`$env:TEST_CHROME='1'; node scripts/database.mjs test --http` passed all five HTTP and browser checks across nine locales and six widths.

### Phase 3C.7 expiry investigation

The reported attempt expired at 16:05:29 Lagos time on 24 December 2026. No dispatch claim was committed, so the application never reached sendTransaction. No logs identified why. Full-window Testnet lookup returned NOT_FOUND and the pinned read verified no receipt. Cleanup removed the old envelope. Read-only simulation of the unchanged frozen digest returned 68,949,587 resource stroops plus 100 inclusion stroops with the next account sequence. These values describe the new simulation only.

Restored undispatched signature review after reload via Check ledger. Added distinct submission states, safe diagnostics and bounded ledger checks. The expiry lock still requires full history and an empty receipt. `node pilot/test.cjs`, `npm.cmd run check` (48 tests and both vectors), `node scripts/database.mjs test` (14 tests) and `npm.cmd run db:dev` (migration 007) passed. No live signing, broadcast or campaign edits.

## Phase 3C.7 live confirmation verified, 24 December 2026

Read-only Testnet RPC and PostgreSQL checks confirmed [the commitment and frozen digest](commitments.md#verified-testnet-commitment-24-december-2026) at ledger 6420897. Net fee 5.9957538 test XLM. One authorized commitment, no transfers. Verified the receipt, owner, Wasm, audit record and duplicate controls. No live writes or replay. `node pilot/test.cjs` passed.

## Phase 3D · Live Testnet payment evidence

Implemented reviewer-only scans, migration 008, a restricted worker, resumable ledger and operation cursors, conservative coverage checks, evidence isolation, audit events, cancellation and a nine-language campaign panel. No reconciliation or payments. The frozen campaign, approval record, wallet settings and roles were left unchanged. A membership-only check found zero reviewers in Antipaying Labs. The pilot denies owner scans, so no private campaign scan was run. A reviewer must first join through the existing invitation flow.

A read-only public Testnet probe verified operation `27585303631962113` in ledger 6422704 through account history, transaction XDR and hash-linked ledger headers. A final run completed at that cutoff. This probe was unrelated to the private campaign and stored no payment observations. Public headers 6422703–6422705 are offline fixtures in tests/fixtures/scan-headers.json. The first recent-payments sample contained no direct payment, so the probe used the previously observed direct operation ID.

`node pilot/test.cjs` passed. Fixed a TypeScript union narrowing error in the campaign screen and formatted the new JSON fixture after the initial checks flagged them. `npm.cmd run check` passed both type checks, lint, formatting, 55 tests and two vectors. `npm.cmd run test:db` and `node scripts/database.mjs test` passed 15 tests. `npm.cmd run db:dev` verified migrations through 008. `npm.cmd run build` passed. `npm.cmd run worker` started the scanner. Local GET / returned 200 and unauthenticated GET /api/v1/testnet returned 401.
`$env:TEST_CHROME='1'; npm.cmd run test:e2e` passed all five suites. The scan panel was checked at six widths in English, German, Arabic and Hebrew. All nine scan translations passed the key coverage test.

### 2026-12-25 — Invitation acceptance

Reviewer and Distributor acceptance requires the invited account and an unused, unexpired code. Owner acceptance retains fresh MFA. Corrected generic MFA messaging for invitation errors in nine locales, trimmed pasted codes and blocked existing-member invitations within the authorized transaction. No live accounts or campaigns changed. Pending enrollment cleanup requires confirmed account identity.

Passed `node pilot/test.cjs`, `npm.cmd run check` (55 tests), `npm.cmd run build`, `npm.cmd run test:db` (15) and `npm.cmd run test:e2e` (3 HTTP tests including wrong account, reuse, existing member and Owner MFA).

### 2026-12-25 — Phase 3D.1 recipient readiness

Read-only PostgreSQL and Horizon Testnet checks with `node --input-type=module` matched all five obligations to the canonical bytes and digest for the commitment at ledger 6420897. Horizon reported ledger 6434041 and five account-specific 404 responses. `node pilot/test.cjs` passed. No funding requests made.

After separate authorization, reload the same confirmed revision and repeat digest, destination, amount and Testnet passphrase checks. Process one recipient at a time. Skip existing accounts. Only after a fresh confirmed missing account response, request Friendbot once using the frozen public address. Verify successful inclusion, matching destination, non-campaign effective source and account existence before proceeding. Stop on any mismatch or uncertain result and check history before considering another request. Never import activation as evidence. The scanner requires a payment operation from the frozen sender.

### 2026-12-25 — Authorized Testnet activation

`node private/recipient-check-3d1.mjs activate` (local only) revalidated the pinned schedule. First verification stopped on SDK byte formatting. Explicit hexadecimal conversion verified the existing first transaction without repeat funding. Five individual Friendbot account creations confirmed at ledgers 6434226, 6434233, 6434236, 6434239 and 6434242. Each balance was 10,000.0000000 test XLM. All five sources differed from the scheduled sender and no activation operation IDs appeared in organization evidence. PostgreSQL access was read-only.


### 2026-12-25 — Phase 3D.3
Local node private/demo-3d3.mjs checked the frozen digest, Testnet accounts and sequence. Initial aggregate p90 exceeded the demo guard. Rebuilt with the verified 100 stroop classic base fee per operation at 28% capacity. Decoded four unsigned payments totaling 870 test XLM. No signing, submission or database writes.

### 2026-12-25 — Phase 3E live reconciliation

Migration 009, the restricted scan worker and packages/db/src/snapshot.ts bind a stroops-v1 report to the complete job and operation IDs, frozen digest, confirmation transaction and ledger coverage. Added organization-scoped dashboard aggregates, comparison filters, expandable transaction evidence, nine languages and responsive RTL styling. The local worker backfilled two completed scans and both audit entries were verified. The latest provisional snapshot at ledger 6434511 reproduced 1,000 XLM approved, 870 sent, 820 credited, 180 outstanding, 50 excess and zero unlisted from four operations. G05 remains unpaid so far. Finality requires another complete scan covering the deadline. No changes to schedules, commitments or payment operations.

`node pilot/test.cjs` passed. `npm.cmd run test:db` initially exposed a concurrent unique-key collision. Added a post-lock recheck and reran `node scripts/database.mjs test` (15/15). Fixed the initial lint findings on effect dependencies and status markup. `npm.cmd run check` passed (55/55 and both independent vectors), `npm.cmd run db:dev` verified migrations 001–009 and `npm.cmd run build` passed. `TEST_CHROME=1 npm.cmd run test:e2e` passed 5/5 including isolated comparison expansion across six widths in English, Arabic, Hebrew and German. Updated worker running and localhost:3000 returned HTTP 200.

### 2026-12-25 — Phase 3F resumed and validated

Preserved the interrupted implementation. Read-only SHA-256 comparison verified 10/10 live migrations including 010_reports. No migration was outstanding, so no new backup or live migration was required on resume. A diagnostic query initially referenced status instead of state. Both scan jobs were complete. The existing read-only replay through ledger 6434511 reproduced four operations, 1000 approved, 870 sent, 820 credited (82%), 180 outstanding, 50 excess and zero unlisted XLM. Provisional only. No live report issued or shared during validation.

See docs/reports.md for private issuance, revocable 24-hour summary access, JSON replay, CSV, print-to-PDF and QR verification. Fixed stale verification state after fragment navigation and two formatting failures. Added QR decoding and nine-locale verification and comparison checks at 320, 375, 768, 1024, 1366 and 1440 px. Sharing, revocation, tenant isolation, export and tamper tests used disposable databases. Redacted summaries cannot establish payment completeness.

- `node pilot/test.cjs` passed. `npm.cmd run check` passed TypeScript, lint, formatting, 55/55 tests and 2/2 independent vectors.
- `npm.cmd run test:db` passed 15/15. `npm.cmd run build` passed. `$env:TEST_CHROME='1'; npm.cmd run test:e2e` passed 5/5 in Chrome.
- `npm.cmd run test:stellar` healthy at Testnet ledger 6437357. Ubuntu WSL in contracts/commitments with CARGO_TARGET_DIR=$HOME/ap-target ran `cargo test --offline --locked` 2/2.
- `npm.cmd audit` initially reported two high and two moderate findings. Scoped Axios 1.23.0 and semver 7.8.6 overrides required refreshing stale nested lockfile resolution after install and dedupe. `npm.cmd ls axios semver` passed and `npm.cmd audit` returned zero. jsQR 1.4.0 is test-only.
- Restarted `node --env-file=private/dev/scan.env apps/worker/run.mjs` and `node node_modules/next/dist/bin/next dev apps/web --webpack -H localhost -p 3000`. Worker ready, /verify HTTP 200, anonymous /reports rendered access denied without report records.

### 2026-12-26 — Phase 3F.1 direct audit PDFs

Implemented browser-local `pdf-lib` 1.17.1 export from the existing verified package. The financial engine, version 1 JSON, digest, database and permissions are unchanged. Private downloads label the active organization only when its ID matches. Local reopens display the sealed organization ID. Summaries omit the organization and campaign names. See `docs/reports.md` and `.env.example` for the HTTPS origin policy, local-only warnings and display limitations.

`node pilot/test.cjs`, `npm.cmd run check` (56/56 plus two independent vectors), `npm.cmd run test:db` (15/15), `npm.cmd run build`, `$env:TEST_CHROME='1'; npm.cmd run test:e2e` (5/5) and `npm.cmd audit` (zero findings) passed. Corrected a TypeScript narrowing error in the evidence header and a lint callback finding before the successful checks. The browser suite checks the authenticated display name, filename, PDF page count, absence of title metadata, QR, role restrictions, link revocation and CSV/JSON downloads. The reserved test origin is used only in the isolated suite.

Read-only validation used an in-memory projection of the latest Innovation Grants snapshot with temporary preview identity and blocked external requests. No report was issued or shared on the live database. `node private/ref-pdf.mjs ar he zh-CN es fr de ko ja en` produced two A4 pages per locale with 9/9 QR decodes matching the PDF annotation and expected digest. English text extraction confirmed 1000 / 870 / 820 / 180 / 50 XLM and 82% provisional. The preview harness initially raced hydration, reused the same page on language changes and compared the QR to a test query parameter. Corrected those checks and used the renderer’s matching canvas runtime. `node private/ref-summary.mjs en ar` verified single-page redacted output and QR links, with private identifiers absent from extracted English text. Temporary preview images were removed. These private local validation scripts are not production dependencies.

`node private/large-layout.mjs` exercised the PDF layout with 100 synthetic rows over eight pages. The initial blank harness lacked a document language. Setting the same language attribute used by the application resolved that setup failure. No synthetic ledger operations were added.

## Phase 3F.2 — Local verification usability

The /verify page accepts one JSON v1 package or PDF up to 32 MiB via keyboard, file picker or drop. File selection, removal, unsupported formats, accessible results and provisional versus final coverage are explained in all nine languages. JSON still passes the original text through strict parsing, financial checks and Testnet replay.

For PDF comparison, sign in to the issuing workspace, select the file, choose Find my reports and compare the matching report ID. The session-scoped report list requires Reviewer or Owner access. The existing report.open authorization controls private versus summary data. Only the authorized export is rendered again. Comparison uses every byte locally. The selected PDF, name and embedded links are never submitted or interpreted. A match proves equality to the regenerated workspace export only. Language, browser, organization display name, export version, site or a different sharing link can cause differences. A QR code or printed digest cannot establish PDF integrity.

`node pilot/test.cjs` passed. `npm.cmd run check` initially flagged an implicit type in JSON preflight. After typing that value, type checking, lint, formatting, 56 tests and two independent digest vectors passed. `npm.cmd run build` passed. `npm.cmd run test:db` passed 15/15 in isolation.
`$env:TEST_CHROME="1"; npm.cmd run test:e2e` passed 5/5 against disposable data, including original and appended-byte PDFs, request privacy, access restrictions, dropped CSV, modified JSON and six widths across nine locales. No live reports published or transactions initiated.

## Phase 4B.1 · 26 December 2026

Local baseline `f6838c3399054a84a97c3772d8b29c6023fa43dc`. Added authenticated logical backups, portable key escrow, an isolated restore drill and the reviewed Testnet checkpoint. See [recovery](recovery.md) and [verified results](production-readiness.md#phase-4b1-follow-up--26-december-2026). Recovery files are private and excluded. The real key still needs operator escrow. No external publication or network writes.

`npm.cmd run backup` passed. `npm.cmd run drill -- private/backups/<generated-uuid>.apbak` matched 25 tables, verified report integrity and recomputed two snapshots, then cleaned up. Synthetic Windows DPAPI export/import passed. A read-only `requireEpoch(epoch.contract)` call matched the reviewed Testnet checkpoint. `node pilot/test.cjs` passed with the SQLite experimental warning. Initial targeted Biome lint flagged throwing from cleanup. The guard now refuses unexpected paths and sets a failure code. `npm.cmd run check` passed 61 tests and both digest vectors plus types, lint and formatting. `npm.cmd run test:db` passed 15, `npm.cmd run build` passed and `$env:TEST_CHROME='1'; npm.cmd run test:e2e` passed 5. WSL initially timed out creating its VM. Retry in Ubuntu under `contracts/commitments` with `CARGO_TARGET_DIR=~/ap-target cargo test --locked --offline --quiet` passed 2 tests. Local checks do not constitute production authorization.

## Phase 4B.2 — 26 December 2026

Added migration 011, recovery fencing before provider mutation, scoped signature invalidation and a fresh-login generation check. Unfinished TOTP setup can be cancelled and restarted after password authentication. Verified factors remain protected. The approval page restores the original signer’s transaction state and countdown. Failed ledger entries require an empty contract read before releasing the retry lock. New messages cover all nine languages. See `recovery.md` before using the changed schema.

Validation used synthetic identities, mocked provider and Stellar responses, and disposable PostgreSQL clusters. `node pilot/test.cjs` passed. `npm.cmd run check` passed both TypeScript projects, lint, formatting, 64 tests and two digest vectors. `npm.cmd run test:db` and the final `node scripts/database.mjs test` passed 17 tests each. In Ubuntu WSL from `contracts/commitments`, `CARGO_TARGET_DIR=~/ap-target cargo test --locked --offline --quiet` passed 2 tests after two VM startup timeouts. The first Chrome run found a missing-cookie message regression. The corrected page distinguishes absent credentials from expired ones. No development migrations, provider emails, real signatures or broadcasts were performed.

Final `npm.cmd run build` passed. `$env:TEST_CHROME="1"; npm.cmd run test:e2e` passed 5/5, including the missing and expired session distinction, replacement enrollment using synthetic responses, six viewport widths, nine locales and RTL.

## Phase 4B.3 — 27 December 2026

Applied 011 and 012 to local PostgreSQL using `node private/migrate43.mjs 11` and `node private/migrate43.mjs 12` with transactional migration checksums and comparisons of all pre-existing columns. These local verification helpers are outside the repository. Use `npm.cmd run db:migrate` with the provisioned migration role for other installations. `npm.cmd run backup` authenticated three encrypted archives. `node scripts/database.mjs test --drill private/backups/<archive>.apbak` restored the final archive into a disposable cluster and verified all 25 tables and RLS. Replaced the idle local worker after confirming no queued or unfinished work. `npm.cmd run worker:health` passed. Source reservation, proof requirements, recovery paths and remaining staging requirements are recorded in `production-readiness.md` and `recovery.md`.

`node pilot/test.cjs` passed. An expanded test initially redeclared a variable and lint flagged template strings and status markup. Fixed the test and used semantic output. `npm.cmd run check` passed type checks, lint, formatting, 64 tests and two independent vectors. `npm.cmd run test:db` passed 18 tests and `node scripts/database.mjs test` repeated 18/18 with independent connections and provider retry exhaustion. `node_modules\.bin\biome.cmd lint apps/worker/run.mjs` passed. `$env:TEST_CHROME="1"; npm.cmd run test:e2e` passed 5/5 on the first build. The status element changed to semantic output afterward and `npm.cmd run build` passed again. Ubuntu WSL `CARGO_TARGET_DIR=~/ap-target cargo test --locked --offline --quiet` passed 2/2 from `contracts/commitments`. No external identity testing or blockchain writes.

## Phase 4B.4 · Administration, review and accessibility

The owner manages organization name and type, invitations and membership under Team. Creating an invitation produces a private, single-use code for manual delivery. It expires after 48 hours. Cancel an active invitation before replacing it. A pending invitation for the same address in the same organization blocks duplicates. The database retains the last-owner and recent MFA checks. The team screen also removes impossible last-owner actions. Activity supports campaign name, actor or record ID search, event type and UTC day, with 50 events per page and links for campaign records.

Account settings expose the verified email read-only, editable display name, browser language preference, authentication state, organization wallet controls and session list. Password changes use the existing email recovery flow with the enrolled factor when required. Unfinished authenticator setup can be cancelled through enrollment. Ending another local session requires fresh MFA. Session handles cannot authenticate requests. Provider sessions and trusted contract keys remain outside these controls.

Owners and reviewers can open `/exceptions` from Workspace. The queue uses the latest calculated snapshot per campaign. A reviewer can record open, investigating or reviewed status with a permanent internal note on an actual discrepant destination. The latest writer identifies who handled that snapshot entry. Prior notes remain in campaign history across rescans. Status never changes amounts or coverage. Rescan to evaluate new evidence. Distributors cannot read the notes. Neither notes nor review states enter report exports.

Migration 013 followed an authenticated encrypted backup. The migration guard verified all 13 checksums and compared every original column across 25 tables before commit. The first browser run exposed a missing organization-field check on note creation. The handler now checks the submitted organization against the session selection before invoking tenant-scoped SQL. Tests exercise the stale-tab case alongside role and export checks.

Validation on 27 December 2026 passed `npm.cmd run backup`, `node private/migrate43.mjs 13` (local guarded migration), `node pilot/test.cjs`, `cargo test --locked --offline --quiet` in Ubuntu WSL (2), `npm.cmd run check` (64 tests and two independent vectors), `npm.cmd run test:db` (19), `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run format:check` and `$env:TEST_CHROME='1'; npm.cmd run test:e2e` (5). CSS formatting and the stale-tab assertion failed on earlier runs and passed after correction. Local test fixtures only. No external delivery, publication or blockchain writes.

## Phase 4C.1 | 27 December 2026

Applied the navy, teal and mint color system to public, account, organization, campaign, wallet, reconciliation, verification and report interfaces, the existing logo and favicon, and new PDF downloads. Retained the previous renderer for byte comparison. A synthetic summary matched the prior commit byte for byte in legacy mode and differed in current mode. Inspected both rendered pages of a new synthetic report. No authentication, financial, database or contract changes.

`node pilot/test.cjs` passed. `npm.cmd run check` passed 64 tests and two independent digest vectors after removing a stylesheet encoding marker and using a motion preference query. `npm.cmd run test:db` passed 19 disposable database tests. Ubuntu WSL startup timed out initially. Retrying `cargo test --locked --offline --quiet` passed both contract tests. `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd run build` and `$env:TEST_CHROME='1'; npm.cmd run test:e2e` passed on the final revision (5 HTTP and browser suites). Automated axe checks reported no violations on tested screens. Chrome covered all nine languages including RTL at 320, 375, 768, 1024, 1366 and 1440 pixels. Automated checks do not certify WCAG compliance or replace assistive technology testing.

The browser suite saves 23 English full-page captures each in `private/phase-4c1/desktop` and `private/phase-4c1/mobile` using disposable fixtures. The second pass corrected sticky header positions in captures. Localhost returned HTTP 200 and computed navy text, teal buttons and zero transition duration in reduced motion mode. All 18 local email templates retained one OTP placeholder and fit 320px with a sample code in Chrome. Manual Supabase installation and mail-client testing remain outstanding. See `docs/email/README.md`. No publication, deployment, delivery or ledger writes.

## Phase 4C.2 | 27 December 2026

Reviewed 18 signup and recovery templates in nine languages. `node private/preview42.mjs` generated an offline sample gallery at `private/phase-4c2/index.html`. All 72 Chrome checks passed at 320, 375, 768 and 1440 pixels, including RTL direction and left-to-right sample codes. Each source contains the seven approved colors and one Supabase OTP placeholder. No live email or inbox test. Classic Outlook may change spacing. The app does not pass a locale to signup or recovery. Automatic language selection would require storing a preferred locale and branching in each Supabase template with a fallback. Brevo handles SMTP delivery. No external changes.

## Automatic OTP email localization

Registration supplies the selected locale to Supabase. Preference changes sync on the next successful login with any required MFA. Recovery uses stored metadata. See `docs/email/README.md` for installation and rollback. No dashboard changes, email delivery or deployment.

`npm.cmd run check` passed type checks, lint, formatting, 66 tests and two independent vectors. `node pilot/test.cjs` passed. `go test -v tests/email_test.go` passed 30 local rendering cases using a checksum-verified portable Go toolchain. `node private/check-locales.mjs` passed 72 offline Chrome checks of the rendered outputs. Signup and recovery measured 3,749 and 3,679 UTF-8 bytes. Hosted acceptance and live delivery remain untested.

## Phase 4D.2 | Supervised free Testnet demonstration

See [the zero-cost runbook](zero-cost-demo.md). Added operator-only bounded scan and snapshot processing, remote direct TLS and restricted login checks, rollback rehearsal and migration history checks, smaller Vercel pools, an explicit Node API duration, validated HTTPS verification origins and a localized progress refresh after inactivity. The original trust, signature encryption, RLS, scan completeness and approval rules remain in place. No new migration. No external provisioning, database connection to a managed service, deployment or data transfer.

Local validation passed on 27 December 2026. `node pilot/test.cjs`, `npm.cmd run check` (68 tests, two independent vectors, type checks, lint and formatting), `npm.cmd run test:db` with TEST_OPENSSL pointing at Git for Windows OpenSSL (20 tests, including direct TLS on all three restricted logins and rejection of BYPASSRLS), `npm.cmd run build` with VERCEL=1 and synthetic HTTPS origins and `npm.cmd run test:e2e` with TEST_CHROME=1 (five HTTP and Chrome suites). The disposable runner rolled back and then applied 13 migrations. The initial lint check flagged the polling effect dependencies. The final check passed with the dependency rationale documented. `go test tests/email_test.go` passed for the preceding localization baseline. Managed certificates, privileges, provider commit hooks, actual hosting eligibility, end-to-end hosted recovery, SMTP delivery and service quotas still require authorized verification. No always-on processing is implied.

## Phase 4D.3 · Guest and judge workspace · 27 December 2026

Open `/demo/workspace` from the homepage or `/demo`. The default tour moves from the archived dashboard through a sample distributor draft, owner preview, simulated approval, reviewer comparison, local report check and team exercise. Explore freely uses the same state. Reset or reload clears guest work. Only the language cookie is read by the page. All role changes, edits and comparisons stay in component memory. The CSV exercise accepts the downloadable three-column format, unquoted UTF-8, at most 25 recipients and 16 KiB. It checks wallet checksums, duplicate IDs and destinations and exact allocation. Use synthetic data only.

The Innovation Grants archive was projected locally from a complete scan and frozen schedule in a read-only transaction. The canonical digest matched the stored digest and the domain engine matched the stored totals. Only public commitment references, ledger boundaries, deadline, ordered amounts and four successful native operation references with numeric recipient indexes were retained. No account addresses, names, emails, internal IDs, salts or source files are included. Public transaction links can reveal public ledger accounts. Keep this dataset local pending publication approval.

Ledger 6420897 excluded through 6434511 inclusive on Testnet. Provisional totals in XLM were 1000 scheduled, 870 sent, 820 credited (82%), 180 outstanding, 50 excess and zero unlisted. Independent per-index integer summation reproduced these results. Alias addresses come from public fixtures and cannot reproduce the original commitment. This is archived evidence through the cutoff. A reset can invalidate explorer links. The editable simulation replays the four amounts against example destinations, so other wallets can produce unlisted results. Its DEMO-ONLY JSON is compared byte for byte with a fresh calculation against the locked draft. It has no chain attestation and cannot replace independent verification at `/verify`.

`node pilot/test.cjs`, `npm.cmd run check` (68 tests and two vectors), `npm.cmd run test:db` (20 tests), and `npm.cmd run build` passed. Initial lint findings on table semantics and status output were fixed. A 320px browser failure uncovered overlapping recipient disclosures due to fixed table layout. The table now scrolls within a keyboard-accessible region. The CSV error assertion was scoped to exclude the Next.js announcer. The guest Chrome suite passed locally across six widths and all nine locale selections. A separate 375px guided run reached team management. README.md still opens with a Phase 2 description despite later instructions. JUDGES.md is absent. Both are deferred to documentation work.

With TEST_CHROME=1, `npm.cmd run test:e2e` passed all six HTTP and browser suites, including automated accessibility checks. All 63 combinations of seven walkthrough states and nine languages passed additional 320px overflow and guest-key checks. No external publication or transaction was performed.

## Phase 4D.4 · Public homepage · 27 December 2026

The homepage uses the guest archive and the existing integer engine to derive its preview, award comparisons, role examples and Innovation Grants case. It shows historical provisional evidence through the 25 December cutoff, with public Testnet transaction and contract links. Explorer availability depends on retained network history. Nothing on the page initiates transfers, wallet access or live verification. The primary paths are `/demo/workspace` and `/verify`. The separate `/demo` simulation remains available from the footer. No verified public contact destination was found, so the footer uses existing resources only.

Added localized explanations, keyboard-operated role and discrepancy tabs, six original workflow symbols, financial graphics, report verification instructions and privacy guidance. All 44 new message entries cover nine locales. Heading transitions respect reduced motion. No dependency, authenticated workflow, archive, financial calculation, README or judge guide changes.

Validation commands were `node pilot/test.cjs`, `npm.cmd run check`, `npm.cmd run build` and `npm.cmd run test:e2e` with `TEST_CHROME=1`. The pilot, 68 regression tests, both independent vectors, production build and six HTTP and Chrome suites passed. Automated accessibility and responsive tests cover 320, 375, 768, 1024, 1366 and 1440 pixels. Additional local Chrome checks covered 19 controls per language at 320px, RTL arrow keys and reduced motion. The initial mobile probe timed out before hydration and passed after waiting for interactivity. Removed redundant menu handlers flagged by lint, corrected a reused email label on the sent metric and adjusted mobile column widths after screenshot inspection. Local full-page captures belong in `private/phase-4d4/` and are excluded from Git. Automated checks do not constitute a WCAG certification.

## Phase 4D.5 — Repository and judge documentation

Added the README, judge walkthrough, seven sanitized public-demo and disposable-fixture captures, and a post-hosting checklist. Read-only comparison of the repository archive with the completed scan confirmed the contract and transaction references and all four operations. Replaying the provisional case credited 820 of 1,000 XLM. Historical explorer availability depends on Testnet retention.

`node pilot/test.cjs` and `npm.cmd run check` passed (68 regression tests and two independent hash vectors). Local documentation checks covered 92 references, 20 script names, three rendered Mermaid diagrams, public route responses and PNG metadata. The guest Sent caption issue remains documented for follow-up. No application or deployment changes.

## Phase 4D.6 — Guest financial caption

The guest Sent tile now uses `sentX` instead of the authentication notice `sent`. The guest browser test asserts the localized caption next to 870 XLM in all nine languages. The homepage, sample, dashboard, comparison, report and PDF review found no equivalent collision. Calculations and evidence are unchanged.

`node pilot/test.cjs`, `npm.cmd run check` (68 tests and two vectors), `npm.cmd run build` and `$env:TEST_CHROME='1'; npm.cmd run test:e2e` (6 tests) passed. Local Chrome checks covered 14 internal destinations and anchors, Exit demo, and 19 homepage controls per locale. External explorer availability was outside this check.

## Phase 4D.7 — Local release documentation validation

Retained the contributor MIT notice and expanded guides. Aligned license metadata in all ten private manifests and the lockfile without dependency changes. Clarified conditional GitHub reporting, automatic guest perspective changes, team navigation and exact-text comparison.

`node pilot/test.cjs`, `npm.cmd run check` (68 tests and two vectors) and `npm.cmd run build` passed. Local validation checked 116 guide references, 20 script names, seven PNGs and three Mermaid renders. The Chrome guest walkthrough passed after replacing a network-idle timeout with a control readiness check. Read-only replay matched the four archived payments and 82% credit. Screening covered tracked and pending files. External Testnet retention and legal ownership were not independently established. Managed roles, TLS, migration rehearsal and recovery remain staging gates.

## Phase 4E.5 — Staging preparation stopped, 28 December 2026

`npm.cmd run backup` produced a fresh authenticated archive. `npm.cmd run drill -- private/backups/<archive>.apbak` passed on an isolated local PostgreSQL cluster, including exact restoration and RLS checks. `node pilot/test.cjs` and `npm.cmd run check` passed (68 tests, two vectors, types, lint and formatting).

Direct staging TLS 1.3, certificate, hostname and SCRAM-PLUS checks passed. The two restricted SQL logins passed pre-commit permission checks but their transaction failed at COMMIT with XX000. The client supplied SCRAM verifiers. [Neon role guidance](https://neon.com/docs/manage/roles) documents this failure for pre-hashed passwords. Fresh read-only inspection found neither login, no scanner role, no application schema and no migration table. Unused candidate credentials must not be reused. Never place final passwords in SQL text or query history.

Static review of 001–013 found no explicit transaction boundaries, concurrent indexes or external calls. Check rollback of schema grants and owner default ACLs (001), dynamic function paths (002), role creation (008) and the unique sender index (012). No staging migration ran. Before proceeding, authorize provider-supported secure role provisioning with fresh credentials and separately verified minimal privileges. Rehearse in one rollback-only staging transaction, inspect all catalog controls and checksums, then independently check cleanup. Persistent migration remains blocked.

## Phase 4E.5E — Restricted login diagnostic

The previous rehearsal helper compared URL.host strings before connecting. The admin URL omitted the default PostgreSQL port while both restricted URLs included it. A generic assertion erased the failing check. Offline comparisons confirmed identical pinned DNS, effective port 5432, database and TLS settings. Exactly one temporary ap_app login succeeded with TLS 1.3, verified hostname, SCRAM-SHA-256-PLUS, expected identity and row security on. NOLOGIN was restored immediately. Independent read-only inspection confirmed both roles restricted and disabled. ap_identity authentication remains untested. No credential files changed or migrations ran. Pending review of effective-port comparison in the rehearsal guard.

## Phase 4E.5F — Neon staging rollback rehearsal passed, 28 December 2026

The protected helper previously rejected an explicit default port when the administrative URL omitted it. Both its preflight and connection path now call `scripts/staging-endpoint.mjs` with the independent staging pin. The guard compares normalized DNS, requires effective port 5432, matches the case-sensitive database and rejects pooling or TLS parameter overrides. Diagnostics report the stage, category and SQLSTATE when applicable. The helper stays in ignored operator storage. Its migration session has only a rollback path, separate from temporary LOGIN changes. Both runtime roles return to NOLOGIN after success or failure.

- `node pilot/test.cjs` passed. `npm.cmd run check` passed type checks, lint, formatting, 73/73 tests (including five endpoint tests) and both independent hash vectors. `npm.cmd run test:db` with `TEST_OPENSSL` passed 20/20 tests on disposable local PostgreSQL. No skips.
- The direct PostgreSQL 18 staging endpoint passed preflight. Separate ap_app and ap_identity sessions authenticated with TLS 1.3, certificate and hostname checks, SCRAM-SHA-256-PLUS, expected session identities, row security and restricted permissions. No credentials changed.
- All 13 migration files matched HEAD. All ran in one transaction. All 13 SHA-256 history values matched. Migration 008 created ap_scan as NOLOGIN. Catalog inspection found 25 tables, 22 RLS-enabled tables, 26 policies, 11 enabled application triggers, 240 validated constraints, 60 valid indexes and 45 security-definer functions passing owner, search path and PUBLIC execution checks. Representative role grants and financial write restrictions passed.
- After ROLLBACK and restoring NOLOGIN, an independent read-only session verified no ap schema, public.ap_migrations or ap_scan, unchanged default ACLs and both restricted roles disabled. No application data was copied.

This verifies DDL and catalog structure. Separate-session tenant isolation, financial trigger behavior, scanner permissions and provider commit behavior on Neon still need authorized persistent staging and synthetic data. Persistent migration remains unauthorized.

## Phase 4E.6 — Stopped during staging preflight

The previous authenticated backup matched its recorded SHA-256, decrypted successfully and matched all 25 local table payloads, migration manifest and recovery configuration in a repeatable-read snapshot. No new archive was needed. `npm.cmd run drill -- private/backups/<archive>.apbak` passed in isolation. `node pilot/test.cjs`, `npm.cmd run check` (73/73 and both vectors) and `npm.cmd run test:db` with TEST_OPENSSL (20/20) passed.

All 13 inputs matched 71b6a48. The staging-only preflight stopped before a verified connection was reported. The sanitized result did not distinguish a client guard from a connection failure. No catalog query, migration, commit, LOGIN change or retry was issued by the staging helper. Current remote state remains unconfirmed. Diagnose with a separately authorized read-only preflight before proceeding. The Phase 4E.5F counts remain rehearsal evidence only.

## Phase 4E.6 completed on 28 December 2026

This supersedes the preflight stop above. The authenticated archive still matched all 25 local tables, manifest and trust configuration. The successful isolated drill remained applicable. The private operator helper now distinguishes DNS, TCP, TLS and SCRAM stages and allows bounded transient connection retries before SQL only. The earlier diagnostic discarded the error category. DNS took 3.8 seconds on the next successful preflight. Neither a cold start nor a specific earlier timeout cause was established.

`node private/neon-rotated/persist46.mjs preflight` passed. `node private/neon-rotated/persist46.mjs apply` verified clean staging, committed migrations 001 through 013 exactly once and independently verified the [committed baseline](migrations.md). All connections succeeded on the first attempt. All runtime roles remain NOLOGIN. No data was copied. No credentials changed. Neon behavioral tests remain subject to separate authorization.

`node pilot/test.cjs` passed. `npm.cmd run check` passed type checks, lint, formatting, 73/73 tests and two independent vectors. `npm.cmd run test:db` with TEST_OPENSSL passed 20/20 disposable database tests. No skips.

## Repository attribution and guest access

The README and judges’ guide now link to the hosted guest walkthrough and verifier while retaining the local development path. Hosted authenticated workspaces await activation. The README credits Mujeeb Adewale for product design and development and identifies OpenAI Codex as the AI assistant. The original 14 commits retain their local placeholder authorship. Future commits in this checkout use the repository owner’s GitHub noreply identity.

## Hosted authentication preparation

Verified all 13 staging checksums, 25 empty tables, direct TLS 1.3 and SCRAM-PLUS. Initialized the existing scanner with a disposable first password under NOLOGIN. An independently checked rollback-only Neon test exercised synthetic owner MFA, tenant membership, expiry, unknown report access, invalid campaign transitions and stroop constraints. All 25 tables remained empty. Administrator function checks do not establish runtime RLS behavior.

The Supabase settings endpoint confirmed email signup enabled and automatic confirmation disabled. The Testnet checkpoint, contract owner and Wasm matched during the read-only check. No staging organization is bound. `node pilot/test.cjs`, `npm.cmd run check` (73/73 and both vectors), `npm.cmd run test:db` (20/20), `npm.cmd run build` (Node 22.14.0, Webpack) and `npm.cmd run test:e2e` (3/3 HTTP, 6/6 with TEST_CHROME including HTTP) passed. See the [hosted activation checklist](hosted-activation.md) for the remaining rotation, runtime sessions, provider settings, promotion and live acceptance checks.

## Staging runtime activation attempt

On 28 December 2026 the pinned staging endpoint rejected ap_app and ap_scan during SCRAM with SQLSTATE 28P01. The app failure persisted after a committed LOGIN readback, a propagation wait and separate minimal connection test. Local encoding, target, expiry and CONNECT checks passed. The provider-side cause remains unknown. The isolated ap_identity session passed TLS and SCRAM-PLUS, runtime privilege checks, synthetic user and session creation and denial of campaign reads, scanner claims and direct session deletion. The synthetic transaction was rolled back. All three logins were disabled again. Independent inspection confirmed zero remaining runtime connections, 25 empty tables and all 13 checksums. Application RLS and live worker behavior remain pending. The protected replacement prompt passed offline validation. Do not install the existing web settings until the rejected credentials are replaced and retested. No deployment or data transfer occurred.

## Staging runtime activation completed

This supersedes the previous rejected-credential state. The replacement application and scanner credentials were checked independently of the active configuration. The unchanged identity role also authenticated. All three roles are LOGIN on pinned staging. The prior web file matched the superseded application credential. No conflicting process overrides or mapping error were found. Only DATABASE_URL changed in the protected web file. The nine other entries, including the approval encryption key, were compared for exact equality. Independent post-promotion TLS 1.3 and SCRAM-PLUS sessions passed with the active files.

Live rollback-only checks passed for forged tenant access, RLS, financial write restrictions, unknown report links, synthetic identity and session creation, scanner privileges and empty claims. The compiled Store rejected invalid sessions twice and cleared tenant context. The compiled scan and snapshot steps exited idle. Final inspection verified all 13 checksums, 25 empty tables and zero connected runtime clients. `node pilot/test.cjs`, the compiled `node --test` regression suite (73/73), `node scripts/vector.mjs` and `npm.cmd run test:db` with TEST_OPENSSL (20/20 on disposable PostgreSQL) passed. Full populated cross-tenant and interrupted job scenarios used the disposable database. Hosted provider flows and deployment remain pending. See the [activation checklist](hosted-activation.md).

### Controlled workspace transfer readiness — 2026-12-28

Read-only repeatable-read snapshots of local PostgreSQL 17 and pinned staging PostgreSQL 18 matched all 13 repository checksums. Both encrypted logical application backups passed independent decryption, tamper rejection and exact 25-table restoration. No provider accounts, infrastructure roles or provider settings are backed up by this format. The isolated merge preserved hosted identity fields and operational rows, checked each membership under RLS, reproduced canonical bytes and both financial snapshots and verified report integrity. Local session material, invitations, rate limits, signing payloads, challenges and link tokens stay out. Historical approvals and completed scans retain provenance. No hosted write or deployment occurred.

Before transfer, confirm all provider identity pairs and independently check the active hosted key provenance. Require fresh authorization, quiesce writes and workers, repeat drift and backup checks and abort on new conflicts. Use a single locked transaction with reviewed historical import handling, then verify independently before enabling the protected trust map. Do not reuse the disposable restore runner against hosting. Historical Testnet records alone do not attest current chain availability.

Local checks ran with `node pilot/test.cjs`, `npm.cmd test` (73 passed), `node private/neon-rotated/migration-read.mjs` and `node private/neon-rotated/portable-test.mjs test --drill pair`. The last two are protected operator helpers, excluded from source control. Initial staging DNS lookup failed and the next verified connection succeeded.

Operator confirmed all three Supabase identity pairs. Read-only continuity checks found zero held approval payloads and zero nonterminal approvals in both databases. No table drift from the rehearsal backups. The protected hosting key matches the staging archive's configuration copy. Production deployment metadata lists a production-only sensitive setting, whose runtime bytes remain unverified. Only the reapplication preflight ran. No environment or deployment changes.

### Authorized workspace transfer — 2026-12-28

The pinned staging import committed once after exclusive table locks, fresh encrypted backup checks and exact precommit comparisons. Only the four approved historical triggers were temporarily suspended. All 11 trigger definitions and modes matched before commit. The existing hosted identity and authentication state were preserved. Source operational credentials and invitations were excluded. Fresh independent readback verified the original schedule bytes, immutable evidence, both financial snapshots, private report and audit history. Three memberships resolved correctly and denied unrelated tenant contexts using rolled-back test sessions. Separate runtime connections passed access checks. The administrator lacked SET ROLE for ap_app, so the direct restricted app test checked invalid-session denial separately. The live Testnet receipt and deployment pins matched before and after import. Hosted trust activation and browser acceptance remain manual.

Operator commands included `node pilot/test.cjs` and, under the private neon-rotated directory from the repository root, `node private/neon-rotated/continuity-read.mjs`, `node private/neon-rotated/refresh-safe.mjs`, `node private/neon-rotated/precheck.mjs`, `node private/neon-rotated/check-live.mjs` and `node private/neon-rotated/transfer-once.mjs inspect`. The write invocation was single-use. Do not repeat it or rerun empty-staging initialization.

## Hosted Testnet acceptance and supervised worker — 28 December 2026

The operator confirmed hosted MFA, the original workspace and team, wallet verification, contract, confirmed commitment, 82% reconciliation and private report access. The [deployment runbook](hosted-activation.md) records the active web and worker settings by name. Guest access remains available without a login. Signed-out checks reached all six public pages and received HTTP 401 on the protected network API.

The protected operator launcher loads the dedicated scanner configuration and the approved post-transfer trust settings. Its default check authenticates the restricted scanner and reads queue health without claiming work. Testnet epoch, owner, Wasm and database trust matched. At inspection there were no queued or running scans, missing snapshots for completed jobs, expired leases, quarantined snapshots or recent incomplete scans. No scan was requested or processed. The runner is supervised and idle between explicitly authorized batches. No always-on worker or public cron endpoint is configured.

Local validation included `node pilot/test.cjs`, `npm run check` (73 tests), `npm run test:db` (20 tests), `npm run test:e2e` (3 isolated HTTP tests), `npm audit --audit-level=high` and `npm run build`. The release review covered historical Git objects, current files, links, screenshots and protected-file exclusions. Repository visibility remains a separate decision.

## Homepage copy — 29 December 2026

Preserved the updated README and aligned the homepage, localized metadata and judges’ guide with “Proof Behind Every Promise”. Refreshed only the homepage screenshot. The pilot baseline, `npm run check` (73 tests) and `npm run build` passed. Chrome verified the headline, supporting description, title, description metadata and horizontal fit across nine locales at 320, 375, 768, 1024, 1366 and 1440 pixels. The English homepage passed the automated accessibility check. No styles or financial workflows changed.
