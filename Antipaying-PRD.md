# Antipaying | Production product requirements

Version 1.0 · 15 December 2026 · Planning baseline for Codex  
**Every payout accounted for.**

## 1. Product decision

A grant foundation commissions a distributor to pay a list of recipients. Its reviewer needs to establish which approved amounts actually reached the specified wallets, how much remains outstanding, and whether a third party can reproduce the findings. Antipaying compares a frozen plan against Stellar activity. It never holds funds, initiates payouts or determines who controls a recipient wallet.

The first audience is a recurring grant program with separate funding, distribution and review responsibilities. Hackathon organizers provide a second use case. Demand for a separate product is a hypothesis. Interview at least three operators about their last round, record current reconciliation time and exceptions, and seek one repeat pilot using synthetic or anonymized data. Do not present these targets as traction.

**Success for the first release:** a reviewer on a clean machine can reproduce one real testnet campaign without an Antipaying login, identify every planted discrepancy, and detect a changed obligation. The reviewer receives an authorized private bundle and independent trust settings. A correct report may show money still owed.

### Scope and precedence

This document governs implementation. Its main sections take priority over earlier prototypes. The appended Stellar, administration and security specifications supply detailed acceptance requirements. Where examples differ, follow these decisions.

- Use direct native XLM on Stellar testnet, one dedicated classic source per campaign, one distinct classic destination per obligation, up to 500 obligations. Use synthetic data for judging.
- Use the 400 XLM example as the primary integration fixture. The homepage’s 1,000 XLM round is a different demonstration. Keep both explicitly labeled and independent.
- Production uses Next.js, TypeScript, PostgreSQL, a background worker and a Rust Soroban contract. The Node/SQLite pilot, local codes and HTML prototypes are references. Preserve them separately for regression checks.
- Organization roles are owner, distributor and reviewer. Staff roles are operations, support and auditor. A public visitor needs no account. Defer beneficiary accounts, selective proofs, automatic SDP import, multiple assets, payment execution, fiat conversion, billing, mainnet and cross-chain features.
- A private local demonstration, a hosted testnet pilot and a customer deployment are separate releases. The first can ship with simulated data. The second requires security gates A–F and live testnet evidence. The third also requires gate G. No production claim follows from this document.

## 2. Journeys and screens

