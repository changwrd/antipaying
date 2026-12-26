import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { inspect, ensure } from "../../stellar/src/envelope.js";
import type { Plan } from "../../domain/src/plan.js";
export function approvalKey(value = process.env.APPROVAL_ENCRYPTION_KEY) {
	ensure(value && /^[a-f0-9]{64}$/.test(value));
	return Buffer.from(value, "hex");
}
// Authenticate organization, canonical digest and transaction identity with each envelope.
export async function hold(
	plan: Plan,
	digest: string,
	org: string,
	expected: string,
	envelope: string,
	key: Buffer,
) {
	const checked = await inspect(plan, digest, envelope, true);
	ensure(checked.hash === expected);
	const iv = randomBytes(12),
		cipher = createCipheriv("aes-256-gcm", key, iv);
	cipher.setAAD(Buffer.from(`${org}:${digest}:${expected}`));
	const bytes = Buffer.concat([
		cipher.update(envelope, "ascii"),
		cipher.final(),
	]);
	return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString("base64");
}
export async function recoverEnvelope(
	plan: Plan,
	digest: string,
	org: string,
	expected: string,
	sealed: string,
	key: Buffer,
) {
	const blob = Buffer.from(sealed, "base64");
	const cipher = createDecipheriv("aes-256-gcm", key, blob.subarray(0, 12));
	cipher.setAuthTag(blob.subarray(12, 28));
	cipher.setAAD(Buffer.from(`${org}:${digest}:${expected}`));
	const envelope = Buffer.concat([
		cipher.update(blob.subarray(28)),
		cipher.final(),
	]).toString("ascii");
	ensure((await inspect(plan, digest, envelope, true)).hash === expected);
	return envelope;
}
