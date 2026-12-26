# Testnet commitment runbook

## Current boundary

The reviewed instance is active for the configured local organization on Stellar Testnet. The authenticated workspace checks database and server pins against live instance storage before linking to Stellar Expert. Preparation and the pre-signature check independently revalidate the instance. A verified contract does not imply a confirmed campaign. Only the reviewed organization, Testnet instance, immutable owner and Wasm can use live submission. The browser and server verify the signed envelope before encrypted storage. Signing alone never confirms an approval. Use only synthetic schedules. Apply migrations through 007 with `npm run db:dev` for local development.

## Reproduce the artifact

From the repository root in Ubuntu WSL, use Rust 1.99.1, the wasm32v1-none target, Stellar CLI 30.1.0 and the checked-in Cargo.lock with soroban-sdk 30.0.0. The Windows GNU Rust installation is separate and was not used for the release. No PATH change is needed in Windows for the WSL workflow.

```sh
cd contracts/commitments
export CARGO_TARGET_DIR="$HOME/ap-target"
cargo fmt --check
cargo test --locked
stellar contract build --locked
sha256sum "$CARGO_TARGET_DIR/wasm32v1-none/release/commitments.wasm"
```

The reviewed file is 2,097 bytes. Its SHA-256 is `9daa3caba0e2fcf8c487f99820b1a321a6c21661ba558e673ab976b9b32e5284`. Stop on mismatch and independently review any new artifact. The deployed instance is `CDGS4G6GHAX34U5A3KO7I52ZWZWYHYURFXQZIX5BMQG7PQYTMCFUWML6`. Creation succeeded in ledger 6416630 with transaction `f780dc131102dc28eb42cee30109de4b843985dfde4a3e3ec27d9bdbe7ceeda8`. The final envelope changed the resource limits and fees. Its creation operation matched the reviewed bytes. Upload `a31704e0bd3850aff999a7e4945304703e4c26ffbf7ce69927f2c526b45c7cc7` succeeded in ledger 6416383. Keep the original salt in the private deployment record.

## Deployment reference for separately authorized instances

1. Independently establish the organization's authorized approver and verify their full G address through a second trusted channel. Use a funded single-signature Testnet account that can authorize the call with its own key. The sender must be different. The campaign author must be a different user with distributor access. Wallet connection, personal wallet verification and organization ownership do not establish signing authority.
2. Verify the official RPC endpoint `https://soroban-testnet.stellar.org`, Testnet passphrase `Test SDF Network ; September 2015` and protocol 30 compatibility. Check the deployer's available test XLM against current simulated deployment fees and reserves. Have the authorized deployment operator review and sign the Wasm upload and contract creation using their externally managed signer. The application does not perform deployment. Never import signer secrets into Antipaying.
3. Use one instance per organization and owner. The deployer and trusted owner can use the same approved public G address. Recheck signer thresholds, funding and separation from the payout sender immediately before proceeding. The immutable constructor accepts only the owner. No upgrade or rotation method exists.

### Two separate approvals in Stellar Lab

After authorization, select Testnet in both the official Stellar Lab (`https://lab.stellar.org`) and Freighter. Use a clean WSL shell with no signer secrets or inherited network overrides. Set `DEPLOYER` to the public G address and `OWNER` to the independently approved public G address. Never supply a secret key, recovery phrase or CLI signing identity. These commands only build unsigned XDR. Do not run a combined deploy command or enable automatic signing.

```sh
# Run in Ubuntu WSL only after authorization. Enter public account addresses only.
read -r -p 'Deployer public G address: ' DEPLOYER
read -r -p 'Independently approved owner public G address: ' OWNER
[[ $DEPLOYER =~ ^G[A-Z2-7]{55}$ && $OWNER =~ ^G[A-Z2-7]{55}$ ]] || exit 1
WASM="$HOME/ap-target/wasm32v1-none/release/commitments.wasm"
HASH=9daa3caba0e2fcf8c487f99820b1a321a6c21661ba558e673ab976b9b32e5284
printf '%s  %s\n' "$HASH" "$WASM" | sha256sum -c - &&
stellar contract upload --network testnet --source-account "$DEPLOYER" \
  --wasm "$WASM" --optimize=false --build-only
```