| ID and route | Required behavior | Acceptance |
|---|---|---|
| P01 / | White landing page with centered editorial headline, sample audit, report verification and sign-in. Show the sample statement, how it works and FAQ. | A visitor can inspect mismatches without a wallet or account. No demo data appears in a real workspace. |
| P02 /demo | Seed the ten-award example. Filter rows, expand evidence, export CSV and compare a sample file. | Identify simulation and file comparison clearly. Reject altered values. Reset clears only demo state. |
| P03 /sign-in and /verify | Verified email through managed identity, recovery, resend cooldown, expiry, sign-out and staff or owner MFA. | Errors reveal no account existence. A used or expired credential cannot create another session. |
| P04 /onboarding | Create an organization or accept a scoped invitation. Collect display name, organization name and type. Offer a review and edit step. | Persist membership on confirmation. A recipient cannot promote themselves through an invitation. |
| P05 /workspace | Show organization switcher, last successful scan, active rounds, outstanding amounts and priority exceptions. | Use latest completed snapshot per campaign. Exclude drafts and superseded rounds. Mark stale or provisional totals. Empty workspace offers role-appropriate next steps. |
| P06 /campaigns | Search by ID or name, filter lifecycle and deadline, sort, paginate and open a campaign. | Preserve filters on return. Counts match the authorized organization. |
| P07 /campaigns/new | Distributor enters name, source, UTC deadline and budget. Download template, import CSV, correct errors and preview. | Block submission on any error. Replacement invalidates prior preview. Confirm exact total and unique wallet count. |
| P08 /campaigns/:id/approval | Owner reviews the complete list, connects wallet and signs a frozen plan. | Show network, sender, owner, digest, count, fee and expiry. A confirmed receipt links to ledger evidence. Rejection allows retry. |
| P09 /campaigns/:id | Show approval, remaining budget, last cutoff, snapshot status, payment table, evidence links and scan control. | Reviewer can run a scan and return later. Show failures without discarding the last good report. |
| P10 /exceptions | Group by issue and campaign. Open a row to compare expected versus actual transfers, add notes and assign review. | Marking reviewed changes only workflow state. An external correction requires another scan. Preserve the previous snapshot. |
| P11 /reports | List versions, download authorized bundles, open replay instructions, publish or revoke a redacted summary. | Reports are immutable. A new scan creates another version. Public sharing defaults off. |
| P12 /verify and /share/:token | Explain summary integrity, private replay and demo comparison separately. Show issuer, scope, cutoff and limitations. | Expired and revoked summaries are unavailable. Full verification uses the independent verifier. Never expose private row data via a public link. |
| P13 /team | Owners invite, assign or revoke scoped roles. Display pending invitations and expiry. | Protect the last owner, audit role changes and immediately revoke removed access. |
| P14 /activity | Filter by campaign, actor, action and date. Link to permitted records. | Read-only chronological entries with timestamps, outcomes and no secrets. |
| P15 /settings | Manage profile, organization, language, MFA, sessions and trusted owner key. | Sensitive changes require reauthentication. Prevent key changes from rewriting historical approvals. |
| P16 /admin | Dedicated staff sign-in and role-specific views for organizations, users, campaigns, alerts, health, support and logs. | Follow Appendix B. No staff account can approve payouts, impersonate users or change results. |

Every protected route handles loading, empty, partial, unauthorized, expired session, unavailable service and retry states. Preserve safe draft fields across language changes. On organization switch clear prior data, pending selections and client caches. Support keyboard navigation and restore focus when a drawer or dialog closes.

## 3. Financial rules and state

**Plan lifecycle.** Draft → in review → awaiting signature → submitted → confirmed → monitoring → closed. Returning a plan for edits cancels pending approval attempts. Reject edits to a confirmed plan. Before payments begin, an authorized replacement may supersede the original with a linked record. Once activity begins, retain the original scope and record exceptions. Unknown submission status blocks duplicate signing until resolved.

**Scan lifecycle.** Queued → scanning → complete or incomplete. Track provisional versus final separately. Failed attempts create diagnostic records only. An operator may close a review with disclosed exceptions. Closing a review cannot change ledger facts.

**Import contract.** UTF-8, header obligation_id,destination,amount, maximum 100 KiB and 500 data rows. IDs use 1–64 ASCII letters, digits, underscore or hyphen. Accept positive decimal XLM with a dot and up to seven fractional digits. Reject exponent notation, ambiguous separators, duplicate columns, identifiers or addresses, invalid checksums, unsupported addresses, overflow, self-payments, past deadlines and total mismatch. Show row number, field and correction. Preserve decimal accuracy through parsing, storage and export.

**Computation.** Let A be the approved amount and R the sum of eligible unique operations for a destination. Credited = min(A,R). Outstanding = max(A−R,0). Excess = max(R−A,0). Sum per destination before aggregating. Keep unlisted transfers separate. Use integer stroops and exact decimal strings at every interface.

- Zero received means pending until the covered deadline, then missing. Partial, matched and overpaid depend on R versus A. Wrong asset and duplicate evidence are independent flags. Repeating the same operation reference never increases R. A second real transfer does.
- Approved = credited + outstanding. Eligible outgoing = credited + excess + unlisted. Exclude fees and non-XLM assets. Report late corrections separately without rewriting the deadline result.
- Gaps, unsupported outgoing operations or unresolved ledger identity prevent a complete verdict. Avoid calling an account unpaid when history is incomplete. Never infer fraud from an exception.

### Reference tests

