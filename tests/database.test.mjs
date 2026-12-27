import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { sql } from "drizzle-orm";
import { Store, hash } from "../dist/packages/db/src/service.js";
const url = process.env.TEST_ADMIN_URL;
if (
	!url ||
	new URL(url).pathname !== "/antipaying_test" ||
	new URL(url).hostname !== "127.0.0.1"
)
	throw Error("Disposable test cluster required");
const db = new Client({ connectionString: url });
await db.connect();
const store = new Store(
	process.env.DATABASE_URL,
	process.env.IDENTITY_DATABASE_URL,
	1,
);
after(async () => {
	await store.close();
	await db.end();
});
const { plan } = JSON.parse(readFileSync("tests/fixtures/v2.json", "utf8"));
const user = async (name, mfa = true) => {
	const id = randomUUID(),
		email = `${name}@example.org`;
	return { id, email, token: await store.issue(id, email, mfa) };
};
const owner = await user("owner"),
	other = await user("other"),
	writer = await user("writer"),
	reader = await user("reader", false);
const a = await store.create(owner.token, "A", "foundation", "O");
const b = await store.create(other.token, "B", "foundation", "B");
const invite = (who, role) =>
	store.run(owner.token, a, (w) =>
		w.manage("invite", null, who.email, null, role),
	);
