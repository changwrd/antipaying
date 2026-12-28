# Antipaying · Stellar Hacks Full Orbit

**Every payout accounted for.**

**[Live application](https://antipaying.vercel.app) · [Guest workspace](https://antipaying.vercel.app/demo/workspace) · [Verify a report](https://antipaying.vercel.app/verify)**

Start in the public guest workspace. The historical Testnet case opens immediately. You can simulate all three roles without signing in. The [authenticated application](https://antipaying.vercel.app/sign-in) is live for authorized Testnet users. Judges can complete this walkthrough without requesting access. New scans in private workspaces wait for an operator to run a supervised batch. The guest case requires no live scan. See the [architecture](README.md#architecture) for the full workflow.

## In 30 seconds

A hackathon promises five awards totaling 1,000 XLM. The distributor sends 870. How much is still owed? **180 XLM.** An extra 50 went to someone already paid in full.

Antipaying lets grant teams, prize organizers and independent reviewers catch this difference. Soroban anchors the owner-approved allocation before payment. Stellar’s public ledger lets a reviewer look for transfers without relying on a sender’s list. The reviewer can reproduce each shortfall and show how far the evidence extends. Antipaying never controls the funds.

## Choose your evaluation path

| Time available | Start here | What you can establish |
| --- | --- | --- |
| 2 minutes | [Guest walkthrough](#two-minute-walkthrough) | How the three roles interact and where discrepancies appear |
| 5 minutes | [Innovation Grants](#innovation-grants) and [the arithmetic](#check-the-result-by-hand) | Why the recipient breakdown changes the remaining obligation |
| 10 minutes | [Ledger references](#inspect-the-evidence) and [source review](#follow-the-evidence-in-code) | How the approval, payment operations and snapshot relate |
| With an authorized export | [Report verification](#read-the-verification-results) | Which claims can be independently reproduced from the file and available Testnet history |

**For the shortest evaluation, stop after the guest walkthrough.** The historical case is already populated. Use fictional data for any edits. The guest workspace never needs a wallet secret or an authenticator code.

## Two-minute walkthrough

Open the [live guest workspace](https://antipaying.vercel.app/demo/workspace). No account, MFA, wallet, database setup, email or transaction is needed for this tour.

**Local option.** With [Node and npm installed](README.md#run-locally), run `npm ci` once and `npm run dev` from the repository root. Open the [local workspace](http://localhost:3000/demo/workspace) or [local verifier](http://localhost:3000/verify).

| Time | Perspective | What to try |
| --- | --- | --- |
| 0:00–0:25 | Reviewer | Open [Innovation Grants](https://antipaying.vercel.app/demo/workspace). Toggle **Exceptions only** and expand G03 and G04. Compare the two differences. Compare **Sent** (870 XLM) with **Credited** (820 XLM) in the workspace and the [homepage preview](https://antipaying.vercel.app/#case). |
| 0:25–0:50 | Distributor | Choose **New campaign**. Inspect the downloadable CSV or manual entry controls. Keep the prefilled sample for this run and choose **Save and preview**. |
| 0:50–1:05 | Owner | Check the five amounts and budget. Choose **Simulate approval**. The sample locks locally without a signature or network submission. |
| 1:05–1:40 | Reviewer | Inspect **Payout reconciliation**. Choose **Generate private report**, then **Verify report**. Change a digit in the demo JSON and check again. The browser compares the exact JSON text with the sample generated from the locked schedule. Even whitespace changes can cause a mismatch. |
| 1:40–2:00 | Independent reader | Open [Verify report](https://antipaying.vercel.app/verify) in another tab. Inspect the link and local file options. Only use an authorized real package for full replay. Return to **Reset sample**. |

**Explore freely** lets you select a role or section. Use **Manage team** after generating a report in the guided tour, or open the **Team** tab. Changes affect sample members only. Reloading clears edits. The separate [ten-recipient sample](https://antipaying.vercel.app/demo) is synthetic and has different totals.

## Why the approval and payment are separate

Imagine a sponsor challenges a prize distribution. A spreadsheet can show who was supposed to receive an award, while a transaction receipt shows where funds moved. The reviewer needs to establish which schedule the owner approved **before** those transfers and whether each transfer satisfied that schedule.

| Stage | Responsible party | Evidence to inspect |
| --- | --- | --- |
| Prepare | Distributor | A versioned list of destinations and amounts, a dedicated payment source, budget and UTC deadline |
| Approve | Owner | A frozen schedule digest committed through the trusted Soroban contract |
| Pay | Distributor, using an external wallet | Successful Stellar payment operations from the designated source |
| Review | Reviewer | Ledger coverage, per-recipient allocations, discrepancies and a saved snapshot |
| Check | Independent reader | A report, trusted deployment details and the public history still available for replay |

Soroban gives the reviewer a reference for the approved plan. Stellar payment operations supply an independent record of execution. Keeping the recipient schedule off the contract limits what the approval itself reveals. Payment addresses and amounts remain public on the ledger.

The contract does not enforce award amounts at payment time. An overpayment can still happen. The practical test is whether the reviewer can identify it without letting it conceal a shortfall elsewhere.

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

### Check the result by hand

1. **Count the transfers.** The four amounts sum to 870 XLM. G05 has no qualifying payment in this interval.
2. **Cap credit at each award.** The five credits are 300 + 250 + 120 + 150 + 0 = **820 XLM**. Only 150 of G04’s 200 satisfies its award.
3. **Sum the gaps.** G03 needs 80 and G05 needs 100. The outstanding obligation is **180 XLM**.
4. **Cross-check both totals.** The budget is 820 credited + 180 outstanding. The amount sent is 820 credited + 50 excess + 0 unlisted. Dividing 820 by 1,000 gives **82%**.

**A useful challenge for a reviewer** — Suppose a later scan found another eligible 80 XLM payment to G03 before the deadline. That would bring credit to 900 XLM and leave 100 outstanding. The 50 excess at G04 would remain. This hypothetical payment is outside the recorded example.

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

## Read the verification results

For the guest tour, compare the sample JSON before and after a small change. For independent verification, use [the verifier](https://antipaying.vercel.app/verify) with an authorized full JSON export. Obtain the expected digest and deployment identity from a trusted source separate from the file. Keep private exports out of public submissions.

| Check | Question it answers |
| --- | --- |
| Report integrity | Does the file match its seal and any independently supplied expected digest? |
| On-chain commitment | Does the schedule match the approval under the expected Testnet contract and owner? |
| Evidence through cutoff | Can the verifier reproduce the relevant ledger interval and payment evidence? |
| Recalculation from file | Do the recipient rows and totals follow from the supplied inputs? |

**Four checks can pass while the report remains provisional.** A successful replay through 25 December cannot establish what happened through 31 December. An unavailable check leaves that question open. A matching file digest alone cannot identify the author.

### Which artifact should a judge use?

- **Guest JSON** demonstrates local comparison against the simulated state.
- **Private JSON** supports full replay when the authorized inputs and ledger history are available.
- **PDF** presents the findings. An authorized workspace user can compare the exact export with matching settings. A mismatch alone cannot establish tampering.
- **Shared summary** exposes aggregate results and public references for limited access. Its omitted rows prevent independent recipient reconciliation. Revocation cannot recall downloaded copies.

## Follow the evidence in code

Start with G04 and trace one question through the repository. Why does a 200 XLM payment earn only 150 XLM of credit?

| Review point | What to inspect |
| --- | --- |
| [Approval contract](contracts/commitments/src/lib.rs) | How the owner authorizes the schedule commitment |
| [Payment reader](packages/stellar/src/payments.ts) | How an operation qualifies and how separate operations in one transaction retain distinct identities |
| [Reconciliation](packages/domain/src/reconcile.ts) | Where payments accumulate by destination and the award caps the credited amount |
| [Snapshot](packages/db/src/snapshot.ts) | How the saved result relates to its evidence and cutoff |
| [Replay](packages/stellar/src/replay.ts) | How a reader checks the supplied evidence against public history |
| [Guest adapter](apps/web/lib/guest-engine.ts) | Where the redacted fixture enters the shared calculation path |

For additional evaluation, try a narrow screen and switch to Arabic or Hebrew. Check whether the direction changes while amounts, recipient IDs and the distinction between outstanding and excess remain readable.

## Reproduce the technical checks

Run `npm run check` for strict TypeScript, lint, formatting, Node tests and independent commitment vectors. Review the [Rust contract](contracts/commitments/src/lib.rs), [ledger adapter](packages/stellar/src/payments.ts), [snapshot binding](packages/db/src/snapshot.ts) and [independent replay](packages/stellar/src/replay.ts). The [testing guide](README.md#testing) covers disposable PostgreSQL, Chrome and contract tests. No judge needs to sign, pay or deploy anything.

For operating constraints see [readiness](docs/production-readiness.md). For sensitive findings follow the [security policy](SECURITY.md). The project uses the [MIT License](LICENSE).