| Fixture | Approved | Sent | Credited | Outstanding | Excess | Unlisted |
|---|---:|---:|---:|---:|---:|---:|
| Testnet target, four awards | 400 | 385 | 260 | 140 | 100 | 25 |
| Homepage simulation, ten awards | 1,000 | 885 | 760 | 240 | 100 | 25 |

Each award is 100 XLM. For the four-award scenario send 100, 60, two separate 100 payments and zero respectively, plus 25 outside the list. For the ten-award scenario use six exact matches, one 60 payment, one 200 double payment, one missing and one wrong asset, plus 25 outside the list. Reordering rows or replaying an API page must preserve totals. Test a single transaction containing two separate valid payment operations.

## 4. Data and service contracts

Use UUIDs for entities, UTC timestamps, integer stroops, foreign keys and explicit organization scoping. Backend authorization applies to every object including related IDs. Store amounts in PostgreSQL numeric columns constrained to integers. Return them as strings. Use transaction-level organization context and scoped indexes.

| Records | Required relationships and invariants |
|---|---|
| users, organizations, memberships, invitations, sessions | Unique membership per organization and user. Expiring single-use invitations. Separate staff accounts. |
| campaigns, plan_versions, obligations | Campaign belongs to organization. Version references author, source, network, asset, budget, deadline and salt. Unique ID and destination within version. |
| approval_attempts, commitments | One active attempt per version. Store canonical bytes, digest, trusted signer, contract, transaction hash and confirmed ledger. Reject overwrites. |
| scan_jobs, operations, allocations | One active job per campaign. Store checkpoints and cutoff identity. Deduplicate by network and operation ID. One eligible allocation per operation. |
| snapshots, findings, review_notes | Immutable results reference plan, cutoff and engine version. Notes and workflow states remain separate from computed amounts. |
| reports, share_links | Report references a snapshot and bundle hash. Store only hashed share tokens, expiration, revocation and access scope. |
| staff_cases, audit_events | Retain assignment, revision and history. Append-only events in the same transaction as protected mutations. |

Expose versioned JSON endpoints for campaigns, uploads, approvals, scans, snapshots, reports, memberships, activity and staff cases. Use opaque cursors, revision checks, request IDs and idempotency keys. Accept no caller-provided role or calculated totals. Return stable localization keys and field errors. Use 401 for expired sessions, 403 for prohibited actions, 404 for out-of-scope objects, 409 for conflicts, 422 for invalid data, 429 for throttling and 503 for unavailable dependencies. Return 202 and a job ID for scans. Never turn an unavailable provider into an empty successful response.

## 5. Visual and language system

Keep the Antipaying A/check symbol, original wordmark and tagline. Use white #FFFFFF, charcoal #181A20, muted slate #474D57, borders #EAECEF, gold #F0B90B and button yellow #FCD535 with dark text. Use gold selectively. Preserve the centered serif headline, understated italic emphasis and full-width ledger. Use a legible sans-serif for controls and tabular numerals for money. Do not use color alone for payment states. Keep dense financial tables readable on narrow screens with a row detail view.

Offer English, Simplified Chinese, Spanish, Arabic, French, Hebrew, German, Korean and Japanese at the top of every screen. Default to English until a preference is saved. Mirror navigation and logical spacing for Arabic and Hebrew. Isolate wallet strings, hashes, IDs and amounts. Localize visible reports and messages while preserving invariant CSV import headers and machine-readable proof formats. Preserve original user-entered notes. Test at 320, 768 and 1440 pixels, with keyboard and screen reader checks. Target WCAG 2.2 AA.

## 6. Delivery and acceptance

