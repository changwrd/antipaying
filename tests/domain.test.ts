import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
	canonicalBytes,
	commitment,
	contractKey,
	freezePlan,
	importCsv,
	parsePlan,
	randomSalt,
	reconcile,
	stroops,
	TESTNET,
	xlm,
	type Coverage,
	type Operation,
} from "../packages/domain/src/index.js";
const vector = JSON.parse(readFileSync("tests/fixtures/v2.json", "utf8"));
const base = freezePlan(vector.plan);
const wallet = (i: number): string => vector.wallets[i - 1];
const ledger = (sequence: number, day: string) => ({
	sequence,
	hash: String(sequence).padStart(64, "0"),
	closedAt: `2030-01-${day}T00:00:00.000Z`,
});
const coverage: Coverage = {
	network: TESTNET,
	history: "complete",
	approval: ledger(10, "01"),
	cutoff: ledger(11, "02"),
};
function payment(
	id: number,
	to: number,
	amount = "100",
	changes: Partial<Operation> = {},
): Operation {
	return {
		network: TESTNET,
		id: String(id),
		successful: true,
		ledger: 11,
		source: base.sender,
		kind: "payment",
		asset: "native",
		destination: wallet(to),
		amountStroops: String(stroops(amount)),
		...changes,
	};
}
const four = [
	payment(1, 1),
	payment(2, 2, "60"),
	payment(3, 3),
	payment(4, 3),
	payment(5, 11, "25"),
];
const ten = freezePlan({
	...base,
	totalStroops: "10000000000",
	rows: Array.from({ length: 10 }, (_, i) => ({
		id: `G${String(i + 1).padStart(2, "0")}`,
		destination: wallet(i + 1),
		amountStroops: "1000000000",
	})),
});
const demo = [
	...Array.from({ length: 6 }, (_, i) => payment(i + 1, i + 1)),
	payment(7, 7, "60"),
	payment(8, 8),
	payment(9, 8),
	payment(10, 10, "100", { asset: `USD:${wallet(14)}` }),
	payment(11, 11, "25"),
];
for (const [plan, ops, expected] of [
	[base, four, [400, 385, 260, 140, 100, 25]],
	[ten, demo, [1000, 885, 760, 240, 100, 25]],
] as const) {
	test(`synthetic fixture ${expected[0]} XLM`, () => {
		const result = reconcile(plan, ops, coverage);
		assert.equal(result.status, "final");
		const [approved, sent, credited, outstanding, excess, unlisted] =
			expected.map((v) => String(BigInt(v) * 10000000n));
		assert.deepEqual(result.totals, {
			approved,
			sent,
			credited,
			outstanding,
			excess,
			unlisted,
		});
		assert.deepEqual(
			result.rows.map((r) => r.status),
			plan === base
				? ["matched", "partial", "overpaid", "missing"]
				: [
						...Array(6).fill("matched"),
						"partial",
						"overpaid",
						"missing",
						"missing",
					],
		);
		assert.equal(result.rows.at(-1)?.wrongAsset, plan === ten);
		assert.deepEqual(result.wrongAssetIds, plan === ten ? ["10"] : []);
		assert.deepEqual(result.unlistedPayments, [
			{ destination: wallet(11), amountStroops: "250000000" },
		]);
		assert.deepEqual(reconcile(plan, [...ops].reverse(), coverage), result);
		assert.deepEqual(reconcile(plan, [...ops, ...ops], coverage), {
			...result,
			duplicateIds: ops.map((o) => o.id).sort(),
		});
	});
}
test("same transaction retains distinct operation IDs and ignores duplicate pages", () => {
	const first = payment(4294967297, 1, "60"),
		second = payment(4294967298, 1, "40");
	const r = reconcile(base, [first, second, first], coverage);
	assert.equal(r.rows?.[0]?.status, "matched");
	assert.equal(r.status, "final");
	assert.equal(r.eligibleIds.length, 2);
	assert.deepEqual(r.duplicateIds, ["4294967297"]);
});
test("one stroop above and below plus wrong asset alongside native", () => {
	const r = reconcile(
		base,
		[
			payment(1, 1, "99.9999999"),
			payment(2, 2, "100.0000001"),
			payment(3, 1, "20", { asset: `XLM:${wallet(14)}` }),
		],
		coverage,
	);
	assert.equal(r.rows?.[0]?.outstanding, "1");
	assert.equal(r.rows?.[0]?.wrongAsset, true);
	assert.equal(r.rows?.[1]?.excess, "1");
	assert.equal(r.totals?.sent, "2000000000");
});
test("only successful direct payments after approval through cutoff", () => {
	const ops = [
		payment(1, 1, "100", { ledger: 10 }),
		payment(2, 2, "100", { ledger: 12 }),
		payment(3, 3, "100", { successful: false }),
		payment(4, 4, "100", { source: wallet(14) }),
		payment(5, 1),
	];
	const result = reconcile(base, ops, coverage);
	assert.equal(result.status, "final");
	assert.deepEqual(result.eligibleIds, ["5"]);
});
test("deadline coverage requires a boundary and supports provisional pending", () => {
	const early = {
		...coverage,
		cutoff: { ...ledger(11, "01"), closedAt: "2030-01-01T23:59:59.000Z" },
	};
	const r = reconcile(base, [], early);
	assert.equal(r.status, "provisional");
	assert.equal(r.rows?.[0]?.status, "pending");
	assert.equal(
		reconcile(base, [], { ...early, next: ledger(12, "03") }).status,
		"final",
	);
	assert.equal(
		reconcile(base, [], { ...early, next: ledger(13, "03") }).status,
		"incomplete",
	);
});
for (const history of ["gap", "reset", "outage", "unresolved"] as const)
	test(`${history} never implies nonpayment`, () => {
		assert.deepEqual(reconcile(base, four, { ...coverage, history }), {
			status: "incomplete",
			reason: history,
			totals: null,
			rows: null,
		});
	});
