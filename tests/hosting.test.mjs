import { test } from "node:test";
import assert from "node:assert/strict";
import { connection } from "../dist/packages/db/src/connection.js";
import { runBatch } from "../apps/worker/batch.mjs";
test("remote connections reject TLS downgrade, URL overrides, wrong roles and shared poolers", () => {
	const base = "postgresql://ap_app:fixture@demo.example.org/db";
	const suffix = "?sslmode=verify-full";
	const secure = connection(base + suffix, "ap_app");
	assert.equal(secure.ssl.rejectUnauthorized, true);
	assert.equal(secure.host, "demo.example.org");
	for (const value of [
		base,
		`${base}?sslmode=require`,
		`${base + suffix}&sslmode=disable`,
		`${base + suffix}&options=bad`,
		base.replace("ap_app", "ap_identity") + suffix,
		base.replace("demo.", "demo-pooler.") + suffix,
		base.replace("demo.example.org", "aws.pooler.supabase.com") + suffix,
	])
		assert.throws(() => connection(value, "ap_app"));
});
test("batch stops on idle, respects claim limits, never reports completion and propagates interruptions", async () => {
	const yes = async () => true,
		no = async () => false;
	assert.deepEqual(await runBatch(no, no), { scanSteps: 0, snapshotSteps: 0 });
	assert.deepEqual(await runBatch(yes, yes), {
		scanSteps: 12,
		snapshotSteps: 12,
	});
	let elapsed = 0;
	assert.deepEqual(
		await runBatch(
			async () => {
				elapsed = 91000;
				return true;
			},
			yes,
			() => elapsed,
		),
		{ scanSteps: 1, snapshotSteps: 0 },
	);
	await assert.rejects(
		runBatch(async () => {
			throw Error("interrupted");
		}, no),
	);
});