1. Reproduce the pilot tests. Inventory implemented, simulated and missing features. Create a separate production workspace and protect the references.
2. Establish PostgreSQL migrations, identity, organization isolation, localization and a shared deterministic reconciliation library. Demonstrate both reference fixtures.
3. Complete one end-to-end testnet path before expanding the dashboard. Demonstrate a signed commitment, independent scan and command-line replay on a clean machine.
4. Complete exception handling, report versions, team management, scoped administration, private exports and responsive screens. Test the boundaries in the appendices.
5. Record test evidence, accessibility checks, dependency versions and known limitations. A failed gate stays open. For the hackathon, prioritize the working testnet path over optional features. If hosting gates remain open, supply a reproducible local demo and disclose the restriction.

Submission package: public source, clear README, environment example without secrets, one-command startup after documented prerequisites, contract ID, synthetic transaction references, reproducible sample audit and an explicit limitations section. Target submission December 28, 2026 ahead of the December 29, 9 PM Lagos deadline. Do not publish private bundles, actual user identities, local databases, credentials or wallet secrets.

## 7. Decisions still requiring evidence

The identity provider, production hosting, operating budget, recovery owner, retention periods and customer pilot partners remain unselected. Keep provider choices replaceable. Before collecting customer information, document the lawful purpose and retention policy. Do not claim real adoption, security certification, live testnet success or production readiness without supporting evidence.


# Appendix A | Stellar


Planning deliverable · Testnet only · 15 December 2026

## First deliverable

Start from the extracted Antipaying-Pilot folder. Keep the existing demo and tests working. Demonstrate one payout from a dedicated Stellar testnet account, approved by a separate owner and independently checked from a clean checkout. Do not require a real wallet for the offline demo. Use fictional records only.

## Trust model

The owner approves the schedule. The distributor pays externally. The reviewer checks ledger evidence. Membership and wallet identity are distinct. Preconfigure a trusted owner public key per organization through an operator-controlled process for the pilot. Do not let the first connected wallet claim ownership. Reject wrong networks and wallet mismatches. Never request secret keys or recovery phrases.

The contract attests to the schedule fingerprint and confirmation ledger. It cannot establish beneficiary identity, prove funds were withdrawn or certify a reconciliation result.

## Milestone 1 · Freeze a reproducible schedule

Replace the timestamp-dependent digest in server.cjs with a shared versioned codec. Hash the UTF-8 RFC 8785 canonical JSON with SHA-256. Fields are version (integer 2), networkPassphrase, contractId, owner, campaignId (lowercase UUID), sender, asset ("native"), deadline (UTC ISO with milliseconds), totalStroops, salt (32 cryptographically random bytes encoded as lowercase hex), rows. Each row contains id, destination, amountStroops. Store amounts as positive base-10 integer strings without leading zeroes. Use BigInt. Sort rows by ASCII id. Reject unknown fields, duplicate keys, duplicate destinations, duplicate ids, invalid addresses and inconsistent totals. Derive contract id argument bytes as SHA-256 of UTF-8 "antipaying:v2:" followed by the lowercase UUID, hashed together.

Persist the canonical bytes once before signing. The approval ledger is unknown until confirmation and must stay outside this document. A changed schedule requires a new campaign ID. Keep legacy reports readable with a visible server-only label. Never upgrade them automatically.

Tests must include a shared golden vector for the browser, backend and CLI. Row input order must not affect the digest. Changing a single stroop, destination, deadline, sender or network must change it.

## Milestone 2 · Contract and wallet

Review contract/src/lib.rs. Retain commit(owner,id,digest) and read(owner,id). Require owner authorization, enforce write-once storage per owner and ID, return the ledger sequence and emit a versioned event. Test authorization, second writes, distinct owners, reads and storage restoration. Plan retention through the audit window. Pin SDK and CLI versions and record deployed WASM hash and testnet contract ID. Never invent deployment values.

Add a wallet adapter for a supported Stellar browser wallet. Show network, owner, sender, total, recipient count, cutoff, digest, contract and fee before signing. Decode the prepared XDR and ensure the expected account, network, fee ceiling, bounded time window and single contract invocation. Reject additional operations or unexpected authorization. Recompute the digest locally from the displayed data.