const draft = {
	name: "Round",
	sender: plan.sender,
	budget: "400",
	deadline: "2099-01-01T00:00:00.000Z",
	revision: 0,
	bytes: Buffer.from(
		[
			"obligation_id,destination,amount",
			...plan.rows.map((r) => [r.id, r.destination, "100"].join(",")),
		].join("\n"),
	),
};
const save = (d) => store.run(writer.token, a, (w) => w.save(d));
const read = (u, o) => store.run(u.token, o, (w) => w.list());
let id;
test("opaque sessions expire, sign out and recover", async () => {
	const temp = await user("temp");
	await store.logout(temp.token);
	await assert.rejects(read(temp, ""));
	const token = await store.issue(temp.id, temp.email, false);
	await db.query(
		"update ap.sessions set touched=now()-interval '31 minutes' where token=$1",
		[hash(token)],
	);
	await assert.rejects(read({ token }, ""));
	await store.recover(temp.id);
	assert.equal(
		(await db.query("select from ap.sessions where person=$1", [temp.id]))
			.rowCount,
		0,
	);
	await store.throttle("test", 1);
	await assert.rejects(store.throttle("test", 1));
});
test("MFA required for ownership and membership administration", async () => {
	await assert.rejects(store.create(reader.token, "bad", "x", "x"));
	const weak = await store.issue(owner.id, owner.email, false);
	await assert.rejects(read({ token: weak }, a));
});
test("email-bound invitation expires and cannot be replayed", async () => {
	const cancelled = await invite(writer, "distributor");
	await assert.rejects(invite(writer, "reviewer"));
	const pending = (await store.run(owner.token, a, (w) => w.team())).invites[0];
	await store.run(owner.token, a, (w) =>
		w.manage("cancel", pending.id, null, null, null),
	);
	await assert.rejects(store.join(writer.token, cancelled));
	const old = await invite(writer, "distributor");
	await db.query("update ap.invitations set expires=now()-interval '1 hour'");
	await assert.rejects(store.join(writer.token, old));
	const valid = await invite(writer, "distributor");
	await assert.rejects(store.join(reader.token, valid));
	assert.equal(await store.join(writer.token, valid), a);
	await assert.rejects(store.join(writer.token, valid));
	await store.join(reader.token, await invite(reader, "reviewer"));
});
test("no self promotion or removal of last owner", async () => {
	for (const [u, action] of [
		[writer, "assign"],
		[owner, "revoke"],
		[owner, "assign"],
	])
		await assert.rejects(
			store.run(u.token, a, (w) =>
				w.manage(action, u.id, null, null, u === writer ? "owner" : "reviewer"),
			),
		);
	assert.deepEqual(await read(owner, a), []);
});
test("CSV validation and draft persistence across pool restart", async () => {
	await assert.rejects(save({ ...draft, budget: "399" }));
	await assert.rejects(store.run(reader.token, a, (w) => w.save(draft)));
	id = await save(draft);
	const fresh = new Store(
		process.env.DATABASE_URL,
		process.env.IDENTITY_DATABASE_URL,
	);
	try {
		assert.equal(
			(await fresh.run(reader.token, a, (w) => w.detail(id))).rows.length,
			4,
		);
	} finally {
		await fresh.close();
	}
	await save({ ...draft, id, revision: 1, name: "Corrected" });
	await assert.rejects(save({ ...draft, id, revision: 1 }));
	assert.equal(
		(await store.run(owner.token, a, (w) => w.detail(id))).history.length,
		2,
	);
});
test("real RLS denies forged tenant and pooled connection leakage", async () => {
	assert.equal((await read(owner, a)).length, 1);
	assert.deepEqual(await read(other, b), []);
	await assert.rejects(read(other, a));
	await assert.rejects(store.run(other.token, b, (w) => w.detail(id)));
	await store.run(other.token, b, async (_, q) => {
		await q(sql`select set_config('ap.org',${a},true)`);
		assert.deepEqual(await q(sql`select * from campaigns`), []);
	});
	assert.equal((await store.pool.query("select * from campaigns")).rowCount, 0);
	await assert.rejects(store.pool.query("select * from sessions"));
	await assert.rejects(store.pool.query("update snapshots set final=true"));
});
test("audit failure rolls back new draft", async () => {
	await db.query(
		"alter table ap.audit_events add constraint reject_event check(action<>'draft') not valid",
	);
	try {
		await assert.rejects(save(draft));
	} finally {
		await db.query("alter table ap.audit_events drop constraint reject_event");
	}
	assert.equal((await read(owner, a)).length, 1);
});
test("missing trust blocks submission, concurrent freeze has one winner", async () => {
	const submit = (s) => s.run(writer.token, a, (w) => w.submit(id, 2));
	await assert.rejects(submit(store));
	await db.query(
		"update ap.organizations set trusted_owner=$1,contract=$2 where id=$3",
		[plan.owner, plan.contractId, a],
	);
	const second = new Store(
		process.env.DATABASE_URL,
		process.env.IDENTITY_DATABASE_URL,
	);
	try {
		await assert.rejects(submit(store));
		await store.run(writer.token, a, (_, q) =>
			q(
				sql`insert into wallet_proofs(org,person,address) values(tenant(),actor(),${plan.sender})`,
			),
		);
		const result = await Promise.allSettled([submit(store), submit(second)]);
		assert.equal(
			result.filter((x) => x.status === "fulfilled").length,
			1,
			result.map((x) => String(x.reason)).join(","),
		);
	} finally {
		await second.close();
	}
	await assert.rejects(save({ ...draft, id, revision: 2 }));
	await assert.rejects(
		store.run(owner.token, a, (_, q) => q(sql`delete from frozen`)),
	);
	assert.equal((await read(owner, a))[0].state, "review");
});
test("approval RPC requires proof, tenant and a fresh request hash, then blocks ambiguous replay", async () => {
	const h = "a".repeat(64),
		next = "b".repeat(64);
	const step = (action, expected = h, person = owner, scope = a) =>
		store.run(person.token, scope, (_, q) =>
			q(
				sql`select approval_step(${id},${expected},${action},now()+interval '1 minute',null,null,null)`,
			),
		);
	await assert.rejects(step("reserve"));
	await store.run(owner.token, a, (_, q) =>
		q(
			sql`insert into wallet_proofs(org,person,address) values(tenant(),actor(),${plan.owner})`,
		),
	);
	await assert.rejects(step("reserve", h, other, b));
	await step("reserve");
	await assert.rejects(step("signed", next));
	await step("cancel");
	await assert.rejects(step("reserve"));
	await step("reserve", next);
	await step("signed", next);
	const hold = (expected) =>
		store.run(owner.token, a, (_, q) =>
			q(sql`select hold_signature(${id},${expected},${"x".repeat(80)})`),
		);
	await assert.rejects(hold(h));
	await hold(next);
	await hold(next);
	await assert.rejects(
		store.run(owner.token, a, (_, q) =>
			q(sql`select * from approval_payloads`),
		),
	);
	const count = async () =>
		Number(
			(await db.query("select count(*) from ap.approval_payloads")).rows[0]
				.count,
		);
	assert.equal(await count(), 1);
	const review = async (hash) =>
		(
			await store.run(owner.token, a, (_, q) =>
				q(sql`select review_signature(${id},${hash}) payload`),
			)
		)[0].payload;
	assert.equal(await review(h), null);
	assert.equal(await review(next), "x".repeat(80));
	const claim = (hash) =>
		store.run(owner.token, a, (_, q) =>
			q(sql`select claim_submission(${id},${hash})`),
		);
	await assert.rejects(claim(h));
	const results = await Promise.allSettled([claim(next), claim(next)]);
	assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
	await assert.rejects(claim(next));
	assert.equal(await review(next), null);
	await assert.rejects(step("cancel", next));
	await assert.rejects(step("reserve", "c".repeat(64)));
	await assert.rejects(step("confirmed", next));
	const resetOwner = async () => {
		await store.protectReset(owner.id, owner.email, async () => {});
		owner.token = await store.issue(
			owner.id,
			owner.email,
			true,
			await store.generation(owner.email),
		);
	};
	await resetOwner();
	await assert.rejects(hold(next));
	await assert.rejects(claim(next));
	await assert.rejects(step("reserve", "d".repeat(64)));
	await step("failed", next);
	const exposed = "e".repeat(64);
	await step("reserve", exposed);
	await step("signed", exposed);
	await hold(exposed);
	await resetOwner();
	assert.equal(await review(exposed), null);
	await assert.rejects(hold(exposed));
	await assert.rejects(claim(exposed));
	await assert.rejects(step("reserve", "d".repeat(64)));
	await step("failed", exposed);
	assert.equal(await count(), 0);
	await store.run(owner.token, a, (_, q) => q(sql`delete from wallet_proofs`));
});
test("concurrent approval reservations have one winner without signing", async () => {
	const reserve = () =>
		db.query(
			"insert into ap.approval_attempts(org,campaign,signer) values($1,$2,$3)",
			[a, id, owner.id],
		);
	const second = new Client({ connectionString: url });
	await second.connect();
	try {
		const result = await Promise.allSettled([
			reserve(),
			second.query(
				"insert into ap.approval_attempts(org,campaign,signer) values($1,$2,$3)",
				[a, id, owner.id],
			),
		]);
		assert.equal(result.filter((x) => x.status === "fulfilled").length, 1);
	} finally {
		await second.end();
	}
	await db.query("delete from ap.approval_attempts");
	await store.run(owner.token, a, (w) =>
		w.manage("assign", writer.id, null, null, "owner"),
	);
	await assert.rejects(
		db.query(
			"insert into ap.approval_attempts(org,campaign,signer) values($1,$2,$3)",
			[a, id, writer.id],
		),
		{ code: "42501" },
	);
	await assert.rejects(read(writer, a));
});
test("revocation between job read and commit prevents persistence", async () => {
	const initial = await read(reader, a);
	assert.equal(initial.length, 1);
	await store.run(owner.token, a, (w) =>
		w.manage("revoke", reader.id, null, null, null),
	);
	await assert.rejects(
		store.run(reader.token, a, (_, q) =>
			q(sql`select record_event('job',${id})`),
		),
	);
	assert.equal(
		(await db.query("select from ap.audit_events where action='job'")).rowCount,
		0,
	);
});

