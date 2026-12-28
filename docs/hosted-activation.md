# Hosted Testnet status and operations

**28 December 2026** · [Application](https://antipaying.vercel.app) · [Guest workspace](https://antipaying.vercel.app/demo/workspace) · [Verify](https://antipaying.vercel.app/verify)

The guest experience and authenticated application are operational. Vercel serves the web project from its Production environment. Its database is the isolated Neon staging branch. This is a supervised Stellar Testnet deployment.

## Verified scope

- The operator completed hosted sign-in and MFA and confirmed workspace access, team membership, wallet verification, the trusted contract, the confirmed commitment, 82% credited and access to the private report.
- Independent anonymous requests returned HTTP 200 for the homepage, demo, guest workspace, verification, sign-in and registration. The protected Testnet API returned HTTP 401 without a session.
- The original workspace was transferred once. Independent readback verified the schedule, evidence, snapshots, report integrity and tenant boundaries. All 13 migrations were present. Do not rerun initialization or replay the transfer.
- The supervised scanner authenticated with verified TLS and SCRAM channel binding. Its role checks and Testnet deployment checks passed. The read-only health query reported no queued or running scans, expired leases, quarantined snapshots or incomplete scans in the preceding 24 hours. This was a point-in-time check. It neither claimed jobs nor tested live batch execution.

## Operating constraints

Keep the Neon production branch, preview environments and local development settings separate. Never inject administrative credentials into either runtime. Preserve the existing approval encryption key across deployments. Recheck all role permissions after any rotation and inspect active sessions if access must be revoked. Keep private operator files outside version control.

## Vercel web project

Use the existing working project, Next.js framework and root settings. Keep Node 22.x and the existing Webpack build (`npm run build` at repository root runs `tsc && next build apps/web --webpack`). Use the Production environment of the **web project** serving the canonical domain, pointing exclusively at Neon **staging**. Do not inject into Preview, Development, client code or unreviewed branches. Never set `NEXT_PUBLIC_` variants. Review [Vercel secret settings](https://vercel.com/docs/environment-variables/sensitive-environment-variables) and restrict dashboard and build access. Retain the platform-provided NODE_ENV and VERCEL values.

| Variable | Scope | Setting |
| --- | --- | --- |
| APP_ORIGIN | Web | `https://antipaying.vercel.app` with no trailing slash. Exact CSRF origin. |
| REPORT_ORIGIN | Web | Same canonical origin for report links and QR codes. Can inherit APP_ORIGIN. |
| DATABASE_URL | Web secret | ap_app direct restricted URL, port 5432, exact `?sslmode=verify-full` suffix. |
| IDENTITY_DATABASE_URL | Web secret | ap_identity, same host, effective port, database and TLS policy. Distinct password. |
| SUPABASE_URL | Web | Existing HTTPS project origin. |
| SUPABASE_PUBLISHABLE_KEY | Web | Existing publishable key only. No service role, SMTP password or provider admin token. |
| TRUST_PROXY | Web | `0` keeps a shared source limit of 100 auth actions per five minutes in addition to per-identity limits. Do not trust unverified forwarded headers. |
| APPROVAL_ENCRYPTION_KEY | Web secret | Dedicated 32 random bytes in 64 lowercase hex characters. Escrow independently before any signed approvals. Preserve across deployments. |
| STELLAR_RPC_URL | Web and worker | `https://soroban-testnet.stellar.org` only. Also the default. |
| STELLAR_APPROVALS | Web and worker | Use the same reviewed, nonempty Testnet trust map for the approved organization on both runtimes. |
| SCAN_DATABASE_URL | Worker secret only | ap_scan direct URL. Never place in Vercel web settings. |
| MIGRATION_URL | Release operator only | Absent from both runtimes. Do not migrate on build or startup. |

Keep the web settings under owner-only access. Check scope and precedence before any future change. The original transfer had no encrypted payloads outstanding. Future recovery must preserve the correct key for any retained ciphertext.

## Supabase and Brevo

In Authentication > URL Configuration, use `https://antipaying.vercel.app` as Site URL. The server calls `signUp`, `resetPasswordForEmail` and `verifyOtp` without redirect parameters. No callback route, wildcard or additional redirect URL is required for this OTP workflow. Preserve existing approved local redirect entries if still needed. The Site URL is project-wide. Keep email confirmation, both TOTP enrollment and verification, Brevo custom SMTP and localized signup and recovery templates using `{{ .Token }}`. Test only dedicated identities. Using the same Auth project shares account passwords, factors and email quotas across local and hosted sessions. Do not reset a real local account. See [Supabase URL guidance](https://supabase.com/docs/guides/auth/redirect-urls).

## Trust and on-demand worker

The approved organization binding has been checked against the database and live Testnet instance. Preserve the owner, distributor separation, contract, network checkpoint and Wasm pins. Never substitute a new deployment after a reset. The following shows the shape only.

```json
{"<staging-organization-uuid>":{"owner":"<verified-owner-G-address>","contract":"<verified-C-address>","wasm":"<64-lowercase-hex-digest>"}}
```

The configured operator launcher checks health by default. Its private files are intentionally excluded from this repository. For a read-only check, authenticate as the restricted scanner, check the role and run `SELECT ap.worker_health()` in a read-only transaction. The daemon heartbeat command is for a continuously running worker and cannot certify an idle batch runner. Never use a batch as a health probe.

Use a separate trusted machine or process with only the three worker settings above. Compile the reviewed revision with `npx --no-install tsc`. With those settings injected run `npm run worker:batch` only after a Reviewer request and explicit operator authorization. Do not use the local development worker shortcut. No passwords in arguments. No Vercel web cron route. One batch claims up to 12 scan/snapshot pairs and stops starting work after 90 seconds. An in-flight step can take longer. Do not overlap runs. Delays, leases and retries require later batches. Inspect `ap.worker_health()` and coverage before drawing conclusions. No runner means no progress. See [worker runbook](zero-cost-demo.md).

## Acceptance and rollback

- Before and after promotion verify `/`, `/demo/workspace`, `/demo` and `/verify` without a session. Test guest edits, perspective switching, reset and isolation. Confirm `/api/v1/testnet` rejects logged-out requests. Inspect HTTPS-only cookie flags and no-store behavior without saving headers or tokens.
- With authorized isolated inboxes check `/register`, `/auth/verify`, `/sign-in`, MFA enrollment and challenge, `/recover`, `/reset`, old-session rejection, sign-out, invitations and cross-tenant denial. Use only synthetic organizations and files. Check an inactive organization cannot change trust, submit approvals or inspect another tenant's reports. Verify private reports and revoked links fail closed. No signing, payment or blockchain submission is part of this acceptance run.
- On failure stop the worker, select a known compatible release after checking database compatibility, review active sessions and revoke runtime access as appropriate. Preserve schema, keys, audit history and evidence. Never replay an uncertain approval or present an incomplete scan as final. See [recovery](recovery.md).
