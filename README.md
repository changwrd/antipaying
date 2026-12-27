# Antipaying

[Set up Supabase Auth for local testing](docs/supabase-local.md) includes the dashboard settings, code-based email templates and manual test sequence.

Every payout accounted for.

Phase 2 adds a local Next.js workspace for preparing and reviewing direct native XLM schedules on Stellar testnet. The public sample is synthetic. No wallet authorization, contract deployment, live ledger verification or payment execution is included.

## Preview on Windows

From the repository root, use Node 22.14.0 and npm 10.9.2. On this development machine the packages and private PostgreSQL tools are already installed. On a clean checkout run `npm.cmd ci` and either set `PG_BIN` to the PostgreSQL 17 bin directory or run the following Windows x64 setup once.

```powershell
npm.cmd install --prefix private/tools @embedded-postgres/windows-x64@17.12.0-beta.19 --save-exact --ignore-scripts --no-fund
```

```powershell
npm.cmd run db:dev
npm.cmd run dev
```

Open http://localhost:3000 and /demo. These screens work without Supabase. Use localhost consistently. Stop Next with Ctrl+C. The development database listens separately on 127.0.0.1 port 54821. Stop it when finished with the following command for the bundled Windows binaries.

```powershell
& .\private\tools\node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe -D .\private\dev\data -m fast stop
```

The dev bootstrap creates an isolated SCRAM cluster with random local credentials under ignored private/dev. It writes database settings to apps/web/.env.local only if absent. Preserve that file. Never share private/, .env.local or database logs. Local data files are not encrypted by this bootstrap. Use synthetic data only.

## Supabase Auth setup

Use an existing development project. In Authentication enable Email with Confirm email, email/password login, and TOTP enrollment and verification. Set Site URL to http://localhost:3000 for this local run. Configure Confirm signup and Reset password email templates to display the one-time code `{{ .Token }}`. The app accepts codes at /auth/verify and /reset. It does not consume link redirects. Configure short OTP expiry, resend limits and an approved test inbox or SMTP sender. Never send secrets in chat.

Append SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY from the project's Connect / API Keys settings to apps/web/.env.local, following .env.example. Never use a service-role key. Restart the dev server. Keep TRUST_PROXY disabled unless a trusted reverse proxy replaces X-Real-IP on every request. Configure an upstream request limit of 120000 bytes before hosting.

1. Register with a synthetic account and a password of at least 12 characters. Verify the email code. Use /enroll to add the displayed TOTP setup key to an authenticator privately. Complete sign-in with the current code.
2. At /onboarding create an organization with a fresh MFA session. Use /team to invite separate distributor and reviewer emails. Share the single-use code through a private channel. Invitation delivery is manual. Join with the matching verified account within 48 hours. Sign in again after role changes or after the ten-minute administrative step-up window.
3. As distributor, open /campaigns/new and use the CSV header template. Enter a UTC deadline and a matching XLM budget. Saving a valid replacement creates a new revision. Review the latest preview before freezing. The API refuses stale revisions.
4. Freezing requires prior, independent enrollment of the public classic owner address and testnet contract ID by the database operator. A privileged operator must verify the organization, public key and contract out of band before setting ap.organizations.trusted_owner and contract for the target UUID in a transaction. There is no first-wallet enrollment or automatic deployment. Missing trust returns 503. Do not use fixture identifiers as live trust. A different owner can inspect the frozen list and digest at /campaigns/{id}/approval. All reviews remain unsigned.

## Database and test commands

Run `npm.cmd run db:migrate` only with MIGRATION_URL scoped to a separate migration-owner process. Pre-create login roles ap_app and ap_identity without ownership, superuser, role inheritance from privileged users or BYPASSRLS. Each migration runs under an exclusive migration lock with a SHA-256 checksum. Never use migration credentials in the web app. The server expects DATABASE_URL for ap_app and IDENTITY_DATABASE_URL for ap_identity on the same database.

Run `npm.cmd run test:db` for PostgreSQL integration tests. Run `npm.cmd run build` before `npm.cmd run test:e2e` for production HTTP tests. Set `$env:TEST_CHROME='1'` before the latter to include installed Chrome. Test commands start independent random loopback clusters, use synthetic records, and stop them on exit. Ignored private/test-* directories remain for local diagnostics. They must never be published. Mocked identity responses and injected database sessions cannot authenticate a user through any production route.