test("team directory, organization editing and audit remain scoped", async () => {
	await store.run(owner.token, a, async (w) => {
		await w.manage("profile", null, "updated", "ngo", null);
		assert.equal((await w.team()).members.length, 2);
		assert.equal((await w.activity())[0].action, "profile");
	});
	assert.equal(
		(await store.run(other.token, b, (w) => w.team())).members.length,
		1,
	);
});

test("dashboard aggregates only current revisions across pages and isolates organizations", async () => {
	const lead = await user("dashboard-owner"),
		editor = await user("dashboard-editor");
	const org = await store.create(lead.token, "Overview", "fund", "Lead");
	const overview = () => store.run(lead.token, org, (w) => w.overview());
	assert.equal((await overview()).summary.budget, "0");
	const invitation = await store.run(lead.token, org, (w) =>
		w.manage("invite", null, editor.email, null, "distributor"),
	);
	await store.join(editor.token, invitation);
	await store.run(editor.token, org, async (w) => {
		for (let i = 0; i < 21; i++) await w.save(draft);
		const campaign = (await w.list())[0];
		await w.save({
			...draft,
			id: campaign.id,
			revision: 1,
			budget: "0.0000001",
			bytes: Buffer.from(
				`obligation_id,destination,amount\nR,${plan.rows[0].destination},0.0000001`,
			),
		});
	});
	const result = await overview();
	assert.deepEqual(result.summary, {
		count: 21,
		drafts: 21,
		reviews: 0,
		budget: "80000000001",
	});
	assert.equal(result.recent.length, 5);
	assert.equal(result.activity.length, 5);
	await assert.rejects(store.run(other.token, org, (w) => w.overview()));
	assert.equal(
		(await store.run(other.token, b, (w) => w.overview())).summary.count,
		0,
	);
});

