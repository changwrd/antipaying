import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { seal, open, derive, drill } from "../scripts/recovery.mjs";
test("backup authentication rejects truncation, substitution and wrong keys", () => {
	const key = randomBytes(32),
		data = randomBytes(81),
		record = seal(data, key);
	assert.deepEqual(open(record, key), data);
	assert(!seal(data, key).equals(record));
	for (const i of [0, 8, 20, record.length - 1]) {
		const bad = Buffer.from(record);
		bad[i] ^= 1;
		assert.throws(() => open(bad, key));
	}
	assert.throws(() => open(record.subarray(0, -1), key));
	assert.throws(() => open(record, randomBytes(32)));
});
test("portable escrow authenticates independently of Windows", () => {
	const pass = randomBytes(32),
		salt = randomBytes(16),
		key = randomBytes(32),
		file = seal(key, derive(pass, salt));
	assert.deepEqual(open(file, derive(pass, salt)), key);
	assert.throws(() => open(file, derive(randomBytes(32), salt)));
	assert.throws(() => derive(Buffer.alloc(0), salt));
});
test("restore refuses the development database before reading a backup", async () => {
	let calls = 0;
	const db = {
		query: async () => {
			calls++;
			return { rows: [{ name: "antipaying_dev", port: 54821 }] };
		},
	};
	await assert.rejects(drill(db, `private/backups/${"a".repeat(36)}.apbak`));
	assert.equal(calls, 1);
});