Import only the unsigned envelope into Lab. Decode, simulate and assemble the Soroban transaction before signing. Verify the source, account sequence, short expiry, network passphrase, resource fees, bytes and single upload operation. If Lab cannot prepare a fully simulated envelope, stop. In Stellar Lab, open Transaction Signer, paste the prepared unsigned XDR and choose the connected Freighter wallet (also labeled Varial in newer interfaces). Unlock the extension locally, choose the exact deployer account and check Testnet again. Compare the operation and maximum fee with the decoded envelope. Reject any unexpected details. Confirm in the extension only after review. This returns a signed envelope to Lab. Keep it private. Submit only after explicit authorization. Record the hash and wait for SUCCESS and the matching installed Wasm hash before preparing the second transaction. Stop on rejection or uncertainty and look up the original hash before retrying.

```sh
# Keep this public salt with the deployment record. Generate it once only.
SALT=$(openssl rand -hex 32) || exit 1
printf 'Record deployment salt %s\n' "$SALT"
stellar contract deploy --network testnet --source-account "$DEPLOYER" --salt "$SALT" \
  --wasm-hash "$HASH" --build-only -- --owner "$OWNER"
```

Repeat the Lab simulation, fee review and wallet confirmation. Expect exactly one creation operation with the reviewed executable hash, constructor G address and no transfers. Save the original salt, envelope hash and expected instance ID securely before submission. Never regenerate a new salt while the outcome is uncertain. Do not post signed envelopes or wallet information in logs or chat. Compare the final transaction hash after Lab simulation and stop for independent review if it differs.
4. Independently inspect the successful deployment ledger, contract address, executable hash and `owner()` result. Archive the transaction references, deployment ledger, network, address, owner, tool versions and reviewed hash. No testnet receipt proves payment.
5. Migration 005 is verified locally. For a fresh development database apply migrations with `npm.cmd run db:dev`. As the database operator, bind the reviewed public addresses using this parameterized statement. Bind $1 to the G address, $2 to the C address and $3 to the exact organization UUID. Require one returned row. Stop if existing pins differ. Do not alter frozen schedules.

```sql
UPDATE ap.organizations SET trusted_owner=$1, contract=$2
WHERE id=$3 AND trusted_owner IS NULL AND contract IS NULL
RETURNING id, trusted_owner, contract;
```

6. Have a separate reviewer set the following server-only entries in `apps/web/.env.local` from independently verified records. Replace every angle-bracket placeholder. Keep the existing database and authentication settings intact and restart `npm.cmd run dev`. Missing configuration blocks preparation.

```dotenv
APPROVAL_ENCRYPTION_KEY=<independent-32-random-bytes-as-64-lowercase-hex-digits>
STELLAR_RPC_URL=https://soroban-testnet.stellar.org
STELLAR_APPROVALS='{"<organization-uuid>":{"owner":"<G-address>","contract":"<C-address>","wasm":"9daa3caba0e2fcf8c487f99820b1a321a6c21661ba558e673ab976b9b32e5284"}}'
```

## Manual signing rehearsal after deployment