test("wallet proof is session-bound, expiring, single-use and scoped to authorized membership", async () => {
	const { Keypair } = await import("@stellar/stellar-sdk");
	const { walletAction, linkedWallet } = await import(
		"../dist/packages/db/src/wallet.js"
	);
	const member = await user("proof"),
		outsider = await user("outside");
	const org = await store.create(member.token, "Wallet A", "fund", "test");
	const second = await store.create(member.token, "Wallet B", "fund", "test");
	const key = Keypair.random(),
		address = key.publicKey(),
		site = "http://localhost:3000";
	const act = (
		action,
		signature = "",
		token = member.token,
		scope = org,
		origin = site,
	) =>
		store.run(token, scope, (w, q) =>
			walletAction(w, q, origin, action, address, signature),
		);
	const sign = (message) =>
		Buffer.from(key.signMessage(message)).toString("base64");
	const read = (scope = org) =>
		store.run(member.token, scope, (_, q) => linkedWallet(q));
	await assert.rejects(act("challenge", "", outsider.token));
	const first = await act("challenge");
	assert.ok(
		first.message.includes(member.id) &&
			first.message.includes(org) &&
			first.message.includes(address) &&
			first.message.includes(site) &&
			first.message.includes("Test SDF Network"),
	);
	const proof = sign(first.message);
	const alternate = await store.issue(member.id, member.email, true);
	assert.equal((await act("verify", proof, alternate)).ok, false);
	assert.equal((await act("verify", proof, member.token, second)).ok, false);
	assert.equal(
		(await act("verify", proof, member.token, org, "https://example.org")).ok,
		false,
	);
	assert.equal((await act("verify", sign(`${first.message}!`))).ok, false);
	assert.equal((await act("verify", proof)).ok, false);
	const expired = await act("challenge");
	await db.query("update ap.wallet_challenges set expires=now() where org=$1", [
		org,
	]);
	assert.equal((await act("verify", sign(expired.message))).ok, false);
	const fresh = await act("challenge");
	assert.notEqual(first.message, fresh.message);
	assert.equal((await act("verify", sign(fresh.message))).ok, true);
	assert.equal(await read(), address);
	assert.equal(await read(second), null);
	assert.equal(
		(
			await db.query("select trusted_owner from ap.organizations where id=$1", [
				org,
			])
		).rows[0].trusted_owner,
		null,
	);
	const invitation = await store.run(member.token, org, (w) =>
		w.manage("invite", null, outsider.email, null, "reviewer"),
	);
	await store.join(outsider.token, invitation);
	assert.equal(
		await store.run(outsider.token, org, (_, q) => linkedWallet(q)),
		null,
	);
	assert.equal((await act("remove", "", outsider.token)).ok, false);
	const duplicate = await act("challenge", "", outsider.token);
	assert.equal(
		(await act("verify", sign(duplicate.message), outsider.token)).ok,
		false,
	);
	assert.equal(await read(), address);
	assert.equal((await act("remove")).ok, true);
	assert.equal(await read(), null);
	assert.equal((await act("verify", sign(fresh.message))).ok, false);
	assert.deepEqual(
		(
			await db.query(
				"select action from ap.audit_events where org=$1 and action like 'wallet_%' order by at",
				[org],
			)
		).rows.map((r) => r.action),
		["wallet_verified", "wallet_removed"],
	);
});

