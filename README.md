<img src="apps/web/app/icon.svg" alt="Antipaying logo" width="72" height="72">

# Antipaying

[![Guest demo](https://img.shields.io/badge/Demo-Guest_access-086D68)](https://antipaying.vercel.app/demo/workspace) [![Stellar Testnet](https://img.shields.io/badge/Stellar-Testnet-122C40)](#why-stellar-and-soroban) [![MIT license](https://img.shields.io/badge/License-MIT-086D68)](LICENSE)

**Every payout accounted for.**

**[Live application](https://antipaying.vercel.app) · [Guest workspace](https://antipaying.vercel.app/demo/workspace) · [Verify a report](https://antipaying.vercel.app/verify)**

[Sign in](https://antipaying.vercel.app/sign-in) to work with your organization on Stellar Testnet. Members can review approved schedules, inspect payment evidence and open authorized private reports. The public demo uses historical Testnet evidence and a separate editable simulation. It never opens a private workspace.

**Scans run under supervision.** A Reviewer can queue a request. An operator must start a separate worker batch before new evidence appears. The guest walkthrough needs no worker, account or wallet. See [hosted status and limits](docs/hosted-activation.md).

Antipaying checks whether each recipient received the XLM they were promised. An owner commits an approved schedule on Stellar Testnet. A reviewer can then discover payments from the ledger, reconcile them against that schedule and issue a report that another person can check independently.

**Stellar Testnet only.** Antipaying never holds campaign funds or sends payouts. The distributor pays outside the application.

[Judges’ two-minute guide](JUDGES.md) · [Run locally](#run-locally) · [Architecture](#architecture) · [Financial rules](#financial-rules) · [Verify a report](#verify-a-report) · [Operations](#operations) · [Contributors](#contributors-and-acknowledgements) · [Security](SECURITY.md) · [MIT](LICENSE)

![Homepage with the archived Innovation Grants reconciliation and three expandable recipient rows](docs/assets/homepage.png)

## Why the recipient matters

A grant administrator can check the total sent against a budget and still miss an unpaid award. In the [Innovation Grants case](JUDGES.md#innovation-grants), the distributor sent 870 of 1,000 test XLM. The remaining obligation was **180 XLM**, even though the difference between budget and sent was only 130. One wallet received 50 too much. That surplus belongs to a different payment history and cannot settle someone else’s award.

A spreadsheet captures intent. A transaction hash shows a transfer. Neither alone establishes whether the original allocation was honored. Antipaying binds the allocation to an owner-authorized receipt, discovers transfers independently of a sender-provided list, and retains the observation window behind each conclusion. This helps grant programs, hackathon organizers, nonprofits, community treasuries and independent reviewers explain exactly which amounts need investigation.

![Historical discrepancy showing 200 XLM approved for G03 and 120 XLM received](docs/assets/discrepancies.png)

## Try the guest workspace

Open the [guest workspace](https://antipaying.vercel.app/demo/workspace) or start the [local server](#run-locally) and visit the [local workspace](http://localhost:3000/demo/workspace). No registration, MFA, extension or funded account is needed for the walkthrough.

1. Inspect the dated Testnet archive. Expand a recipient and compare the transfer with the original award.
2. Select **New campaign**. Keep the sample or try the downloadable CSV and manual recipient controls. Choose **Save and preview**.
3. Review the allocation as Owner and select **Simulate approval**. The workspace switches to Reviewer automatically. Filter exceptions and generate a demo report. Edit a value and check it again.
4. Use **Explore freely** for individual screens and the **Team** tab for temporary members. In the guided tour, **Manage team** appears after report generation. Choose **Reset sample** to start over. Reloading clears local edits.

The archive uses aliases. The editable exercise replays amounts against sample wallets in this tab. Its JSON comparison cannot prove an on-chain approval. The separate [sample audit](https://antipaying.vercel.app/demo) uses ten synthetic awards and supports CSV comparison. Use [public verification](https://antipaying.vercel.app/verify) for an authorized report.

![Guest workspace with perspective selector, tour and independent exploration](docs/assets/guest-workspace.png)

## What each role can do

| Role | Responsibilities | Boundary |
| --- | --- | --- |
| Distributor | Prepare a campaign by CSV or manual entry, correct draft revisions, verify the dedicated source and freeze the schedule for review. Arrange external payments. | Cannot approve their own submission. Disconnecting a wallet does not release a frozen source. |
| Owner | Manage membership, invitations and organization settings. Review the frozen digest and fees. Authorize commitments and share or revoke report summaries. | Organization ownership alone cannot confer signing authority. The signer must match the independently enrolled trusted wallet. |
| Reviewer | Start and inspect scans, reconcile at a recorded cutoff, document exceptions and issue private audit reports. | Only the requesting Reviewer can cancel an active scan. Notes and case status cannot modify financial findings. |

The workspace shows draft-inclusive scheduled budgets separately from covered results, recent campaigns, activity, wallet status and role-specific actions. Account settings cover profile, language, password, MFA, sessions and wallet verification. Team administration protects the last owner and binds time-limited invitations to a verified email. The activity history supports search and filters.

<details>
<summary>See the authenticated dashboard, reconciliation and audit report</summary>

These screenshots come from disposable browser-test fixtures. The 100 XLM example is separate from Innovation Grants. An unavailable figure has no qualifying evidence yet.

![Synthetic owner dashboard with a scheduled budget and unavailable payment figures](docs/assets/dashboard.png)

![Synthetic provisional reconciliation with exact seven-place XLM amounts and an expanded partial payment](docs/assets/reconciliation.png)

![Summary of a disposable test audit report, with identifiers and QR code excluded](docs/assets/audit-report.png)

</details>

## Architecture

The web app uses Next.js 16, React 19 and strict TypeScript. Node.js runs the API, verifier and worker. PostgreSQL stores identity mappings, organization-scoped records, queued work and immutable observations. Supabase Auth handles email authentication and TOTP, with localized OTP mail via configured SMTP. The reference setup uses Brevo. Stellar SDK adapters, Freighter and a Rust Soroban contract provide the ledger boundary.

```mermaid
flowchart LR
  Guest[Guest browser] --> Demo[Local demo and redacted archive]
  User[Organization member] --> Web[Next.js UI and Node API]
  Web --> Auth[Supabase Auth]
  Auth --> Mail[SMTP delivery]
  Web --> DB[(PostgreSQL)]
  User --> Wallet[Freighter]
  Wallet -->|Manually signed approval| Web
  Web -->|Explicitly confirmed commitment| RPC[Stellar Testnet RPC]
  RPC --> Contract[Soroban receipts]
  Distributor[External distributor wallet] -->|Payments outside Antipaying| Ledger[Stellar Testnet ledger]
  Worker[Leased worker] <--> DB
  Worker --> Sources[Horizon and RPC reads]
  Sources --> Ledger
  Check[Browser or CLI verifier] --> Sources
  Check --> Engine[Pure reconciliation engine]
  Worker --> Engine
  Demo --> Engine
```

### Campaign lifecycle

```mermaid
flowchart LR
  Draft[Draft revision] --> Freeze[Frozen schedule]
  Freeze --> Review[Owner review]
  Review --> Signed[Manual signature]
  Signed --> Submit[Separate submit consent]
  Submit --> Confirmed{Receipt and ledger match?}
  Confirmed -->|Uncertain| Inspect[Inspect the reserved attempt]
  Inspect -->|Recheck| Confirmed
  Confirmed -->|Yes| Scan[Reviewer requests scan]
  Scan --> Coverage{Interval covered?}
  Coverage -->|No| Gap[Pending or incomplete]
  Gap -->|Resume or rescan| Scan
  Coverage -->|Yes| Snapshot[Immutable snapshot]
  Snapshot --> Report[Private report]
  Report -->|Owner consent| Share[Expiring summary link]
```

External distribution occurs after approval. Scanning does not trigger payments. Each new completed scan can yield a new snapshot. An earlier report keeps its own cutoff. A failed or expired approval needs the [recovery checks](docs/commitments.md) before a new attempt.

### Why Stellar and Soroban

Stellar provides the common record of successful payments, their operation sources, destinations, assets and ledger ordering. Soroban records **what was approved before those transfers**. An independent verifier can compare the original schedule with its receipt and search the same public history without trusting a dashboard flag or a handpicked set of transaction hashes.

1. **Validate.** The [CSV importer](packages/domain/src/csv.ts) accepts UTF-8 up to 100 KiB and 500 obligations with the exact header `obligation_id,destination,amount`. IDs and classic destinations must be unique. Checksum validation, positive decimal amounts, a future UTC deadline and exact agreement with the budget are required. The guest editor uses a smaller unquoted format of 25 rows and 16 KiB.
2. **Freeze.** The [v2 schedule](packages/domain/src/plan.ts) binds the Testnet passphrase, contract, owner, campaign UUID, distinct sender, native asset, deadline, total stroops, 32 random salt bytes encoded in lowercase hex and rows sorted by obligation ID. Each row binds ID, destination and amount in stroops. Monetary values are decimal strings. Parse raw JSON with `parsePlan` to reject duplicate keys. Preserve the original salt and bytes.
3. **Commit.** The digest is `SHA-256(UTF-8(JCS(plan)))` using RFC 8785 for this closed schema. The separate 32-byte campaign key is `SHA-256(UTF-8("antipaying:v2:" + campaignId))`. The [contract](contracts/commitments/src/lib.rs) checks the network, constructor-bound owner and `require_auth()`, rejects an existing key, stores the digest and ledger in persistent storage and emits `commit_v2`. The contract exposes `owner`, `read` and `retain`. It has no payout method. Recipient names, CSV contents and the full plan stay out of the commitment.
4. **Confirm.** The app checks independent trust pins, simulation freshness, envelope contents, fees, signature and ledger receipt. The [reviewed owner and contract](packages/stellar/src/envelope.ts) have an 8 test XLM ceiling. The fallback is 0.1 test XLM. These are limits, not estimated charges. Submission is separately restricted to the reviewed deployment and organization. Never retry an uncertain submission blindly.

A digest binds bytes, not the truth of the original allocation. Public transfers still reveal ledger addresses and amounts. Storage lifetime extension, archival and Testnet resets affect availability. See the [commitment and retention runbook](docs/commitments.md).

## Financial rules

The [scanner](packages/stellar/src/payments.ts) reads Testnet Horizon and RPC history. It checks network and ledger identity, successful transaction status, envelope and operation position, effective operation source, destination, asset, amount and timestamp. A transaction can contain multiple payments. Stable operation IDs identify observations. Identical repeats count once. Conflicting observations, unsupported outgoing activity and historical gaps prevent a complete verdict. Dedicated source reservations and allocation constraints block ambiguous reuse across campaigns.

The interval is **after the approval ledger through the cutoff ledger inclusive**. Coverage before the deadline is provisional. Finality requires coverage through the deadline, including boundary evidence where needed. A missing page, inaccessible provider or incompatible history cannot establish nonpayment.

The [domain engine](packages/domain/src/reconcile.ts) uses `bigint` throughout. **1 XLM = 10,000,000 stroops.** For each scheduled destination `i`, let `Aᵢ` be its award and `Rᵢ` the sum of eligible native payments to that wallet.

| Measure | Calculation |
| --- | --- |
| Budget | Σ Aᵢ |
| Credited | Σ min(Aᵢ, Rᵢ) |
| Outstanding | Σ max(Aᵢ − Rᵢ, 0) |
| Excess | Σ max(Rᵢ − Aᵢ, 0) |
| Unlisted | Sum of eligible native payments to destinations outside the schedule |
| Sent | Credited + excess + unlisted |
| Budget credited | 100 × credited ÷ budget |

Budget always equals credited plus outstanding for a complete observation window. Wrong assets are flagged separately and contribute no XLM. Failed transactions and unrelated senders do not count. Multiple qualifying transfers accumulate per recipient. Excess never moves between rows. Zero received is **unpaid so far** before the deadline and **missing** only under final coverage.

## Verify a report

![Independent verification page offering a shared link or local JSON and PDF selection](docs/assets/verification.png)

Open [Verify report](https://antipaying.vercel.app/verify) without a wallet or login to inspect a local JSON package. Shared-link lookup requires a configured report service. Supply an independently obtained report digest when possible. The local file stays in the browser. Public evidence queries go to Stellar. Evaluate integrity, commitment validity, evidence coverage and financial recalculation separately.

```mermaid
sequenceDiagram
  actor Reader
  participant V as Browser or CLI
  participant S as Testnet RPC and Horizon
  participant E as Domain engine
  Reader->>V: Authorized JSON and expected trust inputs
  V->>V: Check structure, seal and schedule digest
  V->>S: Check network, contract, owner and approval receipt
  S-->>V: Contract state and ledger identity
  V->>S: Discover transfers through the reported cutoff
  S-->>V: Operations and coverage or a gap
  alt Full schedule and available evidence
    V->>E: Recalculate recipient amounts
    E-->>V: Rows and totals
    V-->>Reader: Compare results and show provisional or final status
  else Redacted or unavailable history
    V-->>Reader: Explain which claims remain unverified
  end
```

- **Private JSON** supports full replay when the required history is available. The Owner signs the schedule commitment. The report itself carries no Owner signature. A correct report can show unpaid amounts.
- **Shared summaries** omit recipient detail. An Owner with recent MFA can share a bearer link for 24 hours or revoke it earlier. Revocation cannot erase downloaded copies. Anyone holding the link can see the summary. Small groups may still be identifiable.
- **PDF and CSV** support reading and analysis. PDF integrity uses an authenticated comparison with the issuing workspace’s original export. A printed digest or QR alone proves neither file integrity nor payment. A private QR opens the checker without granting access.

For independent CLI replay, build first. Replace the uppercase arguments below with independently trusted public values. The last digest is optional. Never substitute the guest archive or demo JSON for a private package.

```sh
npm run build
npm run verify -- report.json testnet CONTRACT_ID OWNER_ADDRESS WASM_SHA256 EXPECTED_REPORT_SHA256
```

Exit `0` means reproduced, possibly provisional. Exit `1` means invalid. Exit `2` includes insufficient evidence, unavailable history and invalid invocation. Read the individual checks in all cases. See [report formats and trust inputs](docs/reports.md) and the [verifier entry point](apps/verifier/run.mjs).

## Run locally

Use the repository root. The pinned baseline is Node.js 22.14.0 and npm 10.9.2. See [.nvmrc](.nvmrc), [package scripts and engine constraints](package.json) and the [lockfile](package-lock.json). Use a supported patched release within those constraints for hosting. In Windows PowerShell use `npm.cmd` if execution policy blocks `npm.ps1`.

### Public preview

```sh
node --version
npm --version
npm ci
npm run dev
```

Visit [localhost:3000](http://localhost:3000), the [local sample audit](http://localhost:3000/demo) or the [local verifier](http://localhost:3000/verify). The homepage, guest walkthrough, sample audit and verification form can render without database or provider credentials. Shared-link lookup needs the configured service. Live replay needs network access. Stop Next.js with Ctrl+C. Use `localhost` consistently for cookies and origin validation.

### Authenticated development

1. Provide PostgreSQL 17 binaries through `PG_BIN` pointing to the directory containing `initdb`, `pg_ctl` and `postgres`. Run as an unprivileged local OS user. Windows x64 developers can instead install the development binaries under the ignored tools directory.

   ```powershell
   npm.cmd install --prefix private/tools @embedded-postgres/windows-x64@17.12.0-beta.19 --save-exact --ignore-scripts --no-fund
   ```

2. On a new checkout run `npm run db:dev` **before** creating `apps/web/.env.local`. This initializes or starts a SCRAM-protected loopback cluster at `127.0.0.1:54821`, provisions restricted credentials and applies migrations. It preserves an existing web environment file. Back up existing data before an upgrade. Protect `private/dev` and use encrypted storage. Bootstrap alone does not encrypt the database.
3. Edit the ignored `apps/web/.env.local` in place. Retain the generated URLs. Follow [Supabase setup](docs/supabase-local.md) and [localized templates](docs/email/README.md). Enable confirmed email/password login and TOTP, use `http://localhost:3000` locally and preserve `{{ .Token }}` in both emails. `/auth/verify` accepts signup codes and `/reset` accepts recovery codes. SMTP secrets belong in Supabase. Restart Next.js after environment changes.
4. Run `npm run check` to compile the shared modules. In one terminal run `npm run dev`. Once approved Testnet trust settings are present, use a separate terminal for `npm run worker` and another for `npm run worker:health`. Recompile and restart the worker after shared code changes.
5. With authorized test accounts, register, verify email and enroll TOTP at `/enroll`. Create an organization at `/onboarding` with fresh MFA. Invite distinct users from `/team` and send the one-use codes privately. Invitations expire after 48 hours. Use `/campaigns/new` as Distributor. The [trust setup](docs/commitments.md) must precede real freezing or approval.

To stop the local cluster after stopping the worker and web app, use the corresponding PostgreSQL 17 `pg_ctl` binary. For the bundled Windows setup run this from the root.

```powershell
& .\private\tools\node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe -D .\private\dev\data -m fast stop
```

### Environment boundaries

See [.env.example](.env.example). The following shows the **shape** of a web environment. Replace placeholders privately. Do not overwrite the bootstrap output or copy credentials between process roles.

```dotenv
APP_ORIGIN=http://localhost:3000
DATABASE_URL=postgresql://ap_app:REPLACE@127.0.0.1:54821/antipaying_dev
IDENTITY_DATABASE_URL=postgresql://ap_identity:REPLACE@127.0.0.1:54821/antipaying_dev
SUPABASE_URL=https://PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=REPLACE
TRUST_PROXY=0
STELLAR_APPROVALS={}
APPROVAL_ENCRYPTION_KEY=REPLACE_WITH_64_LOWERCASE_HEX_CHARACTERS
```

| Scope | Configuration |
| --- | --- |
| Web | Use the publishable key only. No service-role key. `REPORT_ORIGIN` optionally overrides `APP_ORIGIN` for verification links. Hosted origins require stable HTTPS without a path or trailing slash. Keep proxy trust disabled unless the final proxy reliably replaces the client IP header. |
| Web and scanner | `STELLAR_APPROVALS` maps organization UUIDs to independently verified `owner`, `contract` and `wasm` values matching database trust. `{}` grants no authority. The only optional `STELLAR_RPC_URL` pin is `https://soroban-testnet.stellar.org`. |
| Approval service in web | Generate `APPROVAL_ENCRYPTION_KEY` from 32 independent random bytes. Escrow it securely. Changing it can make unresolved signed envelopes unrecoverable. Never use a wallet secret. |
| Scanner | `SCAN_DATABASE_URL` authenticates as `ap_scan`. Local scripts load `private/dev/scan.env`. Local continuous mode can read the web trust map. Batch and remote processes require explicit nonempty trust settings. |
| Migration owner | Supply `MIGRATION_URL` only in a separate release shell. Neither runtime should have schema administration rights. |

### Migrations and worker modes

[Versioned SQL](packages/db/migrations) runs with migration locking and checksum validation. Never edit an applied migration. For managed PostgreSQL, prepare restricted `ap_app` and `ap_identity` roles, a separate migration owner and a verified backup. Rehearse on disposable staging with `npm run db:rehearse`. This actually executes DDL then rolls back. Only after review, `npm run db:migrate` commits changes. Migration 008 creates `ap_scan` without login. Provision that login separately. With privileged credentials removed, validate all three runtime URLs together using `npm run db:access` in a temporary controlled shell. Use direct connections ending in `?sslmode=verify-full`. See the [step-by-step release procedure](docs/zero-cost-demo.md) before any managed operation.

| Mode | How work progresses |
| --- | --- |
| Continuous | `npm run worker` runs the local polling process. Durable leases, saved cursors, bounded retries and quarantine support interrupted jobs. The page can close while the process continues. |
| On demand | Build first. In a worker-only shell with `SCAN_DATABASE_URL` and matching `STELLAR_APPROVALS`, run `npm run worker:batch`. A run starts at most 12 scan/snapshot pairs and stops starting work after 90 seconds or when idle. An in-flight step can finish later. |

**No runner means no scan progress.** Refreshing the UI does not start a worker. Batch counts indicate claimed work. Check the actual job state, coverage and snapshot. Repeat supervised batches when eligible work remains, respecting retry delays and three-minute leases. Delayed, quarantined or incomplete jobs require inspection. Prevent overlapping scheduled starts. For always-on hosting, drain batches and supervise `node apps/worker/run.mjs` using the same restricted configuration and a writable private heartbeat directory.

## Repository map

| Location | Responsibility |
| --- | --- |
| [apps/web](apps/web) | Public and authenticated UI, server routes, report exports, wallet controls and guest archive |
| [apps/worker](apps/worker) · [apps/verifier](apps/verifier) | Scan and snapshot runner, standalone JSON replay |
| [apps/admin](apps/admin) | Reserved package, no separate operational staff console |
| [packages/domain](packages/domain/src) · [packages/stellar](packages/stellar/src) | CSV, canonicalization, integer accounting, wallet proofs, RPC, Horizon, envelopes and replay |
| [packages/db](packages/db) | PostgreSQL migrations, authorization, approval attempts, jobs, snapshots and reports |
| [packages/i18n](packages/i18n) · [packages/ui](packages/ui) | Locales, direction and shared design tokens. Web translations live in [apps/web/lib](apps/web/lib). |
| [contracts/commitments](contracts/commitments) | Soroban contract, tests and Cargo lockfile |
| [tests](tests) · [scripts](scripts) | Financial vectors, browser and database tests, local bootstrap, backup and operator utilities |
| [pilot](pilot) · [references](references) | Historical regression references. Do not host these as application services. |

The nine interface languages are English, Simplified Chinese, Spanish, Arabic, French, Hebrew, German, Korean and Japanese. Arabic and Hebrew use RTL layouts. Financial values and identifiers retain their reading order. Keyboard controls, reduced motion and automated axe checks support a WCAG 2.2 AA target. Manual assistive-technology and translation review remain release work.

## Testing

Run from the root after `npm ci`. The [offline workflow](.github/workflows) and [browser notes](tests/e2e/README.md) describe the test boundaries.

| Command | Scope and prerequisites |
| --- | --- |
| `node pilot/test.cjs` | Reference SQLite pilot with synthetic evidence. An experimental SQLite warning is expected. |
| `npm run check` | Type checks, lint, format check, Node regressions and two independent SHA-256 vectors. Mocked RPC tests require no wallet. |
| `npm run typecheck` · `npm run lint` · `npm run format:check` · `npm test` | Individual checks. `npm run format` writes files. |
| `npm run test:db` | Disposable PostgreSQL integration tests. Set `TEST_OPENSSL` to an OpenSSL executable for the local TLS exercise. |
| `npm run build` | Compile shared TypeScript and build the production Next.js application. |
| `npm run test:e2e` | Run after building. Production HTTP tests use an isolated database. Set `TEST_CHROME=1` with Chrome installed to add browser, locale, six-width and accessibility checks. In PowerShell run `$env:TEST_CHROME='1'` first. |
| `npm run test:stellar` | Optional read-only live Testnet health check. Append `-- PUBLIC_G_ADDRESS TRANSACTION_HASH` for public lookup. Requires network access. |
| `npm audit` | Registry-based dependency review. Requires network access. |
| `go test tests/email_test.go` | Combined email templates and fallback behavior with Go installed. |
| `cargo test --locked` | From `contracts/commitments` with the [documented Rust toolchain](docs/commitments.md). Contract tests do not deploy. |

## Operations

- **Identity and authorization.** Server checks, organization-scoped SQL policies, separate runtime roles, session revocation, CSRF, origin checks and throttling protect authenticated actions. Recent MFA applies to sensitive owner operations. Wallet connection, proof of key control and trusted approval are separate states. **Sign to verify ownership** signs a short-lived message bound to the user, organization, address, domain and network. Disconnect ends the live connection. Remove verification separately to remove a saved proof. Never provide a seed phrase or private key.
- **Trust and privacy.** Validate organization, owner key, contract and executable independently. A newly connected wallet cannot enroll itself as trusted. Public replay relies on accessible, accurate provider history. Private cross-organization conflicts cannot be inferred from public transactions. Never commit `.env.local`, `private/`, reports, backups, invitation codes or token-bearing links.
- **Hosting.** Start with the [supervised Testnet runbook](docs/zero-cost-demo.md), [deployment assessment](docs/deployment-plan.md) and [documentation checklist](docs/deployment-checklist.md). The hosted Testnet application uses Vercel, Neon staging, Supabase Auth, Brevo and a separate supervised runner. Free-tier eligibility, cold starts and limits require validation. A static export cannot serve the authenticated API.
- **Recovery.** On the configured Windows development host run `npm run backup`, then `npm run drill -- private/backups/ARCHIVE.apbak` with the returned filename. Protect the separate DPAPI-wrapped key and escrow. The drill uses a disposable database. Follow [recovery procedures](docs/recovery.md) for restoration, approval uncertainty, worker recovery and Testnet resets. Local logical archives do not provide managed point-in-time recovery.

### Limitations and next steps

This is a Testnet implementation for direct native XLM payments. Mainnet, custody, automatic distribution and arbitrary asset settlement are outside scope. A reset can erase or invalidate ledger history. Preserve dated records and disclose missing evidence. Never silently substitute a new contract or promote an incomplete scan to final.

The hosted Testnet workspace has passed owner acceptance. Remaining operational work includes isolated provider recovery and revocation tests, capacity checks and continuous monitoring of delayed scans and missing history. Before customer use, review security, retention, accessibility and incident response against the [readiness assessment](docs/production-readiness.md). These are outstanding gates, not a launch commitment.

For design intent and implementation history see the [PRD](Antipaying-PRD.md), [build guide](Antipaying-Build-Guide.md), [decisions](docs/decisions.md) and [progress log](docs/progress.md). Earlier phase notes describe the system at that point in time.

## Contributors and Acknowledgements

<a href="https://github.com/changwrd"><img src="https://avatars.githubusercontent.com/u/334161001?s=160" width="72" height="72" alt="Mujeeb Adewale’s GitHub avatar"></a>

**Mujeeb Adewale** · [@changwrd](https://github.com/changwrd)

Creator, Product Designer and Lead Developer

Mujeeb created Antipaying, designed the product experience and led development. **OpenAI Codex** served as an AI development assistant for implementation, debugging, testing and documentation.

## Security reporting

Use the [private disclosure procedure](SECURITY.md) for suspected vulnerabilities. Keep recipient schedules, report files, wallet credentials and access links out of public issues.

## License

Antipaying is distributed under the [MIT License](LICENSE). Third-party dependencies retain their respective licenses.
