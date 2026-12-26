import {
	Account,
	Contract,
	TransactionBuilder,
	Address,
	Networks,
	rpc,
	xdr,
	hash,
} from "@stellar/stellar-sdk";
import { z } from "zod";
import { contractKey, type Plan } from "../../domain/src/plan.js";
import { accountInfo, evidence, transaction } from "./index.js";
import {
	FeeLimitExceeded,
	signingLimit,
	draft,
	ensure,
	hex,
	inspect,
} from "./envelope.js";
import { requireEpoch } from "./epoch.js";
const digestPattern = z.string().regex(/^[a-f0-9]{64}$/);
type Binding = Pick<Plan, "owner" | "contractId"> & {
	networkPassphrase: string;
};
export function trust(
	plan: Binding,
	org: string,
	config = process.env.STELLAR_APPROVALS,
) {
	const pins = z
		.record(
			z.uuid(),
			z.strictObject({
				owner: z.string(),
				contract: z.string(),
				wasm: digestPattern,
			}),
		)
		.parse(JSON.parse(config || "{}"));
	const pin = pins[org];
	ensure(
		pin &&
			pin.owner === plan.owner &&
			pin.contract === plan.contractId &&
			plan.networkPassphrase === Networks.TESTNET,
	);
	return pin.wasm;
}
async function data(plan: Binding, key: xdr.ScVal) {
	const contract = new Address(plan.contractId).toScAddress();
	const durability = xdr.ContractDataDurability.persistent;
	const encoded = xdr.LedgerKey.contractData(
		new xdr.LedgerKeyContractData({ contract, key, durability }),
	).toXdr("base64");
	const result = z
		.object({
			entries: z
				.array(z.object({ key: z.literal(encoded), xdr: z.string() }))
				.length(1),
		})
		.parse(await evidence("getLedgerEntries", { keys: [encoded] }));
	const value = xdr.LedgerEntryData.fromXdr(
		result.entries[0]?.xdr ?? "",
		"base64",
	);
	ensure(value.type === "contractData");
	const entry = value.contractData;
	ensure(
		entry.contract.equals(contract) &&
			entry.key.equals(key) &&
			entry.durability.equals(durability),
	);
	return entry.val;
}
export async function deployed(plan: Binding, wasm: string) {
	await requireEpoch(plan.contractId);
	const v = await data(plan, xdr.ScVal.scvLedgerKeyContractInstance());
	ensure(v.type === "scvContractInstance");
	const { executable, storage } = v.value;
	ensure(
		executable.type === "contractExecutableWasm" &&
			hex(executable.value.toBytes()) === wasm &&
			storage?.length === 1 &&
			storage[0]?.key.equals(xdr.ScVal.scvSymbol("owner")) &&
			storage[0].val.equals(new Address(plan.owner).toScVal()),
	);
}
export async function verifiedContract(
	org: string,
	row: { trusted_owner: string | null; contract: string | null } | undefined,
	config = process.env.STELLAR_APPROVALS,
) {
	if (!row?.trusted_owner || !row.contract) return null;
	const binding = {
		owner: row.trusted_owner,
		contractId: row.contract,
		networkPassphrase: Networks.TESTNET,
	};
	await deployed(binding, trust(binding, org, config));
	return binding.contractId;
}
export async function prepare(plan: Plan, digest: string, wasm: string) {
	await deployed(plan, wasm);
	const account = await accountInfo(plan.owner);
	ensure(account.exists);
	const raw = await draft(plan, digest, account.sequence);
	const sim = rpc.parseRawSimulation(
		(await evidence("simulateTransaction", {
			transaction: raw.toXdr(),
		})) as rpc.Api.RawSimulateTransactionResponse,
	);
	ensure(
		rpc.Api.isSimulationSuccess(sim) &&
			!rpc.Api.isSimulationRestore(sim) &&
			sim.result?.retval.type === "scvU32",
	);
	const assembled = rpc.assembleTransaction(raw, sim).build();
	const envelope = assembled.toXdr();
	const checked = await inspect(plan, digest, envelope);
	const env = assembled.toEnvelope();
	if (env.type === "envelopeTypeTx" && env.value.tx.ext.type === "sorobanData")
		console.info("approval.simulation", {
			...checked,
			sequence: assembled.sequence,
			resourceFee: String(env.value.tx.ext.value.resourceFee),
		});
	return { envelope, ...checked };
}
export async function simulateApproval(
	plan: Plan,
	digest: string,
	wasm: string,
) {
	try {
		return {
			state: "ready" as const,
			limit: String(signingLimit(plan)),
			...(await prepare(plan, digest, wasm)),
		};
	} catch (error) {
		if (error instanceof FeeLimitExceeded)
			return {
				state: "feeLimit" as const,
				fee: error.fee,
				limit: String(signingLimit(plan)),
			};
		throw error;
	}
}
export async function confirm(
	plan: Plan,
	digest: string,
	wasm: string,
	id: string,
) {
	const tx = await transaction(id);
	if (tx.status === "FAILED" && tx.ledger) {
		await deployed(plan, wasm);
		const source = await accountInfo(plan.owner);
		ensure(source.exists);
		if (
			await emptyReceipt(
				plan,
				source.sequence,
				Math.max(source.latestLedger, tx.ledger),
			)
		)
			return { state: "failed" } as const;
	}
	if (tx.status !== "SUCCESS" || !tx.ledger)
		return { state: "unknown" } as const;
	const result = z
		.object({
			status: z.literal("SUCCESS"),
			ledger: z.literal(tx.ledger),
			txHash: z.literal(id),
			envelopeXdr: z.string(),
			createdAt: z.coerce.number().int().positive(),
		})
		.parse(await evidence("getTransaction", { hash: id }));
	const checked = await inspect(plan, digest, result.envelopeXdr, true, true);
	ensure(checked.hash === id && result.createdAt <= checked.end);
	await verifyReceipt(plan, digest, wasm, tx.ledger);
	const { ledgers } = z
		.object({
			ledgers: z
				.array(
					z.object({
						sequence: z.literal(tx.ledger),
						hash: digestPattern,
						headerXdr: z.string(),
					}),
				)
				.length(1),
		})
		.parse(
			await evidence("getLedgers", {
				startLedger: tx.ledger,
				pagination: { limit: 1 },
			}),
		);
	const block = ledgers[0];
	ensure(block);
	const header = xdr.LedgerHeaderHistoryEntry.fromXdr(
		block.headerXdr,
		"base64",
	).header;
	ensure(
		header.ledgerSeq === tx.ledger &&
			Number(header.scpValue.closeTime) === result.createdAt &&
			hex(hash(header.toXdr())) === block.hash,
	);
	return {
		state: "confirmed",
		ledger: tx.ledger,
		block: block.hash,
		closed: new Date(result.createdAt * 1000).toISOString(),
	} as const;
}

