# Antipaying · Stellar Hacks Full Orbit

**Every payout accounted for.** [Guest workspace](http://localhost:3000/demo/workspace) · [Verify a report](http://localhost:3000/verify) · [Architecture](README.md#architecture)

## In 30 seconds

A hackathon promises five awards totaling 1,000 XLM. The distributor sends 870. How much is still owed? **180 XLM.** An extra 50 went to someone already paid in full.

Antipaying lets grant teams, prize organizers and independent reviewers catch this difference. Soroban anchors the owner-approved allocation before payment. Stellar’s public ledger lets a reviewer look for transfers without relying on a sender’s list. The reviewer can reproduce each shortfall and show how far the evidence extends. Antipaying never controls the funds.

## Two-minute walkthrough

Links here point to **localhost**. From the repository root with [Node and npm installed](README.md#run-locally), run `npm ci` once and `npm run dev`. Open the guest workspace after the server starts. No account, MFA, wallet, database, email or transaction is needed for this tour.

| Time | Perspective | What to try |
| --- | --- | --- |
| 0:00–0:25 | Reviewer | Open [Innovation Grants](http://localhost:3000/demo/workspace). Toggle **Exceptions only** and expand G03 and G04. Compare the two differences. The 870 XLM tile represents **Sent**. Its guest caption currently shows an unrelated email prompt. The [homepage preview](http://localhost:3000/#case) labels it correctly. |
| 0:25–0:50 | Distributor | Choose **New campaign**. Inspect the downloadable CSV or manual entry controls. Keep the prefilled sample for this run and choose **Save and preview**. |
| 0:50–1:05 | Owner | Check the five amounts and budget. Choose **Simulate approval**. The sample locks locally without a signature or network submission. |
| 1:05–1:40 | Reviewer | Inspect **Payout reconciliation**. Choose **Generate private report**, then **Verify report**. Change a digit in the demo JSON and check again. The browser detects a difference from the locked simulation. |
| 1:40–2:00 | Independent reader | Open [Verify report](http://localhost:3000/verify) in another tab. Inspect the link and local file options. Only use an authorized real package for full replay. Return to **Reset sample**. |

**Explore freely** lets you select a role or section. **Manage team** changes sample members only. Reloading clears edits. The separate [ten-recipient sample](http://localhost:3000/demo) is synthetic and has different totals.

## Innovation Grants

**Historical Stellar Testnet evidence · provisional at 25 December 2026, 10:56:54 UTC.** The scan covered ledgers after 6,420,897 through 6,434,511. Its cutoff preceded the 31 December 2026, 23:59 UTC deadline. These figures describe that interval regardless of today’s date.

| Alias | Approved XLM | Received | Credited | Outstanding | Excess | Finding |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| G01 | 300 | 300 | 300 | 0 | 0 | Matched |
| G02 | 250 | 250 | 250 | 0 | 0 | Matched |
| G03 | 200 | 120 | 120 | 80 | 0 | Partial |
| G04 | 150 | 200 | 150 | 0 | 50 | Overpaid |
| G05 | 100 | 0 | 0 | 100 | 0 | Unpaid so far |
| **Total** | **1,000** | **870** | **820** | **180** | **50** | **82% credited** |

Unlisted payments were 0 XLM. Credit is capped per recipient. G03’s 80 and G05’s 100 remain outstanding even though G04 received 50 extra.

![Archived G03 comparison between the award and actual receipt](docs/assets/discrepancies.png)

### Inspect the evidence

| Public Testnet reference | What to check if history is available |
| --- | --- |
| [Soroban contract](https://stellar.expert/explorer/testnet/contract/CDGS4G6GHAX34U5A3KO7I52ZWZWYHYURFXQZIX5BMQG7PQYTMCFUWML6) | `CDGS4G6GHAX34U5A3KO7I52ZWZWYHYURFXQZIX5BMQG7PQYTMCFUWML6` |
| [Commitment transaction](https://stellar.expert/explorer/testnet/tx/412854d66028857c0b8ffa79184eb194e7a53d910ce52c57f76eba7bb77d39e3) | `412854d66028857c0b8ffa79184eb194e7a53d910ce52c57f76eba7bb77d39e3` |
| [External payment transaction](https://stellar.expert/explorer/testnet/tx/709dfdbaed5b851e49c6e2fa7b885d7e42a99c1ed1fbbd81aa40beefa391ca04) | `709dfdbaed5b851e49c6e2fa7b885d7e42a99c1ed1fbbd81aa40beefa391ca04` |

1. Compare the contract, owner, executable and `commit_v2` receipt with the [historical verification record](docs/commitments.md#verified-testnet-commitment-24-december-2026). The successful invocation at ledger 6,420,897 approved a digest and transferred no funds. The frozen schedule SHA-256 is `c6d5f4f56e3b3d8c14d011aa4f526d4f6f109ea1b9121c386a40127c858e5823`.
2. At ledger 6,434,498 inspect the four successful native payments of 300, 250, 120 and 200 XLM in one transaction. Match the operation IDs against the [redacted archive](apps/web/lib/guest-history.json). One transaction hash can represent several payments.
3. Recalculate from `amounts` and `operations`. Each zero-based `index` identifies an award. Sum unique operations per index, cap each credit at its award and divide stroops by 10,000,000. The [guest adapter](apps/web/lib/guest-engine.ts) uses the same [integer engine](packages/domain/src/reconcile.ts) as the worker.

### What this proves

- **Historical** — The public projection preserves ledger references and amounts. It omits the original wallets, private schedule and salt. It cannot independently prove the wallet-to-alias mapping, recompute the original commitment or establish that the scan found every transfer.
- **Simulated** — Guest role switching, locking and report edits are temporary. A successful demo comparison is local only.
- **Live when configured** — A trusted Owner can sign a Testnet commitment through Freighter. A Reviewer can request a ledger scan. On-demand processing needs an operator to run batches until coverage and snapshot completion. Refreshing a page does not run jobs.
- **Independently replayable with sufficient inputs** — Use [the browser or CLI](README.md#verify-a-report) with authorized full JSON and independently trusted deployment details. Check integrity, commitment, coverage and calculations separately. A redacted summary, PDF or QR cannot establish all four. Testnet resets or expired history can make explorer links and replay unavailable. A gap never proves nonpayment.

## Reproduce the technical checks

Run `npm run check` for strict TypeScript, lint, formatting, Node tests and independent commitment vectors. Review the [Rust contract](contracts/commitments/src/lib.rs), [ledger adapter](packages/stellar/src/payments.ts), [snapshot binding](packages/db/src/snapshot.ts) and [independent replay](packages/stellar/src/replay.ts). The [testing guide](README.md#testing) covers disposable PostgreSQL, Chrome and contract tests. No judge needs to sign, pay or deploy anything.