test("fail closed on conflicting, malformed, unsupported or mixed evidence", () => {
	for (const op of [
		{ network: "other" },
		{ kind: "path_payment_strict_send" },
		{ amountStroops: "-1" },
		{ destination: "M123" },
		{ id: "" },
		{ ledger: 0 },
		{ asset: "" },
		{ amountStroops: "1" },
	]) {
		assert.equal(
			reconcile(base, [payment(1, 1), payment(1, 1, "100", op)], coverage)
				.status,
			"incomplete",
		);
		if (!("amountStroops" in op && op.amountStroops === "1"))
			assert.equal(
				reconcile(base, [payment(1, 1, "100", op)], coverage).status,
				"incomplete",
			);
	}
	for (const c of [
		{ network: "other" },
		{ cutoff: ledger(11, "03") },
		{ cutoff: { ...coverage.cutoff, hash: coverage.approval.hash } },
	])
		assert.equal(
			reconcile(base, [], { ...coverage, ...c }).status,
			"incomplete",
		);
});

test("exact decimal conversion, limits and rejection", () => {
	for (const s of [
		"0.0000001",
		"1",
		"900719925.4740993",
		"922337203685.4775807",
	])
		assert.equal(stroops(xlm(stroops(s))), stroops(s));
	for (const s of [
		"0",
		"-1",
		"0.00000001",
		"1e2",
		"1,2",
		"1.",
		"+1",
		" 1",
		"922337203685.4775808",
	])
		assert.throws(() => stroops(s));
});
const header = "obligation_id,destination,amount";
const settings = {
	budget: "1",
	sender: base.sender,
	deadline: base.deadline,
	nowMs: 0,
};
const csv = (s: string, budget = "1") =>
	importCsv(new TextEncoder().encode(s), { ...settings, budget });