Server routes, scoped by organization and role:
- POST /approvals/prepare freezes the plan, simulates the call, assembles unsigned XDR and returns a short-lived request ID.
- POST /approvals/submit validates the signed envelope against that exact request and signer. Save its transaction hash before broadcasting. A retry must return the same attempt.
- GET /approvals/{id} returns draft, signing, submitted, confirmed, failed or unknown. A background worker polls getTransaction. A timeout or NOT_FOUND is inconclusive. Resolve ambiguity by checking contract state and transaction history before allowing another send.

Only mark confirmed on successful inclusion with matching network, contract, owner, ID, digest and ledger. Persist hash, ledger number, close time and block identity. A wallet rejection returns to review. Never fall back to local approval on failure. Disable legacy /approve for live campaigns.

## Milestone 3 · Evidence and replay

In engine.cjs replace the plan.start clock filter with operation ledger strictly greater than the confirmation ledger. Exclude the entire confirmation ledger. Use the last fully ingested ledger closing at or before the deadline as the final inclusive cutoff. Require evidence of coverage through the deadline before calling a report final. During the window label reports provisional. Pin the network, start and end ledger numbers and hashes. Check for history gaps, ingestion lag and testnet resets. Fail closed on incomplete data.

Page the dedicated account history. Credit only successful direct native XLM payments from the effective source to an expected classic destination. Flag wrong assets and unsupported transfers. Deduplicate by network and operation ID, including multi-operation transactions. Keep genuine repeated payments distinct. Preserve each observation and one allocation per operation. Unlisted transfers and excess never offset other shortfalls. Track cross-campaign conflicts separately because an external reviewer cannot see private campaigns.

Export a private JSON bundle containing the canonical plan, approval proof, cutoff, rules version, evidence, exceptions and totals. Provide a CLI that accepts the expected owner, contract and network independently, reads contract state, fetches the full ledger window again and recomputes all results without a session or database. Exit 0 for agreement, 1 for mismatch and 2 for insufficient evidence. Agreement can include outstanding amounts. Never present a file comparison as live verification.

## Milestone 4 · Acceptance

- Preserve all nine locales, RTL, keyboard navigation, white background and yellow actions. Keep wallet IDs left-to-right. Provide localized statuses for rejection, expiration, wrong network, awaiting confirmation and missing history.
- Run node test.cjs, contract tests, codec tests and end-to-end tests. Test the same-ledger exclusion, deadline inclusion, altered bundle, API outage, duplicate submit and organization isolation.
- Reproduce the 400 XLM fixture. Four awards of 100. Send 100, 60, 200 in two transfers, and zero respectively, plus 25 to an unlisted wallet. Expect 385 sent, 260 credited, 140 outstanding, 100 excess and 25 unlisted.
- Supply a clean-clone run command, .env.example without secrets, public testnet references for synthetic data only, and a redacted CLI transcript. Keep offline results distinct from live tests. Record unresolved blockers.

## Official references

https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/sendTransaction
https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getTransaction
https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/simulateTransaction


# Appendix B | Admin


Codex build specification · Separate operator console · Testnet pilot

The HTML is a browser-only simulation. Never implement its role selector in the deployed application. All records are synthetic. The prototype keeps actions in memory only. Platform privileges do not confer organization membership.

## Navigation and limits

- Operations sees organization and user metadata, campaign summaries, alerts, service health and redacted logs. It can assign and close alerts.
- Support sees organization identifiers, pseudonymous account IDs and support cases. It can assign and close tickets. No payment history, raw evidence, ledger details or global audit access.
- Auditor sees all sections read-only with redacted case notes. No exports of private data.
- All deny impersonation, wallet changes, signing, payouts, campaign approval, editing evidence, overriding verification, altering totals or removing audit entries. Restrict organization membership changes to the organization owner. Defer suspension and privilege elevation until a separate two-person authorization flow exists.

## Server implementation

