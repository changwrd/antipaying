# Antipaying | Single-server testnet pilot

Use Node 22.14 or later with node:sqlite. No package installation. In this folder run:

    node test.cjs
    node server.cjs

Visit http://127.0.0.1:4173 in your browser. In a second terminal in the same folder issue each account a separate one-time code. Use different browser profiles or sign out between roles.

    node server.cjs issue distributor@example.org Orbit distributor
    node server.cjs issue owner@example.org Orbit owner
    node server.cjs issue reviewer@example.org Orbit reviewer

Each command prints a private 10-minute code. Only a trusted machine administrator should run it. Reissuing replaces membership and revokes prior sessions for that email. Use a unique lowercase email for each account. The address identifies the account and is not verified by email. Sessions expire after eight hours. Sign out after each test. The default database lives beside server.cjs. Keep database files private and outside public directories. AP_DB overrides the path for both server and issue commands.

## Walkthrough

For the offline demonstration choose Try the demo. That route uses the original simulated local workspace. Its sign-in and reports are independent of server accounts. Return via the Antipaying link.

In the server workspace, the distributor creates a schedule. Use a dedicated Stellar testnet sender, positive XLM budget with up to seven decimals and future UTC deadline. Use a UTF-8 CSV with this exact header and one row per destination, up to 500 rows. Replace placeholders with distinct real testnet public addresses. Do not provide private keys.

    obligation_id,destination,amount
    G01,REPLACE_WITH_PUBLIC_ADDRESS,60
    G02,REPLACE_WITH_ANOTHER_PUBLIC_ADDRESS,40

The owner reviews the entire list and approves. The server stores a salted SHA-256 digest with a server timestamp. This is not a Soroban signature. The distributor then pays externally. Wait for ledger ingestion. The reviewer scans and can reopen or download the JSON snapshot. Reports include wallet addresses. Earlier reports remain available if a later scan fails. Only direct successful native XLM payments from the selected account count. The scan depends on Horizon history, a 10,000-operation limit, server clock accuracy and network access. Use only direct payments and no shared accounts. Unsupported outgoing operations may stop the scan. The server rejects cross-campaign reuse of recorded payment evidence within one database. Verify testnet behavior before relying on any result.

## Scope

An internal pilot, not ready for public hosting. Loopback HTTP only by default. Do not expose it directly. No public registration, SMTP, live invitations, automatic recovery, on-chain anchoring, independent external replay, mainnet or payment signing. Demo and server workflows intentionally differ. Use synthetic data only. Browser layouts, translations, live network behavior and deployment security still need review. SQLite is experimental on the tested Node version. Production deployment needs managed identity, rate limits, backups, data lifecycle controls, TLS and operational review. The included draft contract is not compiled or connected.

The tests start an ephemeral server with a temporary database and inject synthetic ledger data. They exercise real HTTP and SQLite operations without sending transactions.

