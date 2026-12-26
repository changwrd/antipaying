import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
	TransactionBuilder,
	Account,
	Asset,
	Operation,
	Networks,
	StrKey,
} from "@stellar/stellar-sdk";
import {
	Gap,
	payment,
	scanPage,
	type Mark,
} from "../packages/stellar/src/payments.js";
import { scanMessages } from "../apps/web/lib/scan-messages.js";
const headers = JSON.parse(
	readFileSync("tests/fixtures/scan-headers.json", "utf8"),
);
function mark(index: number): Mark {
	const h = headers[index];
	return {
		sequence: h.sequence,
		hash: h.hash,
		closedAt: new Date(h.closed_at).toISOString(),
	};
}
const checkpoint = { last: mark(0), target: mark(2), final: false };
const key = (n: number) =>
	StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(n));
const sender = key(1),
	destination = key(2),
	plan = { sender, rows: [], deadline: "2026-12-24T18:33:01.000Z" };
function sample(
	asset = Asset.native(),
	source = sender,
	successful = true,
	count = 1,
) {
	const b = new TransactionBuilder(new Account(key(3), "42"), {
		fee: "100",
		networkPassphrase: Networks.TESTNET,
	}).setTimeout(0);
	for (let i = 0; i < count; i++)
		b.addOperation(
			Operation.payment({ source, destination, asset, amount: "0.0000001" }),
		);
	const tx = b.build(),
		hash = Buffer.from(tx.hash()).toString("hex"),
		ledger = mark(1).sequence,
		base = (BigInt(ledger) << 32n) + 4096n,
		created_at = mark(1).closedAt;
	const transaction = {
		ledger,
		paging_token: String(base),
		created_at,
		hash,
		successful,
		envelope_xdr: tx.toXdr(),
		operation_count: count,
	};
	return (i = 1) => ({
		transaction,
		type: "payment",
		id: String(base + BigInt(i)),
		paging_token: String(base + BigInt(i)),
		transaction_hash: hash,
		transaction_successful: successful,
		created_at,
		source_account: source,
		from: source,
		to: destination,
		amount: "0.0000001",
		asset_type: asset.getAssetType(),
		...(asset.isNative()
			? {}
			: { asset_code: asset.getCode(), asset_issuer: asset.getIssuer() }),
	});
}
test("effective source, issued assets, unlisted destinations and exact single stroops", () => {
	const op = payment(sample()(), mark(1), plan);
	assert.equal(op?.amountStroops, "1");
	assert.equal(op?.unlisted, true);
	assert.equal(op?.wrongAsset, false);
	assert.equal(payment(sample(Asset.native(), key(3))(), mark(1), plan), null);
	assert.equal(
		payment(sample(Asset.native(), sender, false)(), mark(1), plan),
		null,
	);
	const wrong = payment(sample(new Asset("USD", key(4)))(), mark(1), plan);
	assert.equal(wrong?.asset, `USD:${key(4)}`);
	assert.equal(wrong?.wrongAsset, true);
});
test("mismatched operation and envelope facts fail closed", () => {
	const r = sample()();
	for (const change of [
		{ id: "1" },
		{ source_account: key(4) },
		{ amount: "1" },
		{ to: key(4) },
		{ asset_type: "credit_alphanum4" },
		{ transaction_hash: "f".repeat(64) },
		{ created_at: mark(2).closedAt },
		{ transaction_successful: false },
	])
		assert.throws(() => payment({ ...r, ...change }, mark(1), plan));
});
function pages(
	t: TestContext,
	ops: (cursor: string) => unknown[],
	blocks = headers.slice(1),
	network: string = Networks.TESTNET,
) {
	t.mock.method(
		globalThis,
		"fetch",
		async (input: string, request: RequestInit) => {
			const url = new URL(input);
			assert.equal(url.origin, "https://horizon-testnet.stellar.org");
			assert.ok(request.signal);
			assert.equal(request.redirect, "error");
			if (url.pathname === "/")
				return Response.json({
					network_passphrase: network,
					history_latest_ledger: mark(2).sequence,
					history_elder_ledger: 1,
				});
			return Response.json({
				_embedded: {
					records:
						url.pathname === "/ledgers"
							? blocks
							: ops(url.searchParams.get("cursor") ?? ""),
				},
			});
		},
	);
}
test("a ledger with multiple payment pages resumes after interruption and stops at deadline", async (t) => {
	const row = sample(Asset.native(), sender, true, 26);
	let calls = 0;
	pages(t, (cursor) => {
		calls++;
		if (calls === 1) return Array.from({ length: 25 }, (_, i) => row(i + 1));
		if (calls === 4) {
			assert.equal(cursor, row(26).id);
			return [];
		}
		assert.equal(cursor, row(25).id);
		if (calls === 2) throw new TypeError("offline");
		return [row(26)];
	});
	const a = await scanPage(plan, checkpoint);
	assert.equal(a.done, false);
	assert.equal(a.payments.length, 25);
	assert.deepEqual(a.checkpoint.last, mark(0));
	await assert.rejects(scanPage(plan, a.checkpoint));
	const b = await scanPage(plan, JSON.parse(JSON.stringify(a.checkpoint)));
	assert.equal(b.done, false);
	const finished = await scanPage(plan, b.checkpoint);
	assert.equal(finished.done, true);
	assert.equal(
		new Set([...a.payments, ...b.payments].map((p) => p.id)).size,
		26,
	);
	assert.deepEqual(finished.checkpoint.next, mark(2));
	assert.deepEqual(finished.checkpoint.last, mark(1));
	assert.equal(finished.checkpoint.final, true);
});
test("missing or reordered ledgers cannot prove absence", async (t) => {
	pages(t, () => [], [headers[2], headers[1]]);
	await assert.rejects(scanPage(plan, checkpoint), Gap);
});
test("wrong network rejected before account access", async (t) => {
	pages(t, () => [], [], "other");
	await assert.rejects(scanPage(plan, checkpoint));
});
test("replayed pagination token never advances coverage", async (t) => {
	const r = sample()();
	pages(t, () => [r, r]);
	await assert.rejects(scanPage(plan, checkpoint), Gap);
});
test("empty provisional range and all nine scan locales", async (t) => {
	pages(t, () => []);
	const b = await scanPage(
		{ ...plan, deadline: "2099-01-01T00:00:00.000Z" },
		checkpoint,
	);
	assert.equal(b.done, true);
	assert.equal(b.checkpoint.final, false);
	assert.deepEqual(b.payments, []);
	for (const line of Object.values(scanMessages))
		assert.equal(line.split("|").filter(Boolean).length, 9);
});
import {
	epoch,
	HistoricalEvidence,
	checkAnchor,
} from "../packages/stellar/src/epoch.js";
test("Testnet reset, missing history and reused ledger heights fail closed", () => {
	const anchor = { sequence: epoch.sequence, hash: epoch.hash };
	assert.doesNotThrow(() => checkAnchor(epoch.sequence + 10, anchor));
	assert.throws(
		() => checkAnchor(epoch.sequence - 1, anchor),
		HistoricalEvidence,
	);
	for (const bad of [
		null,
		{ ...anchor, hash: "0".repeat(64) },
		{ ...anchor, sequence: epoch.sequence + 1 },
	])
		assert.throws(
			() => checkAnchor(epoch.sequence + 10, bad),
			HistoricalEvidence,
		);
});