## Local setup

Use the pinned Node 22.14.0 LTS and npm 10.9.2 toolchain. With NVM for Windows, check `nvm list` and use `nvm use 22.14.0` if needed. In PowerShell use npm.cmd if npm.ps1 is restricted.

```powershell
node --version
npm.cmd --version
npm.cmd ci
npm.cmd run check
node pilot/test.cjs
```

The reference pilot uses temporary SQLite and simulated ledger data. Its experimental SQLite warning is expected. Keep local databases and private data out of Git.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js on localhost |
| `npm run build` | Compile TypeScript and build the production Next.js application |
| `npm run typecheck` | Strict checks without emitting files |
| `npm run lint` | Biome lint |
| `npm run format` | Format workspace source and fixtures |
| `npm run format:check` | Check formatting without changes |
| `npm test` | Build, run the Node suite and check the independent vector |
| `npm run check` | Typecheck, lint, format check and test |
| `npm audit` | Check locked dependencies against the registry |

## Working with evidence

Start at `packages/domain/src/index.ts`. Use importCsv with raw bytes and an explicit current time. Use parsePlan on raw JSON before any other JSON decoding. Freeze a validated v2 plan once, keeping its random salt, canonical bytes and digest. The digest alone cannot prove approval. The caller must compare signer and contract against independently trusted values.

Reconcile expects normalized, successful or failed operations with effective sources, stable decimal operation IDs and exact amount strings in stroops. Supply a complete window with verified ledger identities or signal an explicit history failure. The engine cannot establish provider trust or detect a silently omitted page. It excludes the approval ledger and includes the cutoff. The following ledger can establish the deadline boundary. Later corrections belong in a separate observation window. Incomplete results have null rows and totals. A final result can include unpaid amounts.

See [decisions](docs/decisions.md) and [progress](docs/progress.md). Live verification remains deferred. Do not use the pilot for hosted access.

## Phase 3A · Read-only Stellar Testnet

Run `npm.cmd run test:stellar` at the workspace root for a live network and latest-ledger check. Optionally append `-- PUBLIC_G_ADDRESS TRANSACTION_HASH` using only a public classic address and a lowercase 64-character transaction hash. Never supply a secret or recovery phrase. Shell history may retain public inputs. The script reads the shell environment and defaults to the pinned Testnet RPC. `npm.cmd run check` uses mocked RPC responses and does not require network access.

The authenticated workspace requests `GET /api/v1/testnet` on load and every minute. It displays the last connection observation. A connected status means the server reached a healthy Testnet RPC with the expected passphrase. It says nothing about a wallet, payment, balance ownership or approval. No browser wallet, account identifier, API key or contract configuration is required. See `docs/decisions.md` for the read boundary.

## Phase 3B · Manual Freighter check

1. From the root run `npm.cmd run db:dev` to apply migration 003 to the local cluster, then `npm.cmd run dev` if the web server is stopped. Use the exact `APP_ORIGIN` in the browser. No new environment variables are required.
2. In Freighter choose **Stellar Testnet**. Open `/workspace` and check the selected organization. **Connect wallet** requests public address access. The balance is the total native XLM observed on Testnet, including reserves. Refresh it on demand. Provider outages leave the balance unknown.
3. **Sign to verify ownership** requests a message signature. Check the application origin, account, user and organization IDs, Testnet passphrase and expiry. Reject any transaction, authorization entry or unexpected request. Only the off-chain message is in scope. A rejected or expired request requires another explicit click.
4. Check the verified address and Activity. Switching extension accounts or networks clears the live connection. **Disconnect** ends local access and requests site disconnection in the extension. Older extensions may require removing site permissions manually. Verified ownership persists independently of that connection. **Remove verification** deletes the saved proof for the current membership and records the removal. Remove the previous proof before verifying a replacement.

Chrome automation uses a simulated extension transport, disposable keys and a separate database. Live extension confirmation remains a manual check. No wallet secret, transaction, contract or trusted signer assignment is involved.

## Testnet commitment review