test("reviewer scan leases survive restart, isolate evidence and reject stale or revoked writers", async () => {
	const reviewer = await user("scan-reader", false);
	await store.join(reviewer.token, await invite(reviewer, "reviewer"));
	const tx = "d".repeat(64);
	const attempt = (
		await db.query(
			"insert into ap.approval_attempts(org,campaign,signer,state,expected_hash) values($1,$2,$3,'confirmed',$4) returning id",
			[a, id, owner.id, tx],
		)
	).rows[0].id;
	await db.query("insert into ap.commitments values($1,$2,$3,$4,10,$5,now())", [
		a,
		id,
		attempt,
		tx,
		"e".repeat(64),
	]);
	const request = (rid, person = reviewer) =>
		store.run(
			person.token,
			a,
			async (_, q) =>
				(await q(sql`select request_scan(${id},${rid}) id`))[0].id,
		);
	await assert.rejects(request(randomUUID(), owner));
	const rid = randomUUID(),
		job = await request(rid);
	assert.equal(await request(rid), job);
	assert.equal(await request(randomUUID()), job);
	await assert.rejects(
		store.run(reviewer.token, a, (_, q) => q(sql`select take_scan()`)),
	);
	const take = async () =>
		(await db.query("select ap.take_scan() job")).rows[0].job;
	const last = {
		sequence: 11,
		hash: "c".repeat(64),
		closedAt: new Date(Date.now() + 10000).toISOString(),
	};
	const save = (j, state, ops = []) =>
		db.query("select ap.save_scan($1,$2,$3,$4,$5)", [
			j.id,
			j.lease,
			state,
			{ cursor: "111", last, target: last, final: false },
			JSON.stringify(ops),
		]);
	await db.query("set role ap_scan");
	const first = await take();
	assert.equal(first.id, job);
	assert.equal(await take(), null);
	await db.query("reset role");
	await db.query(
		"update ap.scan_jobs set lease_until=now()-interval '1 second' where id=$1",
		[job],
	);
	const resumed = await take();
	assert.notEqual(resumed.lease, first.lease);
	await assert.rejects(save(first, "complete"));
	const op = {
		network: plan.networkPassphrase,
		source: plan.sender,
		kind: "payment",
		successful: true,
		id: "47244644353",
		wrongAsset: false,
		unlisted: false,
		ledger: 11,
		asset: "native",
		closedAt: last.closedAt,
		block: last.hash,
		tx: "a".repeat(64),
		destination: plan.rows[0].destination,
		amountStroops: "1",
	};
	await save(resumed, "more", [op, op]);
	const next = await take();
	assert.equal(next.checkpoint.cursor, "111");
	await save(next, "complete", [op]);
	const { snapshotStep } = await import("../dist/packages/db/src/snapshot.js");
	const { Pool } = await import("pg");
	const pool = new Pool({ connectionString: url, options: "-c role=ap_scan" });
	try {
		assert.deepEqual(
			(await Promise.all([snapshotStep(pool), snapshotStep(pool)])).sort(),
			[false, true],
		);
		assert.equal(await snapshotStep(pool), false);
	} finally {
		await pool.end();
	}
	await assert.rejects(
		store.run(reviewer.token, a, (_, q) => q(sql`delete from snapshots`)),
	);
	await assert.rejects(
		store.run(reviewer.token, a, (_, q) => q(sql`select snapshot_input()`)),
	);
	assert.equal(
		(await store.run(reviewer.token, a, (w) => w.overview())).coverage.credited,
		"1",
	);
	const { scanView } = await import("../dist/packages/db/src/scan.js");
	const view = () => store.run(reviewer.token, a, (_, q) => scanView(q, id));
	assert.equal((await view()).rows.length, 1);
	assert.equal((await view()).good.id, job);
	assert.equal(
		(await store.run(other.token, b, (_, q) => scanView(q, id))).latest,
		undefined,
	);
	await assert.rejects(
		store.run(reviewer.token, a, (_, q) => q(sql`delete from operations`)),
	);
	await request(randomUUID());
	await save(await take(), "complete", [{ ...op, amountStroops: "2" }]);
	assert.equal((await view()).latest.state, "incomplete");
	assert.equal((await view()).snapshot.report.totals.credited, "1");
	assert.equal((await view()).snapshot.report.status, "provisional");
	assert.equal((await view()).snapshot.operations.length, 1);
	const { reportAction, reportList } = await import(
		"../dist/packages/db/src/reports.js"
	);
	const { readBundle, pack, csv } = await import(
		"../dist/packages/stellar/src/report.js"
	);
	const { verify, pins } = await import(
		"../dist/packages/stellar/src/replay.js"
	);
	const [record] = await store.run(reviewer.token, a, (_, q) =>
		reportList(q, id),
	);
	const note = (who, org = a, dest = op.destination) =>
		store.run(who.token, org, (_, q) =>
			q(
				sql`select annotate(${record.snapshot},${dest},'reviewed','Internal observation')`,
			),
		);
	await assert.rejects(note(owner));
	await assert.rejects(note(other, b));
	await assert.rejects(note(reviewer, a, "unknown"));
	await note(reviewer);
	await assert.rejects(
		store.run(reviewer.token, a, (_, q) =>
			q(sql`update review_notes set body='changed'`),
		),
	);
	assert.equal(
		(
			await store.run(owner.token, a, (_, q) =>
				q(sql`select body from review_notes`),
			)
		)[0].body,
		"Internal observation",
	);
	assert.equal(
		(
			await store.run(other.token, b, (_, q) =>
				q(sql`select body from review_notes`),
			)
		).length,
		0,
	);
	assert.equal((await view()).snapshot.report.totals.credited, "1");
	const act = (who, action, org = a) =>
		store.run(who.token, org, (_, q) =>
			reportAction(q, record.snapshot, `report.${action}`),
		);
	await assert.rejects(act(writer, "issue"));
	await assert.rejects(act(owner, "issue"));
	await assert.rejects(act(other, "open", b));
	await assert.rejects(
		store.run(reviewer.token, a, (_, q) =>
			q(
				sql`select audit_body(${record.snapshot},gen_random_uuid(),now(),true)`,
			),
		),
	);
	const original = (await act(reviewer, "issue")).bundle;
	assert.deepEqual((await act(reviewer, "issue")).bundle, original);
	const text = JSON.stringify(original),
		body = original.body,
		h = body.header;
	assert.equal((await readBundle(text)).hash, original.hash);
	assert.equal(body.result.totals.credited, "1");
	assert.match(csv(body), /0\.0000001/);
	assert(!text.includes("@example.org"));
	assert.equal((await act(owner, "open")).bundle.body.scope, "summary");
	await assert.rejects(act(reviewer, "share"));
	const shared = await act(owner, "share");
	const lookup = async () =>
		(
			await store.pool.query("select ap.public_summary($1) body", [
				hash(shared.token),
			])
		).rows[0].body;
	const publicBody = await lookup();
	assert.deepEqual(publicBody, shared.bundle.body);
	for (const sensitive of [
		body.organization,
		body.plan.salt,
		op.destination,
		op.source,
		op.tx,
		reviewer.email,
		body.campaign,
	])
		assert(!JSON.stringify(publicBody).includes(sensitive));
	await act(owner, "revoke");
	assert.equal(await lookup(), null);
	await assert.rejects(
		store.run(owner.token, a, (_, q) => q(sql`delete from reports`)),
	);
	const trust = { ...pins, owner: h.owner, contract: h.contractId };
	const fixture = {
		verifyPublicCall: async (_ref, approval, tx) => {
			assert.equal(tx, h.transaction);
			return { last: approval, target: h.cutoff, final: false };
		},
		scanPage: async () => ({
			done: true,
			checkpoint: { last: h.cutoff, target: h.cutoff, final: false },
			payments: structuredClone(body.operations),
		}),
	};
	const replay = async (b) =>
		verify(JSON.stringify(await pack(b)), undefined, undefined, trust, fixture);
	assert.equal((await replay(body)).status, "scanProvisional");
	const { HistoricalEvidence } = await import(
		"../dist/packages/stellar/src/epoch.js"
	);
	for (const stage of ["verifyPublicCall", "scanPage"]) {
		const lost = await verify(text, undefined, undefined, trust, {
			...fixture,
			[stage]: async () => {
				throw new HistoricalEvidence();
			},
		});
		assert.equal(lost.status, "historicalEvidence");
		assert.equal(lost.integrity, true);
		assert.equal(lost.complete, false);
	}
	assert.equal((await replay(publicBody)).status, "insufficient");
	for (const change of [
		(b) => {
			b.header.totals.sent = "99";
		},
		(b) => {
			b.operations[0].amountStroops = "3";
		},
		(b) => {
			b.operations[0].tx = "b".repeat(64);
		},
		(b) => {
			b.header.transaction = "b".repeat(64);
		},
		(b) => {
			b.header.networkPassphrase = "other";
		},
		(b) => {
			b.header.contractId = `C${"A".repeat(55)}`;
		},
		(b) => {
			b.plan.rows[0].amountStroops = "1";
		},
	]) {
		const changed = structuredClone(body);
		change(changed);
		assert.equal((await replay(changed)).status, "invalidReport");
	}
	const premature = structuredClone(body);
	premature.header.status = "final";
	assert.equal((await replay(premature)).status, "insufficient");
	assert.equal(
		(
			await verify(text, undefined, undefined, trust, {
				...fixture,
				scanPage: async () => {
					throw new TypeError("offline");
				},
			})
		).status,
		"verifyOffline",
	);
	assert.equal(
		(await store.run(other.token, b, (_, q) => scanView(q, id))).snapshot,
		undefined,
	);
	assert.equal((await view()).good.id, job);
	await request(randomUUID());
	const outage = await take();
	let retryJob = outage;
	for (let i = 1; i <= 4; i++) {
		await save(retryJob, "retry");
		if (i < 4) {
			const retry = (
				await db.query(
					"select failures,run_after>clock_timestamp() waiting from ap.scan_jobs where id=$1",
					[outage.id],
				)
			).rows[0];
			assert.deepEqual(retry, { failures: i, waiting: true });
			assert.equal(await take(), null);
			await db.query("update ap.scan_jobs set run_after=now() where id=$1", [
				outage.id,
			]);
			retryJob = await take();
			assert.notEqual(retryJob.lease, outage.lease);
		}
	}
	assert.equal((await view()).latest.state, "incomplete");
	assert.equal((await view()).snapshot.job, job);
	await request(randomUUID());
	const stalled = await take();
	await save(stalled, "complete", [op]);
	const workers = new Pool({
		connectionString: url,
		options: "-c role=ap_scan",
	});
	try {
		const claim = async () =>
			(await workers.query("select ap.snapshot_input() item")).rows[0].item;
		const claims = (await Promise.all([claim(), claim()])).filter(Boolean);
		assert.equal(claims.length, 1);
		const original = claims[0];
		assert.equal(original.job, stalled.id);
		await db.query(
			"update ap.scan_jobs set snapshot_until=now()-interval '1 second' where id=$1",
			[stalled.id],
		);
		const replacement = await claim();
		assert.notEqual(replacement.token, original.token);
		const fail = (lease) =>
			workers.query("select ap.settle_snapshot($1,$2,null)", [
				lease.job,
				lease.token,
			]);
		await assert.rejects(fail(original));
		await fail(replacement);
		assert.equal(await claim(), null);
		await assert.rejects(
			workers.query("select ap.save_snapshot($1,null)", [stalled.id]),
		);
		for (let attempt = 3; attempt <= 4; attempt++) {
			await db.query(
				"update ap.scan_jobs set snapshot_after=now() where id=$1",
				[stalled.id],
			);
			await fail(await claim());
		}
		assert.equal((await view()).good.blocked, true);
		assert.equal(
			(await workers.query("select ap.worker_health() h")).rows[0].h
				.quarantined,
			1,
		);
		await request(randomUUID());
		const fresh = await take();
		await save(fresh, "complete", [op]);
		assert.equal(await snapshotStep(workers), true);
		assert.equal((await view()).snapshot.job, fresh.id);
		assert.equal((await view()).snapshot.report.totals.credited, "1");
		assert.equal(await claim(), null);
	} finally {
		await workers.end();
	}
	await request(randomUUID());
	const abandoned = await take();
	await store.run(owner.token, a, (w) =>
		w.manage("revoke", reviewer.id, null, null, null),
	);
	await save(abandoned, "complete", [{ ...op, id: "222" }]);
	assert.equal(
		(
			await db.query("select state from ap.scan_jobs where id=$1", [
				abandoned.id,
			])
		).rows[0].state,
		"failed",
	);
	assert.equal(
		(await db.query("select from ap.operations where operation_id='222'"))
			.rowCount,
		0,
	);
});
test("recovery invalidates all sessions before change, survives outage and blocks stale logins", async () => {
	const u = await user("interrupted");
	const stale = await store.generation(u.email);
	const second = await store.issue(u.id, u.email, false, stale);
	await assert.rejects(
		store.protectReset(u.id, u.email, async () => {
			await assert.rejects(read(u, ""));
			await assert.rejects(read({ token: second }, ""));
			throw Error("interruption");
		}),
		/interruption/,
	);
	const during = await store.generation(u.email);
	await assert.rejects(store.issue(u.id, u.email, true, during));
	let mid;
	await store.protectReset(u.id, u.email, async () => {
		mid = (
			await db.query("select auth_generation from ap.users where id=$1", [u.id])
		).rows[0].auth_generation;
	});
	await assert.rejects(store.issue(u.id, u.email, true, mid));
	await assert.rejects(store.issue(u.id, u.email, true, stale));
	await assert.rejects(store.issue(u.id, u.email, true, during));
	assert.ok(
		await store.issue(u.id, u.email, true, await store.generation(u.email)),
	);
});
test("membership revocation invalidates concurrent sign-in and both active sessions", async () => {
	const u = await user("revoked");
	const org = await store.create(u.token, "Independent", "foundation", "U");
	const peer = await user("isolated");
	await store.join(
		peer.token,
		await store.run(u.token, org, (w) =>
			w.manage("invite", null, peer.email, null, "reviewer"),
		),
	);
	const version = await store.generation(peer.email);
	const token = await store.issue(peer.id, peer.email, true, version);
	await store.run(u.token, org, (w) =>
		w.manage("revoke", peer.id, null, null, null),
	);
	await assert.rejects(read(peer, ""));
	await assert.rejects(read({ token }, ""));
	await assert.rejects(store.issue(peer.id, peer.email, true, version));
});
test("competing verified distributors in separate tenants cannot share a frozen sender", async () => {
	const { StrKey } = await import("@stellar/stellar-sdk");
	const sender = StrKey.encodeEd25519PublicKey(Buffer.alloc(32, 71));
	const make = async (name) => {
		const lead = await user(`${name}lead`);
		const member = await user(`${name}member`);
		const org = await store.create(lead.token, name, "fund", "lead");
		await store.join(
			member.token,
			await store.run(lead.token, org, (w) =>
				w.manage("invite", null, member.email, null, "distributor"),
			),
		);
		await db.query(
			"update ap.organizations set trusted_owner=$1,contract=$2 where id=$3",
			[plan.owner, plan.contractId, org],
		);
		const run = (fn) => store.run(member.token, org, fn);
		const campaign = await run((w) => w.save({ ...draft, sender }));
		await run((_, q) =>
			q(
				sql`insert into wallet_proofs(org,person,address) values(tenant(),actor(),${sender})`,
			),
		);
		return {
			campaign,
			run,
			freeze: (connection = store) =>
				connection.run(member.token, org, (w) => w.submit(campaign, 1)),
		};
	};
	const tenants = [await make("east"), await make("west")];
	const second = new Store(
		process.env.DATABASE_URL,
		process.env.IDENTITY_DATABASE_URL,
	);
	let results;
	try {
		results = await Promise.allSettled([
			tenants[0].freeze(),
			tenants[1].freeze(second),
		]);
	} finally {
		await second.close();
	}
	assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
	const winner = tenants[results.findIndex((r) => r.status === "fulfilled")],
		loser = tenants.find((t) => t !== winner);
	assert.equal(
		(await loser.run((w) => w.detail(loser.campaign))).version.state,
		"draft",
	);
	assert.equal(
		(
			await loser.run((_, q) =>
				q(sql`select campaign from frozen where campaign=${winner.campaign}`),
			)
		).length,
		0,
	);
	await assert.rejects(
		winner.run((w) => w.save({ ...draft, id: winner.campaign, revision: 1 })),
	);
	await winner.run((_, q) => q(sql`delete from wallet_proofs`));
	await assert.rejects(loser.freeze());
	await assert.rejects(loser.run((_, q) => q(sql`select worker_health()`)));
});
test("Settings isolate session handles and enforce recent MFA", async () => {
	const u = await user("settings"),
		v = await user("neighbor"),
		second = await store.issue(u.id, u.email, false);
	const settings = (token) =>
		store.run(
			token,
			"",
			async (_, q) => (await q(sql`select my_settings() s`))[0].s,
		);
	const change = (token, name, id) =>
		store.run(token, "", (_, q) =>
			q(sql`select change_settings(${name},${id})`),
		);
	await change(u.token, "Example", null);
	const info = await settings(u.token);
	assert.equal(info.display, "Example");
	assert.equal(info.sessions.length, 2);
	const remote = info.sessions.find((s) => !s.current).id,
		local = info.sessions.find((s) => s.current).id;
	await assert.rejects(change(v.token, null, remote));
	await assert.rejects(change(second, null, local));
	await assert.rejects(change(u.token, null, local));
	await change(u.token, null, remote);
	await assert.rejects(settings(second));
	assert.equal((await settings(u.token)).sessions.length, 1);
});