Serve /admin behind separate staff authentication with MFA. Derive role and allowed organization scope from the authenticated session. Require current permissions on every endpoint. Never ship unauthorized rows to the browser. Return 404 outside scope. Issue no write credentials for financial tables to the admin service.

GET /admin/overview returns scoped counts with an observation time. GET /admin/{resource} uses an allowlist of organizations, users, campaigns, alerts, health, tickets and events. Filter on the server. Use opaque pagination cursors. Return stable reason codes, UTC timestamps and opaque IDs. No wallet addresses, secrets, beneficiary data, email addresses or raw provider errors.

POST /admin/cases/{id}/claim and /close accept a reason, expected revision and idempotency key. Enforce correct queue, role and assignee. Open cases become assigned or investigating. Only the assigned operator can close. Reject stale writes with 409. Validate and redact free text, escape output, and never include private notes in public reports. Persist state change and append-only event atomically. Record actor, role, case, timestamp, request ID, previous and new state, reason and outcome. Log rejected attempts separately. Revoke staff access promptly after removal.

## Investigation example

Open A-021. Confirm the campaign reference and history gap. Assign with a reason. Ask the organization reviewer to rescan after coverage recovers. Record the follow-up and close the case. C-401 must still show incomplete history until a new independent scan establishes coverage. Retain the earlier snapshot. Treat duplicate evidence as a review signal, never automatic proof of fraud.

## Acceptance tests

- Direct API requests from ordinary users or the wrong staff role fail even when the user knows a valid case ID.
- Two staff members race to claim the same case. Exactly one succeeds. Replayed requests do not duplicate events.
- Deny closure without a reason or by another assignee. A failed event insert rolls back the mutation.
- Compare report bytes, obligation totals and evidence allocations before and after closure. All remain identical.
- Missing health telemetry reads unknown. A service outage cannot produce a verified payout.
- Verify keyboard navigation, focus restoration, narrow screens, all nine languages, RTL layouts and left-to-right identifiers. Translate system labels while preserving user-entered notes.
- Keep demo and production routes isolated. Test direct links, expired sessions and empty queues.


# Appendix C | Security


Codex handoff · 15 December 2026 · Decision: local pilot only

The pilot can demonstrate the workflow with synthetic data. Public testnet access requires gates A–F below. Customer data requires G as well. Mainnet and custody remain outside this release. Each gate needs a named reviewer, tested commit, environment, date and linked evidence. An untested control remains open. Never use demo results as evidence of a live Stellar transaction.

## Baseline and priorities

The local Node and SQLite suite passed on review. It checks single-use login codes, session and origin handling, role and organization boundaries, budget mismatch, approval locking, offline scans, duplicate evidence, restart persistence and logout. Ledger results come from fixtures. The CLI issues access codes directly. It does not verify mailbox ownership. The server timestamps approval and stores a digest. The contract draft has no verified deployment.

Implement A and B before real account access. Develop C and D with synthetic testnet fixtures in parallel with the UI. Finish E and F before inviting external testers. Preserve explicit “Simulation” and “Server approval” labels for old records.

## A · Identity and organization isolation

- Use a managed identity provider with verified email and invitation-bound membership. Remove CLI provisioning from the hosted build. Require MFA for owners and staff, step-up for changing the approved wallet or granting access. Bind approvals to an independently enrolled public key. No implicit staff access to user workspaces.
- Replace long-lived bearer access with opaque server sessions. Store only token hashes. Use HTTPS, Secure, HttpOnly, host-only cookies and compatible SameSite settings. Rotate on login and privilege changes. Check Origin and CSRF tokens on writes. Enforce expiry server-side. Proposed limits: 30 minutes idle and eight hours absolute, 15 minutes idle for staff. Revoke sessions on removal or recovery.
- Limit authentication attempts per identity and source, with generic responses and cooldowns. Rate-limit uploads, scans and exports separately. Never log tokens. Make identity recovery revoke pending wallet approvals.
- PostgreSQL memberships bind user, organization and role. Scope reads, writes, jobs, cache keys, downloads and audit events. Enable row-level policies with default deny and use an application role without table ownership or BYPASSRLS. Set tenant context transaction-locally from authenticated membership. Clear it on connection reuse. Separate migrations, staff metadata and worker privileges.

