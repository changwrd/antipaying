# Antipaying workspace instructions

Read Antipaying-PRD.md and Antipaying-Build-Guide.md before implementing. The PRD main decisions govern conflicts with prototypes. Work on the requested phase, finish its feasible tests and record progress in docs/progress.md. Preserve user edits.

Keep pilot/ and references/ as regression references. Build production code separately. Use strict TypeScript, PostgreSQL, deterministic integer stroop calculations and a pure reconciliation library. Keep wallet approval separate from payment execution. Only Stellar testnet is in scope. Never request private keys or store wallet secrets. Never mark server-only or simulated approvals as on-chain.

Protect organization boundaries on reads, writes, exports and background tasks. No staff overrides of payment evidence. Use real tests and honest status labels. Do not commit secrets, local databases, private exports or customer data. Use all nine locales with RTL support and the approved yellow, charcoal and white design.

Run node pilot/test.cjs for the reference baseline. Production commands belong in the root README once implemented. Report exact commands, failures and missing prerequisites. Do not publish, deploy, submit or initiate wallet transactions without explicit authorization.