const good = `ID,${wallet(1)},1`;
test("quoted UTF-8 CSV and deterministic ASCII order", () => {
	const rows = csv(
		header +
			"\r\nz," +
			wallet(1) +
			',0.9999999\r\n"A","' +
			wallet(2) +
			'","0.0000001"\r\n',
	);
	assert.deepEqual(
		rows.map((r) => r.id),
		["A", "z"],
	);
	assert.equal(rows[0]?.amountStroops, "1");
});
test("CSV rejects bad schema, addresses, self payment, IDs, row limits and totals", () => {
	const corrupt =
		wallet(1).slice(0, -1) + (wallet(1).endsWith("A") ? "B" : "A");
	for (const s of [
		header,
		`amount,amount,amount\n${good}`,
		`${header},x\n${good},y`,
		...[
			`${good},extra`,
			`"${good}`,
			`bad id,${wallet(1)},1`,
			`X,${corrupt},1`,
			`X,${base.sender},1`,
			`X,${base.contractId},1`,
			`X,${wallet(1)},1e0`,
			Array(501).fill(good).join("\n"),
		].map((v) => `${header}\n${v}`),
	])
		assert.throws(() => csv(s));
	assert.throws(() => csv(`${header}\n${good}`, "2"), /mismatch/);
	assert.throws(
		() => csv(`${header}\n${good}\nID,${wallet(2)},1`, "2"),
		/row 3 obligation_id duplicate/,
	);
	assert.throws(
		() => csv(`${header}\n${good}\nB,${wallet(1)},1`, "2"),
		/row 3 destination/,
	);
	assert.throws(() => importCsv(new Uint8Array(102401), settings), /100 KiB/);
	assert.throws(() => importCsv(Uint8Array.of(255), settings), /UTF-8/);
	assert.throws(
		() =>
			importCsv(new Uint8Array(), {
				...settings,
				nowMs: Date.parse(base.deadline),
			}),
		/future/,
	);
});
test("v2 canonical bytes and key match independent golden vector", async () => {
	const input = parsePlan(
		JSON.stringify({ ...base, rows: [...base.rows].reverse() }),
	);
	assert.equal(
		new TextDecoder().decode(canonicalBytes(input)),
		vector.canonical,
	);
	assert.equal((await commitment(input)).digest, vector.digest);
	assert.equal(
		Buffer.from(await contractKey(base.campaignId)).toString("hex"),
		vector.key,
	);
	assert.ok(
		Object.isFrozen(input) &&
			Object.isFrozen(input.rows) &&
			Object.isFrozen(input.rows[0]),
	);
	assert.match(randomSalt(), /^[a-f0-9]{64}$/);
	assert.notEqual(randomSalt(), randomSalt());
});
test("commitment binds one stroop, recipient, identities, campaign, salt and time", async () => {
	for (const change of [
		{
			totalStroops: "4000000001",
			rows: base.rows.map((r, i) =>
				i ? r : { ...r, amountStroops: "1000000001" },
			),
		},
		{
			rows: base.rows.map((r, i) =>
				i ? r : { ...r, destination: wallet(14) },
			),
		},
		{ owner: wallet(14) },
		{ sender: wallet(14) },
		{ campaignId: "9c8edc9a-c064-407e-8fdf-8ed04fa3b103" },
		{ salt: randomSalt() },
		{ deadline: "2030-01-02T00:00:00.001Z" },
	]) {
		assert.notEqual(
			(await commitment(freezePlan({ ...base, ...change }))).digest,
			vector.digest,
		);
	}
});
test("rejects unknown or duplicate fields, invalid scope, malformed schedules", () => {
	for (const change of [
		{ version: 1 },
		{ asset: "USD" },
		{ owner: base.sender },
		{ contractId: wallet(1) },
		{ networkPassphrase: "other" },
		{ campaignId: base.campaignId.toUpperCase() },
		{ salt: "a" },
		{ extra: 1 },
		{ totalStroops: "04000000000" },
		{ deadline: "2030-02-31T00:00:00.000Z" },
		{ rows: [base.rows[0], base.rows[0]] },
		{ rows: [{ ...base.rows[0], extra: 1 }] },
	])
		assert.throws(() => freezePlan({ ...base, ...change }));
	assert.throws(
		() => parsePlan(`{"ver\\u0073ion":2,${vector.canonical.slice(1)}`),
		/duplicate/,
	);
	assert.throws(
		() => parsePlan(vector.canonical.replace('"id":', '"id":"x","id":')),
		/duplicate/,
	);
});