Run `npm.cmd run db:dev`, `npm.cmd run check`, `npm.cmd run test:db` and `npm.cmd run build` from the repository root. Run `$env:TEST_CHROME='1'; npm.cmd run test:e2e` in PowerShell after building. The [Phase 3C runbook](docs/commitments.md) covers the WSL build, manual trust configuration and local signing rehearsal. Submission requires separate explicit owner consent.

## Phase 3D · Testnet payment evidence

From the repository root run `npm.cmd run db:dev`, then `npm.cmd run check` to compile the worker and validate the project. Run `npm.cmd run worker` and `npm.cmd run dev` in separate terminals. Restart the worker after recompiling its dependencies. Development provisioning creates a restricted local PostgreSQL login and writes its URL to `private/dev/scan.env`. Keep this file private. The worker uses the server’s existing `STELLAR_APPROVALS` setting and fixed official Testnet endpoints. No wallet access is needed.

A **reviewer** opens a confirmed campaign and chooses **Scan payments**. Owners and distributors can view the results but cannot start scans. Only the requesting reviewer can cancel the active job. The worker continues after the page closes. Return to the campaign for the latest coverage, the previous successful cutoff and paginated operation details. A completed provisional scan describes only its covered interval. Missing history, unsupported activity and private conflicts prevent a complete result. The reconciliation worker processes completed scans separately.

### Phase 3E — Live reconciliation

Apply migration 009 with `npm.cmd run db:dev` on the development cluster. Run `npm.cmd run check`, restart `npm.cmd run worker` and open `npm.cmd run dev`. No additional credentials are required. In an authorized workspace, open a confirmed campaign. The worker also processes earlier complete scans whose reviewer and trust configuration still pass authorization. It never initiates payments.

Each `stroops-v1` snapshot references one completed job, its immutable operation IDs and coverage, the frozen digest and confirmation transaction. Native allocations must belong to the same campaign. The worker verifies the canonical schedule, runs the domain engine and commits the snapshot and audit event together. Repeated scans retain their own historical record. Workspace credited and outstanding figures use one latest covered result per campaign. The scheduled budget card retains its separate draft-inclusive scope. When a newer scan is incomplete, read the displayed snapshot cutoff before interpreting any amounts.

A final result requires coverage through the deadline. Before then, unpaid so far describes only the covered interval. Wrong assets and unlisted amounts receive no credit. Expand the recipient identifier to inspect operation IDs and Testnet transaction links. The scanner history beneath the comparison is paginated independently.

## Phase 3F audit reports

Run `npm.cmd run build` before using the standalone verifier. See [audit reports](docs/reports.md) for the privacy model, trust inputs, and result meanings.

```sh
npm run verify -- report.json testnet CONTRACT_ID OWNER_ADDRESS WASM_SHA256 EXPECTED_REPORT_SHA256
```

## Local recovery and Testnet history

Use `npm.cmd run backup` and then `npm.cmd run drill -- private/backups/<uuid>.apbak` with the generated filename. See [recovery procedures](docs/recovery.md) for Windows key escrow, restore boundaries and Testnet history warnings. The drill has no live restore target.

### Dedicated payment sources and worker health

Migration 012 requires the submitting distributor to verify the exact source wallet in that organization before freezing a campaign. Use one new classic Testnet source per campaign. A frozen source remains reserved even if the wallet is disconnected. Owners approve independently. Stop legacy workers before upgrading. Compile with `npm.cmd run check`, start `npm.cmd run worker`, then run `npm.cmd run worker:health` in another terminal. The check reads local process status and aggregate queue counts only. See `docs/recovery.md` for lease recovery, quarantine and reviewer rescans.

## Supervised zero-cost Testnet pilot

Read [the deployment runbook](docs/zero-cost-demo.md) before connecting any host. Use `npm run db:rehearse` in the isolated release environment to execute the migration transaction and roll it back. `npm run db:migrate` is the separate write step for an authorized target. `npm run db:access` checks the three runtime credentials over verified TLS in a restricted shell. Run `npm run build` from the repository root before `npm run worker:batch` in a worker-only environment. Repeat batches on demand until the authorized scan and snapshot have actually finished. Never expose a worker trigger or database credentials to the browser.