Select Stellar Testnet in Freighter. Sign in as the independent organization owner with fresh MFA (under ten minutes), connect the exact authorized account and verify wallet ownership. Have the distributor freeze a synthetic schedule. Open Campaigns, select the campaign and open its approval page. Compare the entire schedule, campaign ID, sender, network, owner, contract, budget, deadline and SHA-256 against your approved record. Simulate, check the fee ceiling (8 test XLM for the reviewed deployment, otherwise 0.1 test XLM) and expiry (at most three minutes from preparation). Only choose Sign in Freighter when authorized. Reject any extra operation, different account, payment, network or unexpected authorization. The expected operation is a single `commit` with source-account authorization. The API reserves the hash before opening the wallet. Rejection, timeout or account changes after that point keep the attempt locked until the ledger check resolves it. If saving fails, Retry sends the same signed envelope for validation and encrypted storage without signing again. The server retains the first valid envelope per attempt. Submission always requires explicit confirmation. After a submission request, the page checks the ledger up to three times without repeating the write.

### Manual Testnet submission

After signing, keep the page open. After a reload, choose Check ledger to recover the submission control for a valid undispatched signature. Select **Submit commitment to Testnet** only after checking the campaign, frozen digest, transaction hash and maximum fee. Confirm the separate prompt. Only the original signer with fresh MFA and matching wallet proof can consume the encrypted payload. The server verifies the envelope, deployment, sequence and empty receipt, then commits a unique dispatch claim and audit event before one RPC write. A crash can consume the claim without sending. Never resend a signed envelope. Select **Check ledger** until resolved, including after page reload or interruption. Confirmation requires the signed transaction, a matching ledger header and a matching on-chain receipt. A confirmed schedule says nothing about payment execution.

### Recovery

Use Check ledger after signing or interruption. A pending reservation that never reached wallet authorization can be canceled. A wallet-exposed attempt, including a legacy hash-only attempt, requires verified inclusion, definitive failure or proven expiry. For expiry, the RPC history must cover the entire potential 190-second signing window, the latest ledger must have closed strictly after expiry, the exact hash must be absent and a fresh read of the pinned contract must return no receipt. If history is incomplete, contract state needs restoration or the network is unavailable, keep the lock and escalate for independent evidence review. Never clear it with a manual database edit. A failed or expired attempt permits a new simulation subject to the original deadline. An existing receipt prevents a second commitment. A confirmed or failed transition deletes the encrypted payload. Unresolved rows retain ciphertext until resolution. Old discarded signatures cannot be reconstructed.

Use a dedicated random server encryption secret from a secret manager, independent of any wallet. Keep it stable while attempts remain open. Never set a NEXT_PUBLIC variable or log envelopes. Phase 3C.3 provisioned the local key in the user-restricted, Git-ignored environment file. Keep it in place. Never replace it with the example placeholder.
## Evidence and retention

The public method `read(owner,id)` returns the stored digest and original ledger for that instance. Compute `id` as SHA-256 of UTF-8 `antipaying:v2:<lowercase-campaign-uuid>`. The v2 digest covers the frozen salted canonical bytes. Only the owner, opaque ID, digest and ledger are exposed through `commit_v2`. Keep the private schedule and salt available to authorized reviewers only. A contract cannot inspect a private preimage. The server and browser check it before signing.

Confirmation requires the reserved Testnet transaction hash, successful RPC inclusion, matching signed invocation, executable and owner pins, persistent receipt and matching ledger header hash, sequence and close time. This relies on the configured Testnet RPC for inclusion. The verified Testnet inclusion is recorded below. Do not give out database credentials. The server is responsible for proof checks before the restricted database transition.

Monitor the code, instance and each persistent receipt's live-until ledger throughout the audit window. Check daily and renew before the remaining lifetime falls below twice your maintenance interval. A separately authorized, fee-paying operator can invoke `retain(id)` to extend all three without changing the receipt. No maintenance is scheduled here. For archived state, simulate restoration and obtain separate authorization for any required restore transaction. Recheck code, owner, digest and original ledger after restoration. Missing state, truncated RPC history or a Testnet reset means evidence is unavailable. Preserve independent historical records. Never recommit to replace missing evidence.

Official references: [Stellar development setup](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup) and [RPC simulation](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/simulateTransaction).

## Simulation above the signing limit