Acceptance: two organizations reuse a pooled connection without seeing each other’s data. Revoke a reviewer during a scan and verify the result cannot be committed under revoked authority. Replaying a used invitation or expired session fails. A distributor cannot approve their own plan even after a role change.

## B · Permissions, privacy and audit

| Actor | Allowed | Denied |
|---|---|---|
| Distributor | Prepare schedule, upload corrections before approval | Approve, certify, alter locked data |
| Owner | Manage membership, approve the frozen plan | Change a signed plan or mark evidence matched |
| Reviewer | Scan, inspect exceptions, export authorized evidence | Change destinations or approve |
| Operations | Read redacted metadata and handle alerts | Access private reports or affect payment status |
| Support | Resolve access tickets | Read ledger evidence or impersonate |
| Auditor | Read redacted staff activity | Mutate any record |
| Visitor | Open explicitly shared, expiring aggregate summaries | Enumerate campaigns or download private bundles |

- Separate demo and hosted environments by origin, storage, credentials and database. Never ship the demo role selector in the staff console. Require assignment and a reason for closure. Closing an alert leaves financial records unchanged.
- Use opaque beneficiary IDs. Reject identity documents, names and unnecessary columns. Encrypt stored schedules, bundles and backups. No raw CSV, wallet lists, access links, XDR, codes or secrets in analytics or logs. Avoid public summaries for small identifiable cohorts. Disable public sharing by default.
- Delete temporary uploads after parsing, including failure paths. Define retention and deletion for customer records, audit events and backups with the data owner before first collection. Explain public ledger permanence before signing.
- Keep append-only, access-controlled events with UTC time, actor, role, tenant, action, record ID, request ID and outcome. Commit sensitive state changes and their audit records atomically. Forward events to separately protected storage. Log failed access without recording submitted credentials.

Acceptance: a revoked export link stops working. No private data appears in a visitor response or logs. A failed audit insert rolls back a privileged change. A support ticket closure leaves the report hash unchanged.

## C · Payment schedule and approval integrity

- Enforce CSV limits at gateway and parser. Pilot proposals: 100 KiB, 500 rows and the three documented fields. Use UTF-8 and a real CSV parser. Validate Stellar checksums, reject duplicate IDs or destinations, shared sender addresses and invalid amounts. Treat spreadsheet formula characters safely in exported text. Do not use floating-point money.
- Sum integer stroops and require the exact approved budget. Bind network, contract, owner, campaign, sender, asset, deadline, salt and sorted rows to the canonical plan in Antipaying-Stellar.md. Generate one immutable approval attempt. Only a separately authorized amendment can supersede it.
- Testnet only. Never ask for seed phrases or private keys. Display wallet, totals, destination count, digest, fees and network. Reject unexpected envelope operations. Confirm contract state, successful transaction, owner, digest and ledger independently before enabling reconciliation. A timeout is unresolved. Recheck status before retrying.
- Require unique network and operation ID allocation inside a transaction. For conflicts outside the current organization disclose only that the evidence cannot be allocated. Do not expose another tenant’s identity.

Acceptance: changed amounts, wrong signer, wrong network, duplicate submissions and stale approval versions cannot create a confirmed plan. Simultaneous scans cannot credit one operation twice. Prove the contract cannot overwrite an existing commitment.

## D · Reconciliation and independent verification

Start with the ledger after confirmed approval. Pin the final ledger at or before the deadline and prove history coverage through the deadline. Deduplicate by operation rather than transaction. Restrict eligibility to direct successful native XLM from the approved source. Check assets and destinations. Flag unsupported transfers. Separate shortfalls, excess and unlisted payments.