test("ten-award golden digest and contract binding", async () => {
	const expected = JSON.parse(
		readFileSync("tests/fixtures/v2-ten.json", "utf8"),
	);
	const second = freezePlan({ ...ten, contractId: expected.plan.contractId });
	assert.deepEqual(second, expected.plan);
	assert.equal((await commitment(second)).digest, expected.digest);
	assert.notEqual((await commitment(ten)).digest, expected.digest);
});
test("sparse input cannot bypass canonical validation", () => {
	const rows = [...base.rows];
	rows.length += 1;
	assert.throws(() => freezePlan({ ...base, rows }));
});
import {
	Address,
	StrKey,
	Keypair,
	SorobanDataBuilder,
	TransactionBuilder,
	Operation as StellarOperation,
	Networks,
	xdr,
} from "@stellar/stellar-sdk";
import {
	draft as buildCommit,
	signingLimit,
	testnetPolicy,
	inspect,
} from "../packages/stellar/src/envelope.js";
import { randomBytes } from "node:crypto";
import { hold, recoverEnvelope } from "../packages/db/src/signature.js";
import {
	freshApproval,
	simulateApproval,
	verifiedContract,
	expiredWithoutReceipt,
	prepare,
	confirm,
	trust,
} from "../packages/stellar/src/commit.js";
test("dashboard rejects mismatched organization bindings before RPC", async () => {
	const org = base.campaignId,
		row = { trusted_owner: base.owner, contract: base.contractId };
	const config = JSON.stringify({
		[org]: {
			owner: base.owner,
			contract: base.contractId,
			wasm: "a".repeat(64),
		},
	});
	assert.equal(await verifiedContract(org, undefined, config), null);
	await assert.rejects(
		verifiedContract(org, { ...row, trusted_owner: base.sender }, config),
	);
	await assert.rejects(
		verifiedContract(org, { ...row, contract: base.sender }, config),
	);
	await assert.rejects(verifiedContract(org, row, "{}"));
	assert.throws(() =>
		trust({ ...base, networkPassphrase: "other" }, org, config),
	);
});
test("fee exception requires the approved Testnet deployment and owner", () => {
	const plan = {
		...base,
		contractId: testnetPolicy.contractId,
		owner: testnetPolicy.owner,
	};
	assert.equal(signingLimit(plan), 80000000n);
	assert.equal(signingLimit({ ...plan, owner: base.owner }), 1000000n);
	assert.equal(
		signingLimit({ ...plan, contractId: base.contractId }),
		1000000n,
	);
	assert.throws(() =>
		signingLimit({
			...plan,
			networkPassphrase: "other" as typeof base.networkPassphrase,
		}),
	);
});
test("approval pins are independent of the schedule and tenant", () => {
	const config = JSON.stringify({
		[base.campaignId]: {
			owner: base.owner,
			contract: base.contractId,
			wasm: "a".repeat(64),
		},
	});
	assert.equal(trust(base, base.campaignId, config), "a".repeat(64));
	assert.throws(() => trust(base, "other", config));
	assert.throws(() =>
		trust({ ...base, owner: base.sender }, base.campaignId, config),
	);
	assert.throws(() =>
		trust({ ...base, contractId: base.sender }, base.campaignId, config),
	);
});
test("commit XDR binds digest, network, source authorization and single invocation", async (t) => {
	const key = Keypair.random(),
		plan = freezePlan({
			...base,
			owner: key.publicKey(),
			deadline: new Date(Date.now() + 600000).toISOString(),
		});
	const { digest } = await commitment(plan);
	const raw = await buildCommit(plan, digest, "10");
	const op = raw.operations[0];
	assert.ok(
		op?.type === "invokeHostFunction" &&
			op.func.type === "hostFunctionTypeInvokeContract",
	);
	const auth = new xdr.SorobanAuthorizationEntry({
		credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
		rootInvocation: new xdr.SorobanAuthorizedInvocation({
			function:
				xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
					op.func.value,
				),
			subInvocations: [],
		}),
	});
	const build = (
		entries: xdr.SorobanAuthorizationEntry[],
		networkPassphrase: string = Networks.TESTNET,
		extra = false,
	) => {
		const b = TransactionBuilder.cloneFrom(raw, {
			networkPassphrase,
			sorobanData: new SorobanDataBuilder().build(),
		})
			.clearOperations()
			.addOperation(
				StellarOperation.invokeHostFunction({ func: op.func, auth: entries }),
			);
		if (extra)
			b.addOperation(
				StellarOperation.invokeHostFunction({ func: op.func, auth: entries }),
			);
		return b.build();
	};
	// Exercise wire decoding and fee assembly with an isolated, synthetic RPC transport.
	const contract = new Address(plan.contractId).toScAddress();
	const instance = xdr.ScVal.scvContractInstance(
		new xdr.ScContractInstance({
			executable: xdr.ContractExecutable.contractExecutableWasm(
				new Uint8Array(32),
			),
			storage: [
				new xdr.ScMapEntry({
					key: xdr.ScVal.scvSymbol("owner"),
					val: new Address(plan.owner).toScVal(),
				}),
			],
		}),
	);
	const entry = xdr.LedgerEntryData.contractData(
		new xdr.ContractDataEntry({
			contract,
			ext: xdr.ExtensionPoint.v0(),
			key: xdr.ScVal.scvLedgerKeyContractInstance(),
			durability: xdr.ContractDataDurability.persistent,
			val: instance,
		}),
	);
	const acct = xdr.LedgerEntryData.account(
		new xdr.AccountEntry({
			accountId: xdr.PublicKey.publicKeyTypeEd25519(
				StrKey.decodeEd25519PublicKey(plan.owner),
			),
			balance: 100000000n,
			seqNum: 10n,
			numSubEntries: 0,
			inflationDest: null,
			flags: 0,
			homeDomain: "",
			thresholds: new Uint8Array(4),
			signers: [],
			ext: xdr.AccountEntryExt.v0(),
		}),
	);
	let failedEnvelope = "";
	let minimum = "1500";
	let recovery = false,
		empty = false,
		oldest = 900;
	t.mock.method(globalThis, "fetch", async (_: string, init: RequestInit) => {
		const { method, params } = JSON.parse(String(init.body));
		const answer = (result: unknown) =>
			Response.json({ jsonrpc: "2.0", id: 1, result });
		if (method === "getNetwork")
			return answer({ passphrase: Networks.TESTNET });
		if (method === "getTransaction")
			return answer({
				status: failedEnvelope ? "FAILED" : "NOT_FOUND",
				envelopeXdr: failedEnvelope,
				ledger: 99,
				txHash: params.hash,
				latestLedger: 100,
				oldestLedger: 80,
				latestLedgerCloseTime: "1001",
				oldestLedgerCloseTime: String(oldest),
			});
		if (method === "getLedgerEntries") {
			const key = params.keys[0];
			const value =
				xdr.LedgerKey.fromXdr(key, "base64").type === "account" ? acct : entry;
			return answer({
				latestLedger: 100,
				entries: [{ key, xdr: value.toXdr("base64") }],
			});
		}
		assert.equal(method, "simulateTransaction");
		if (recovery)
			return answer({
				latestLedger: 101,
				results: [
					{
						xdr: (empty
							? xdr.ScVal.scvVoid()
							: xdr.ScVal.scvVec([xdr.ScVal.scvU32(99)])
						).toXdr("base64"),
					},
				],
			});
		return answer({
			latestLedger: 100,
			minResourceFee: minimum,
			transactionData: new SorobanDataBuilder()
				.setResourceFee(minimum)
				.build()
				.toXdr("base64"),
			results: [
				{
					auth: [auth.toXdr("base64")],
					xdr: xdr.ScVal.scvU32(101).toXdr("base64"),
				},
			],
		});
	});
	await assert.rejects(prepare(plan, digest, "f".repeat(64)));
	const simulation = await prepare(plan, digest, "0".repeat(64));
	assert.equal(String(simulation.fee), "1600");
	const fresh = (end: number) =>
		freshApproval(
			plan,
			digest,
			"0".repeat(64),
			simulation.envelope,
			simulation.hash,
			end,
		);
	assert.equal(await fresh(simulation.end), true);
	assert.equal(await fresh(simulation.end - 1), false);
	assert.equal(
		(await confirm(plan, digest, "0".repeat(64), simulation.hash)).state,
		"unknown",
	);
	minimum = "999900";
	assert.equal(
		(await simulateApproval(plan, digest, "0".repeat(64))).state,
		"ready",
	);
	for (const fee of ["999901", "68876654"]) {
		minimum = fee;
		await assert.rejects(
			prepare(plan, digest, "0".repeat(64)),
			/signing limit/,
		);
		assert.deepEqual(await simulateApproval(plan, digest, "0".repeat(64)), {
			state: "feeLimit",
			fee: String(BigInt(fee) + 100n),
			limit: "1000000",
		});
	}
	recovery = true;
	const expired = () =>
		expiredWithoutReceipt(plan, "0".repeat(64), simulation.hash, 1000);
	assert.equal(await expired(), false); // missing history
	oldest = 700;
	assert.equal(await expired(), false); // receipt present
	empty = true;
	assert.equal(await expired(), true);
	assert.equal(
		await expiredWithoutReceipt(plan, "0".repeat(64), simulation.hash, 1001),
		false,
	); // close time equals expiry
	failedEnvelope = simulation.envelope;
	const failed = () => confirm(plan, digest, "0".repeat(64), simulation.hash);
	empty = false;
	assert.equal((await failed()).state, "unknown");
	empty = true;
	assert.equal((await failed()).state, "failed");
	failedEnvelope = "";
	const valid = build([auth]);
	const checked = await inspect(plan, digest, valid.toXdr());
	valid.sign(key);
	const preflight = () =>
		freshApproval(
			plan,
			digest,
			"0".repeat(64),
			valid.toXdr(),
			checked.hash,
			checked.end,
			true,
		);
	assert.equal(await preflight(), true);
	empty = false;
	assert.equal(await preflight(), false);
	const encryptionKey = randomBytes(32);
	const sealed = await hold(
		plan,
		digest,
		"org",
		checked.hash,
		valid.toXdr(),
		encryptionKey,
	);
	assert.equal(
		await recoverEnvelope(
			plan,
			digest,
			"org",
			checked.hash,
			sealed,
			encryptionKey,
		),
		valid.toXdr(),
	);
	await assert.rejects(
		recoverEnvelope(
			plan,
			digest,
			"another",
			checked.hash,
			sealed,
			encryptionKey,
		),
	);
	await assert.rejects(
		hold(plan, digest, "org", "f".repeat(64), valid.toXdr(), encryptionKey),
	);
	await assert.rejects(
		hold(
			plan,
			digest,
			"org",
			checked.hash,
			build([auth]).toXdr(),
			encryptionKey,
		),
	);
	assert.equal(
		(await inspect(plan, digest, valid.toXdr(), true)).hash,
		checked.hash,
	);
	await assert.rejects(inspect(plan, "0".repeat(64), valid.toXdr(), true));
	await assert.rejects(inspect(plan, digest, build([]).toXdr()));
	await assert.rejects(inspect(plan, digest, build([auth, auth]).toXdr()));
	await assert.rejects(
		inspect(plan, digest, build([auth], Networks.TESTNET, true).toXdr()),
	);
	const wrong = build([auth], "unrelated offline network");
	wrong.sign(key);
	await assert.rejects(inspect(plan, digest, wrong.toXdr(), true));
	await assert.rejects(
		buildCommit(
			{ ...plan, deadline: "2000-01-01T00:00:00.000Z" },
			digest,
			"10",
		),
	);
});