// A NOT_FOUND is conclusive only after ledger time passes maxTime, with
// coverage of the complete possible window and an independent empty read.
export async function expiredWithoutReceipt(
	plan: Plan,
	wasm: string,
	id: string,
	end: number,
) {
	if (!Number.isSafeInteger(end) || end <= 190 || Date.now() <= end * 1000)
		return false;
	const range = z
		.object({
			status: z.literal("NOT_FOUND"),
			txHash: z.literal(id),
			latestLedger: z.int().positive(),
			oldestLedger: z.int().positive(),
			latestLedgerCloseTime: z.string().regex(/^\d+$/),
			oldestLedgerCloseTime: z.string().regex(/^\d+$/),
		})
		.safeParse(await evidence("getTransaction", { hash: id }));
	if (!range.success) return false;
	const h = range.data;
	if (
		h.oldestLedger >= h.latestLedger ||
		BigInt(h.latestLedgerCloseTime) <= BigInt(end) ||
		BigInt(h.oldestLedgerCloseTime) >= BigInt(end - 190)
	)
		return false;
	await deployed(plan, wasm);
	const source = await accountInfo(plan.owner);
	ensure(source.exists);
	return emptyReceipt(plan, source.sequence, h.latestLedger);
}
async function emptyReceipt(plan: Plan, sequence: string, minLedger: number) {
	const read = new TransactionBuilder(new Account(plan.owner, sequence), {
		fee: "100",
		networkPassphrase: Networks.TESTNET,
	})
		.setTimeout(60)
		.addOperation(
			new Contract(plan.contractId).call(
				"read",
				new Address(plan.owner).toScVal(),
				xdr.ScVal.scvBytes(await contractKey(plan.campaignId)),
			),
		)
		.build();
	const result = z.object({
		latestLedger: z.int().min(minLedger),
		results: z
			.array(
				z.object({
					xdr: z.literal(xdr.ScVal.scvVoid().toXdr("base64")),
					auth: z.array(z.never()).optional(),
				}),
			)
			.length(1),
		error: z.never().optional(),
		restorePreamble: z.never().optional(),
	});
	return result.safeParse(
		await evidence("simulateTransaction", { transaction: read.toXdr() }),
	).success;
}
export async function freshApproval(
	plan: Plan,
	digest: string,
	wasm: string,
	envelope: string,
	expected: string,
	end: number | null,
	signed = false,
) {
	const checked = await inspect(plan, digest, envelope, signed).catch(
		() => null,
	);
	if (!checked || checked.hash !== expected || checked.end !== end)
		return false;
	await deployed(plan, wasm);
	const source = await accountInfo(plan.owner);
	const tx = TransactionBuilder.fromXdr(envelope, Networks.TESTNET);
	ensure("sequence" in tx);
	return (
		source.exists &&
		Date.now() < checked.end * 1000 &&
		BigInt(tx.sequence) === BigInt(source.sequence) + 1n &&
		(!signed ||
			(await emptyReceipt(plan, source.sequence, source.latestLedger)))
	);
}
export async function verifyReceipt(
	plan: Binding & Pick<Plan, "campaignId">,
	digest: string,
	wasm: string,
	ledger: number,
) {
	await deployed(plan, wasm);
	const receipt = await data(
		plan,
		xdr.ScVal.scvBytes(await contractKey(plan.campaignId)),
	);
	ensure(
		receipt.type === "scvVec" &&
			receipt.value?.length === 2 &&
			receipt.value[0]?.type === "scvBytes" &&
			hex(receipt.value[0].value.toBytes()) === digest &&
			receipt.value[1]?.equals(xdr.ScVal.scvU32(ledger)),
	);
}