The signing ceiling applies to the full assembled transaction fee, including resource and inclusion fees. A valid simulation can exceed this ceiling. The review screen then shows the maximum fee and limit. The server sends no envelope or salt and creates no reservation. The campaign remains frozen for review. Changing the ceiling requires separate authorization. Refreshing MFA cannot change a fee estimate.

## Phase 3C.6 fee policy and future storage work

The browser and server use the same reviewed Testnet owner and contract pair in `packages/stellar/src/envelope.ts`. Only that pair permits 80,000,000 stroops. All other Testnet pairs default to 1,000,000 stroops. Other networks are rejected. No automatic escalation. Server trust and executable pin checks still apply. An estimate is the maximum fee on the prepared envelope, not a charge. Confirm the exact fee manually before opening Freighter. Expired envelopes or a changed account sequence require a new simulation. Check the ledger for unresolved attempts before retrying.

A future immutable contract revision should meter code, instance and receipt rent separately. Compare first and subsequent commits and short versus long retention windows. Replace unconditional maximum lifetime extensions only with a documented audit window plus recovery margin, low-water threshold, monitored renewal, outage alerts and an explicit renewal fee payer. Test archival, restoration, duplicate rejection after restoration, and evidence availability through the reporting window. Require separate review of new Wasm, owner and deployment. Keep historical pins and frozen schedules unchanged. Never treat archived evidence as absence. No contract change in this phase.

## Verified Testnet commitment, 24 December 2026

[Transaction 412854d66028857c0b8ffa79184eb194e7a53d910ce52c57f76eba7bb77d39e3](https://stellar.expert/explorer/testnet/tx/412854d66028857c0b8ffa79184eb194e7a53d910ce52c57f76eba7bb77d39e3) returned SUCCESS at ledger 6420897, closed 16:02:24 UTC (17:02:24 Lagos). Recomputed the Testnet envelope hash and verified the owner signature, single authorized `commit` invocation and ledger header hash against the database. The reserved hash matched. Inclusion preceded expiry by 58 seconds.

| Evidence | Verified value |
| --- | --- |
| Ledger hash | `de90772449352932b47003c0ae0e37dd743e06fdc98a37c680afdba16fa1e356` |
| Contract | `CDGS4G6GHAX34U5A3KO7I52ZWZWYHYURFXQZIX5BMQG7PQYTMCFUWML6` |
| Immutable owner and signer | `GAOO3ID42OPJYI5GZBTN6VX447463YGOACTXHS25447WT6YALF6WKSGK` |
| Wasm SHA-256 | `9daa3caba0e2fcf8c487f99820b1a321a6c21661ba558e673ab976b9b32e5284` |
| Campaign key | `e26258ccf852eca6fd9d9604768230e52f887b9ee77ad1bb13f7c92584299911` |
| Frozen schedule SHA-256 | `c6d5f4f56e3b3d8c14d011aa4f526d4f6f109ea1b9121c386a40127c858e5823` |

Decoded `getTransaction` result and v4 metadata. The two fee events charged 68,954,833 stroops and refunded 8,997,295. Net `feeCharged` was 59,957,538 stroops (5.9957538 test XLM). The only operation event was `commit_v2`. The operation created a receipt and changed storage lifetimes. No payment or token transfer occurred.

The canonical bytes reproduced exactly. Independent SHA-256, the database digest, invocation, event and persistent receipt agreed. `getLedgerEntries` confirmed the owner and executable. `getLedgers` supplied the header. PostgreSQL read-only checks found one active attempt, confirmed, and one confirmation audit event for the current frozen revision. The signer differed from the author. The application role lacks update, delete and truncate rights on frozen schedules and commitments. Unique campaign, transaction and active-attempt indexes prevent duplicate records. The pinned contract requires owner authorization and rejects an existing key. These controls were inspected without replaying the transaction. Testnet history retention and resets limit future evidence availability. This confirms schedule approval only.
