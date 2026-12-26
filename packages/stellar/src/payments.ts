import {
	Networks,
	TransactionBuilder,
	hash,
	xdr,
	StrKey,
} from "@stellar/stellar-sdk";
import { z } from "zod";
import { address, stroops } from "../../domain/src/validation.js";
import type { Plan } from "../../domain/src/plan.js";
import { latestLedger, read, TestnetError } from "./index.js";
import { hex, inspect, checkHistoricalCall } from "./envelope.js";
import { verifyReceipt } from "./commit.js";

import { HistoricalEvidence } from "./epoch.js";
const host = "https://horizon-testnet.stellar.org";
const digest = z.string().regex(/^[a-f0-9]{64}$/),
	uint = z.int().positive(),
	token = z.string().regex(/^[1-9]\d{0,18}$/);
const block = z.object({
	sequence: uint,
	hash: digest,
	prev_hash: digest,
	closed_at: z.iso.datetime(),
	header_xdr: z.string(),
});
const transaction = z.object({
	hash: digest,
	successful: z.boolean(),
	ledger: uint,
	created_at: z.iso.datetime(),
	paging_token: token,
	envelope_xdr: z.string(),
	operation_count: uint,
});
const record = z.object({
	id: token,
	paging_token: token,
	transaction_successful: z.boolean(),
	transaction_hash: digest,
	source_account: z.string(),
	source_account_muxed: z.string().optional(),
	type: z.string(),
	created_at: z.iso.datetime(),
	transaction,
	from: z.string().optional(),
	to: z.string().optional(),
	amount: z.string().optional(),
	asset_type: z.string().optional(),
	asset_code: z.string().optional(),
	asset_issuer: z.string().optional(),
});
export type Mark = { sequence: number; hash: string; closedAt: string };
export type Checkpoint = {
	last: Mark;
	target: Mark;
	cursor?: string;
	next?: Mark;
	final: boolean;
};
export type Payment = {
	id: string;
	network: string;
	successful: true;
	kind: "payment";
	ledger: number;
	block: string;
	closedAt: string;
	source: string;
	destination: string;
	asset: string;
	amountStroops: string;
	tx: string;
	unlisted: boolean;
	wrongAsset: boolean;
};
export class Gap extends Error {}
function requireHistory(ok: unknown): asserts ok {
	if (!ok) throw new Gap();
}
async function get(path: string) {
	const response = await fetch(host + path, {
		cache: "no-store",
		redirect: "error",
		signal: AbortSignal.timeout(12000),
	});
	if (!response.ok) {
		await response.body?.cancel();
		if (
			(response.status === 404 || response.status === 410) &&
			(path.startsWith("/transactions/") || path.startsWith("/ledgers/"))
		)
			throw new HistoricalEvidence();
		if (response.status === 429) throw new TestnetError("rate_limited");
		if (response.status < 500 && response.status !== 408) throw new Gap();
		throw new TestnetError("unavailable");
	}
	return read(response);
}
function mark(value: unknown, seq: number, prior?: Mark): Mark {
	const l = block.parse(value),
		h = xdr.LedgerHeader.fromXdr(l.header_xdr, "base64");
	const closedAt = new Date(Number(h.scpValue.closeTime) * 1000).toISOString();
	requireHistory(
		l.sequence === seq &&
			h.ledgerSeq === seq &&
			hex(hash(h.toXdr())) === l.hash &&
			hex(h.previousLedgerHash.toBytes()) === l.prev_hash &&
			Date.parse(l.closed_at) === Date.parse(closedAt) &&
			(!prior || (prior.hash === l.prev_hash && prior.closedAt < closedAt)),
	);
	return { sequence: seq, hash: l.hash, closedAt };
}
const endToken = (seq: number) => String((BigInt(seq + 1) << 32n) - 1n);
const iso = (date: string) => new Date(date).toISOString();
export function payment(
	value: unknown,
	ledger: Mark,
	plan: Pick<Plan, "sender" | "rows">,
): Payment | null {
	const r = record.parse(value),
		tx = r.transaction;
	const base = BigInt(tx.paging_token),
		index = Number(BigInt(r.id) - base) - 1;
	requireHistory(
		r.paging_token === r.id &&
			r.transaction_hash === tx.hash &&
			tx.ledger === ledger.sequence &&
			iso(tx.created_at) === ledger.closedAt &&
			iso(r.created_at) === ledger.closedAt &&
			tx.successful === r.transaction_successful &&
			base >> 32n === BigInt(tx.ledger) &&
			(base & 4095n) === 0n &&
			(base & 0xffffffffn) > 0n &&
			index >= 0 &&
			index < tx.operation_count,
	);
	const outer = TransactionBuilder.fromXdr(tx.envelope_xdr, Networks.TESTNET);
	requireHistory(hex(outer.hash()) === tx.hash);
	const inner = "innerTransaction" in outer ? outer.innerTransaction : outer;
	const op = inner.operations[index];
	requireHistory(op && inner.operations.length === tx.operation_count);
	const source = op.source ?? inner.source;
	requireHistory(source === (r.source_account_muxed ?? r.source_account));
	if (!tx.successful) return null;
	if (source.startsWith("M")) {
		requireHistory(
			StrKey.encodeEd25519PublicKey(
				StrKey.decodeMed25519PublicKey(source).subarray(0, 32),
			) !== plan.sender,
		);
		return null;
	}
	address(source, "source");
	if (source !== plan.sender) return null;
	requireHistory(
		op.type === "payment" &&
			r.type === "payment" &&
			r.from === source &&
			op.destination === r.to &&
			op.destination !== source &&
			r.amount,
	);
	address(op.destination, "destination");
	const amount = stroops(op.amount);
	requireHistory(amount === stroops(r.amount));
	const native = op.asset.isNative();
	requireHistory(
		op.asset.getAssetType() === r.asset_type &&
			(native
				? !r.asset_code && !r.asset_issuer
				: op.asset.getCode() === r.asset_code &&
					op.asset.getIssuer() === r.asset_issuer),
	);
	return {
		id: r.id,
		network: Networks.TESTNET,
		successful: true,
		kind: "payment",
		ledger: tx.ledger,
		block: ledger.hash,
		closedAt: ledger.closedAt,
		source,
		destination: op.destination,
		asset: native ? "native" : `${op.asset.getCode()}:${op.asset.getIssuer()}`,
		amountStroops: String(amount),
		tx: tx.hash,
		unlisted: !plan.rows.some((row) => row.destination === op.destination),
		wrongAsset: !native,
	};
}
export async function verifyPublicCall(
	ref: Pick<
		Plan,
		"contractId" | "owner" | "networkPassphrase" | "deadline" | "campaignId"
	>,
	approval: Mark,
	txHash: string,
	frozen: string,
	wasm: string,
) {
	const tx = transaction.parse(
		await get(`/transactions/${digest.parse(txHash)}`),
	);
	const checked = await checkHistoricalCall(ref, frozen, tx.envelope_xdr);
	if (
		!tx.successful ||
		tx.hash !== txHash ||
		checked.hash !== txHash ||
		tx.ledger !== approval.sequence ||
		iso(tx.created_at) !== approval.closedAt ||
		approval.closedAt >= ref.deadline
	)
		throw Error("Invalid commitment evidence");
	await verifyReceipt(ref, frozen, wasm, approval.sequence);
	return start(approval);
}
export async function beginScan(
	plan: Plan,
	approval: Mark,
	txHash: string,
	frozen: string,
	wasm: string,
) {
	const tx = transaction.parse(
		await get(`/transactions/${digest.parse(txHash)}`),
	);
	const checked = await inspect(plan, frozen, tx.envelope_xdr, true, true);
	requireHistory(
		tx.successful &&
			tx.hash === txHash &&
			checked.hash === txHash &&
			tx.ledger === approval.sequence &&
			iso(tx.created_at) === approval.closedAt &&
			approval.closedAt < plan.deadline,
	);
	await verifyReceipt(plan, frozen, wasm, approval.sequence);
	return start(approval);
}
const rootSchema = z.object({
	network_passphrase: z.literal(Networks.TESTNET),
	history_latest_ledger: uint,
	history_elder_ledger: uint,
});
async function root() {
	return rootSchema.parse(await get("/"));
}
export async function start(approval: Mark): Promise<Checkpoint> {
	const tip = await latestLedger(),
		info = await root();
	if (
		tip.sequence < approval.sequence ||
		info.history_elder_ledger > approval.sequence
	)
		throw new HistoricalEvidence();
	requireHistory(
		Math.abs(Date.now() - Number(tip.closeTime) * 1000) < 120000 &&
			Math.abs(tip.sequence - info.history_latest_ledger) <= 12 &&
			info.history_elder_ledger <= approval.sequence,
	);
	const anchor = mark(
		await get(`/ledgers/${approval.sequence}`),
		approval.sequence,
	);
	if (anchor.hash !== approval.hash || anchor.closedAt !== approval.closedAt)
		throw new HistoricalEvidence();
	const sequence = Math.min(tip.sequence, info.history_latest_ledger);
	requireHistory(sequence >= approval.sequence);
	const target = mark(await get(`/ledgers/${sequence}`), sequence);
	if (sequence === tip.sequence) requireHistory(tip.id === target.hash);
	return { last: anchor, target, final: false };
}
const records = z.object({
	_embedded: z.object({ records: z.array(z.unknown()) }),
});
export async function scanPage(
	plan: Pick<Plan, "sender" | "rows" | "deadline">,
	checkpoint: Checkpoint,
) {
	address(plan.sender, "sender");
	const { last, target } = checkpoint;
	const info = await root();
	requireHistory(
		info.history_latest_ledger >= target.sequence &&
			info.history_elder_ledger <= last.sequence,
	);
	const count = Math.min(150, target.sequence - last.sequence);
	requireHistory(count >= 0);
	const blocks: Mark[] = [];
	let through = last,
		next: Mark | undefined;
	if (count) {
		const page = records.parse(
			await get(
				`/ledgers?order=asc&limit=${count}&cursor=${BigInt(last.sequence) << 32n}`,
			),
		)._embedded.records;
		requireHistory(page.length === count);
		for (const item of page) {
			const b = mark(item, through.sequence + 1, through);
			if (b.sequence === target.sequence && b.hash !== target.hash)
				throw new HistoricalEvidence();
			if (b.closedAt > plan.deadline) {
				next = b;
				break;
			}
			blocks.push(b);
			through = b;
		}
	}
	let cursor = checkpoint.cursor ?? endToken(last.sequence);
	const payments: Payment[] = [];
	if (blocks.length) {
		const limit = 25;
		const path = `/accounts/${plan.sender}/operations?join=transactions&order=asc&include_failed=true&limit=${limit}&cursor=${token.parse(cursor)}`;
		const ops = records.parse(await get(path))._embedded.records;
		requireHistory(ops.length <= limit);
		let beyond = false;
		for (const raw of ops) {
			const r = record.parse(raw);
			requireHistory(
				BigInt(r.id) > BigInt(cursor) &&
					r.id === r.paging_token &&
					BigInt(r.id) >> 32n === BigInt(r.transaction.ledger),
			);
			cursor = r.id;
			if (r.transaction.ledger > through.sequence) {
				beyond = true;
				continue;
			}
			const b = blocks[r.transaction.ledger - last.sequence - 1];
			requireHistory(b);
			const op = payment(r, b, plan);
			if (op) payments.push(op);
		}
		// Even a short page may have a successor. Require exhaustion or a later ledger.
		if (!beyond && ops.length > 0)
			return { checkpoint: { ...checkpoint, cursor }, payments, done: false };
	}
	const final = !!next || through.closedAt === plan.deadline;
	const updated: Checkpoint = {
		last: through,
		target,
		final,
		...(next ? { next } : {}),
	};
	return {
		checkpoint: updated,
		payments,
		done: final || through.sequence === target.sequence,
	};
}