| Condition | Required behavior |
|---|---|
| Network timeout, rate limit or history gap | Show incomplete evidence and last successful cutoff. Retry transient errors with bounded backoff and jitter. |
| Testnet reset or ledger hash conflict | Stop, invalidate the affected verification context and require a new review. |
| Deadline still open | Mark provisional. Show outstanding recipients as pending. |
| Wrong asset or overpayment | Credit only eligible amounts up to the obligation. Preserve exceptions. |
| Report mismatch | Show discrepancy and block a verified badge. |
| Missing independent evidence | Return insufficient evidence. Never infer that payment was absent. |

Export a versioned private bundle. Independently fetch the commitment and payments from trusted endpoints without dashboard credentials. Distinguish reproducibility from full payment. Persist historical snapshots. Label the pilot’s exact-file comparison separately.

Acceptance: the 400 XLM fixture produces 385 sent, 260 credited, 140 outstanding, 100 excess and 25 unlisted. Replaying duplicated API pages preserves totals. A clean checkout reproduces an actual synthetic testnet report. Store contract ID, deployment hash, approval hash, operations, cutoff and verifier output.

## E · Interface, reliability and performance

- Enforce a restrictive Content Security Policy, allowlisted Stellar endpoints, no arbitrary user-controlled RPC targets, HTTPS and no caching of private responses. Render user input as text. Keep secrets outside client builds. Enforce server-side request schemas.
- Queue scans with idempotency keys, one active job per campaign and resumable checkpoints. Reauthorize before saving. Use timeouts, bounded pagination, cancellation and explicit failure states. Never overwrite a good report with a failed run.
- Proposed test targets on an agreed staging environment with 20 concurrent sessions: p95 dashboard API reads under 500 ms, validate 500 rows under two seconds and acknowledge a scan job within one second. Measure ledger retrieval separately. Record hardware, dataset, sample size, error rate and latency distribution. These are targets, not measurements.
- Test keyboard operation, focus order, announcement of errors, reduced motion, contrast and narrow layouts at 320, 768 and 1440 CSS pixels. Check English, Simplified Chinese, Spanish, French, Arabic, Hebrew, German, Korean and Japanese. Keep wallet addresses and references left-to-right. Translations must never alter signed bytes or numeric meaning. Preserve in-progress inputs across language changes.

## F · Release and incident response

1. Use locked dependencies, reviewed migrations, secret scanning, dependency checks, type checking, unit and integration tests, browser tests and Rust contract tests in CI. Block release on failed checks or unresolved serious security issues.
2. Separate development, staging and production. Pin testnet endpoints and contract ID. Verify configuration at startup. Scope deployment credentials and keep public demos synthetic. Test rollback with a compatible previous application build and a database restore in isolation.
3. Monitor stale ledger age, approval delays, job backlog, incomplete reports, access denials, export volume, unexpected role changes and failed audit writes. Assign an operator and alert destination before launch.
4. If integrity is uncertain, pause new approvals and publication, preserve redacted evidence, isolate affected tenants, revoke compromised credentials, identify affected reports and replay from trusted history. Resume only after reviewer sign-off. Record the timeline, impact, corrective actions and any required notifications. Never silently rewrite old reports.

## G · Before real customer data

Complete privacy and jurisdiction review, obtain data handling approval, document subprocessors and retention, review staff access, validate encrypted backup recovery and test an incident exercise. Proposed recovery targets: 15 minutes maximum data loss and four hours to restore service. Measure them during a drill. Commission independent application and contract review before considering real funds.

## Engineering references

- OWASP Application Security Verification Standard — https://asvs.owasp.org/
- OWASP session guidance — https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- PostgreSQL row security — https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- Stellar RPC — https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/sendTransaction

This specification is a proposed implementation and test plan. It does not certify the pilot or replace a security review.

