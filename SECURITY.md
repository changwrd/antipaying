# Antipaying security policy

**Report suspected vulnerabilities privately.** A report can expose recipient identities, approval material or access to an organization even when every payment uses Testnet XLM.

## How to report

1. Once the maintainers publish an official GitHub repository and enable private reporting, open **Security and quality → Report a vulnerability**. This file alone does not enable reporting. Follow [GitHub’s private reporting instructions](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately).
2. Before publication, use an established private maintainer channel. If the repository is public but the button is missing, ask a maintainer to enable private reporting. If you need to use a public issue, post only “Please enable private vulnerability reporting.” Wait for a verified private channel before sending details.
3. Keep follow-up evidence in the private thread. Avoid public issues, pull requests, demo forms and shared report links for sensitive details.

If you accidentally encounter another organization’s data, stop immediately. Record the time and affected feature. Do not copy records, test other accounts or include the exposed data in your report.

## What to include

Copy this outline into the private report. Use synthetic examples.

- **Impact** — Who could be affected, and what could change or be disclosed?
- **Environment** — Commit or release, component, browser or runtime, and whether the issue involves guest mode, authenticated use or verification.
- **Preconditions** — Account role, organization relationship and any required configuration, without identifiers or secrets.
- **Reproduction** — Minimal steps in an isolated environment you control. Include expected and observed behavior.
- **Evidence** — UTC time, sanitized diagnostics and the smallest example needed to demonstrate the issue. For reconciliation errors, include synthetic awards, payments and cutoff.
- **Disclosure** — Any known exposure, mitigation or planned disclosure date.

Never include seed phrases, wallet keys, signed envelopes, OTPs, authenticator setup keys, cookies, recovery or invitation codes, database URLs, environment files, backup keys, private JSON, identifiable schedules or live sharing links. Remove QR codes and browser address bars from screenshots.

## Scope and support

The current default branch is the security maintenance target. No older release line has a promised backport schedule. Antipaying is a Stellar Testnet project. Mainnet and production custody are outside the supported scope.

| Area | Examples worth reporting |
| --- | --- |
| Identity and organizations | MFA bypass, revoked sessions retaining access, cross-organization reads, unauthorized role changes |
| Wallets and Soroban | Accepting the wrong signer, network or executable, altered schedules, duplicate submission or fee limit bypass |
| Evidence and accounting | Reused operations, incorrect credit, gaps marked as complete, false verification after a Testnet reset |
| Reports and exports | Private data in summaries, access after link revocation, unsafe CSV output, modified reports accepted as intact |
| Runtime and storage | Exposed secrets, unauthorized worker actions, backup disclosure or untrusted input reaching privileged operations |

A provisional result before the deadline is expected. A report that claims complete coverage despite missing evidence is a security concern. See [financial rules](README.md#financial-rules) and [verification limits](README.md#verify-a-report).

## Safe testing

Use a local disposable installation, synthetic data and accounts you control. This policy grants no permission to test hosted services, other users, third-party providers or public networks. Avoid automated load, destructive testing, unsolicited email and transaction submission. A local demonstration is sufficient.

## Handling and disclosure

Maintainers should acknowledge the report privately, assess impact, reproduce with isolated fixtures and agree on disclosure timing with the reporter. For a confirmed issue, document affected versions, mitigation and regression coverage. Identify whether existing approvals, snapshots or reports need revalidation. Coordinate publication after affected operators have a chance to respond. No fixed response time or bounty is promised.

For suspected credential exposure, operators should revoke affected access through the issuing service and review audit records. Preserve recovery material for unresolved approvals. Consult the [recovery guide](docs/recovery.md) before changing encryption keys or retrying a submission with an unknown outcome.
