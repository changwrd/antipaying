// Independent fixed-schema encoder. No imports from application code.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
function address(version, seed) {
	const data = [version, ...Array(32).fill(seed)];
	let crc = 0;
	for (const byte of data) {
		for (let bit = 7; bit >= 0; bit--) {
			const feedback = ((crc >> 15) ^ (byte >> bit)) & 1;
			crc = ((crc << 1) & 65535) ^ (feedback ? 4129 : 0);
		}
	}
	return [...data, crc & 255, crc >> 8]
		.map((v) => v.toString(2).padStart(8, "0"))
		.join("")
		.replace(
			/.{5}/g,
			(b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[Number.parseInt(b, 2)],
		);
}
const wallets = Array.from({ length: 14 }, (_, i) => address(48, i + 1));
const plan = {
	asset: "native",
	campaignId: "9c8edc9a-c064-407e-8fdf-8ed04fa3b102",
	contractId: address(16, 0),
	deadline: "2030-01-02T00:00:00.000Z",
	networkPassphrase: "Test SDF Network ; September 2015",
	owner: wallets[12],
	rows: wallets.slice(0, 4).map((destination, i) => ({
		amountStroops: "1000000000",
		destination,
		id: `G0${i + 1}`,
	})),
	salt: "0123456789abcdef".repeat(4),
	sender: wallets[11],
	totalStroops: "4000000000",
	version: 2,
};
const sha = (value) => createHash("sha256").update(value, "utf8").digest("hex");
const canonical = JSON.stringify(plan);
const vector = {
	plan,
	wallets,
	canonical,
	digest: sha(canonical),
	key: sha(`antipaying:v2:${plan.campaignId}`),
};
const path = "tests/fixtures/v2.json";
if (process.argv.includes("--generate"))
	writeFileSync(path, `${JSON.stringify(vector, null, 2)}\n`, { flag: "wx" });
assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), vector);
console.log("Independent fixture SHA-256", vector.digest);

const second = {
	...plan,
	contractId: address(16, 1),
	rows: wallets.slice(0, 10).map((destination, i) => ({
		amountStroops: "1000000000",
		destination,
		id: `G${String(i + 1).padStart(2, "0")}`,
	})),
	totalStroops: "10000000000",
};
const demoVector = { plan: second, digest: sha(JSON.stringify(second)) };
const demoPath = "tests/fixtures/v2-ten.json";
if (process.argv.includes("--generate-ten"))
	writeFileSync(demoPath, JSON.stringify(demoVector, null, 2), { flag: "wx" });
assert.deepEqual(JSON.parse(readFileSync(demoPath, "utf8")), demoVector);
assert.notEqual(
	sha(JSON.stringify({ ...plan, networkPassphrase: "invalid" })),
	vector.digest,
);
console.log("Independent ten-award SHA-256", demoVector.digest);