test("runtime access checks enforce least privilege on all three logins", async () => {
	const { assertAccess, runtimeConnection } = await import(
		"../dist/packages/db/src/connection.js"
	);
	const { Pool } = await import("pg");
	for (const [role, url] of [
		["ap_app", process.env.DATABASE_URL],
		["ap_identity", process.env.IDENTITY_DATABASE_URL],
		["ap_scan", process.env.SCAN_DATABASE_URL],
	]) {
		const target = process.env.TEST_OPENSSL
			? `${url.replace("127.0.0.1", "localhost")}?sslmode=verify-full`
			: url;
		const pool = new Pool(runtimeConnection(target, role));
		try {
			const client = await pool.connect();
			try {
				await assertAccess(client, role);
				await assert.rejects(
					assertAccess(client, role === "ap_scan" ? "ap_app" : "ap_scan"),
				);
				if (process.env.TEST_OPENSSL)
					assert.equal(
						(
							await client.query(
								"select ssl from pg_stat_ssl where pid=pg_backend_pid()",
							)
						).rows[0].ssl,
						true,
					);
			} finally {
				client.release();
			}
		} finally {
			await pool.end();
		}
	}
	await db.query("begin");
	try {
		await db.query("alter role ap_app bypassrls");
		const client = new Client({ connectionString: process.env.DATABASE_URL });
		await client.connect();
		try {
			await db.query("commit");
			await assert.rejects(assertAccess(client, "ap_app"));
		} finally {
			await client.end();
		}
	} finally {
		await db.query("rollback");
		await db.query("alter role ap_app nobypassrls");
	}
});
