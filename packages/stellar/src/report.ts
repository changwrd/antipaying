import { z } from "zod";
import {
	commitment,
	freezePlan,
	jcs,
	parseUnique,
	TESTNET,
	type Plan,
} from "../../domain/src/plan.js";
import { reconcile } from "../../domain/src/reconcile.js";
import { xlm } from "../../domain/src/validation.js";
import type { Payment } from "./payments.js";
const hex = z.string().regex(/^[a-f0-9]{64}$/),
	time = z.iso.datetime(),
	units = z.string().regex(/^(0|[1-9]\d{0,29})$/);
const mark = z.strictObject({
	sequence: z.int().positive(),
	hash: hex,
	closedAt: time,
});
const totals = z.strictObject({
	approved: units,
	sent: units,
	credited: units,
	outstanding: units,
	excess: units,
	unlisted: units,
});
const header = z.strictObject({
	version: z.literal(1),
	engine: z.literal("stroops-v1"),
	id: z.uuid(),
	generated: time,
	started: time,
	finished: time,
	networkPassphrase: z.literal(TESTNET),
	contractId: z.string().regex(/^C[A-Z2-7]{55}$/),
	owner: z.string().regex(/^G[A-Z2-7]{55}$/),
	campaignId: z.uuid(),
	deadline: time,
	digest: hex,
	transaction: hex,
	approval: mark,
	cutoff: mark,
	next: mark.nullable(),
	status: z.enum(["provisional", "final"]),
	totals,
});
export type Header = z.infer<typeof header>;
const payment = z.strictObject({
	id: z.string().regex(/^[1-9]\d{0,18}$/),
	network: z.literal(TESTNET),
	kind: z.literal("payment"),
	successful: z.literal(true),
	source: z.string(),
	destination: z.string(),
	amountStroops: units,
	asset: z.string().max(80),
	block: hex,
	tx: hex,
	ledger: z.int().positive(),
	closedAt: time,
	unlisted: z.boolean(),
	wrongAsset: z.boolean(),
});
const packet = z.strictObject({
	hash: hex,
	body: z.discriminatedUnion("scope", [
		z.strictObject({ scope: z.literal("summary"), header }),
		z.strictObject({
			scope: z.literal("private"),
			header,
			organization: z.uuid(),
			campaign: z.string().max(200),
			plan: z.unknown(),
			operations: z.array(payment),
			result: z.unknown(),
		}),
	]),
});
export type Result = Exclude<
	ReturnType<typeof reconcile>,
	{ status: "incomplete" }
>;
export type Body =
	| { scope: "summary"; header: Header }
	| {
			scope: "private";
			header: Header;
			organization: string;
			campaign: string;
			plan: Plan;
			operations: Payment[];
			result: Result;
	  };
export type Bundle = { hash: string; body: Body };
export const equal = (a: unknown, b: unknown) => jcs(a) === jcs(b);
export async function pack(body: Body): Promise<Bundle> {
	const bytes = new TextEncoder().encode(jcs(body));
	const digest = await crypto.subtle.digest("SHA-256", bytes);
	return {
		body,
		hash: Array.from(new Uint8Array(digest), (x) =>
			x.toString(16).padStart(2, "0"),
		).join(""),
	};
}
export class Insufficient extends Error {}
function check(ok: unknown): asserts ok {
	if (!ok) throw Error("Invalid report");
}
export async function readBundle(
	text: string,
	expected?: string,
): Promise<Bundle> {
	check(text.length <= 32 * 1024 * 1024);
	const { hash, body } = packet.parse(parseUnique(text));
	check(
		(!expected || expected === hash) &&
			hash === (await pack(body as Body)).hash,
	);
	const h = body.header,
		t = h.totals;
	check(
		BigInt(t.approved) > 0n &&
			BigInt(t.approved) === BigInt(t.credited) + BigInt(t.outstanding) &&
			BigInt(t.sent) ===
				BigInt(t.credited) + BigInt(t.excess) + BigInt(t.unlisted),
	);
	check(
		Date.parse(h.started) <= Date.parse(h.finished) &&
			Date.parse(h.finished) <= Date.parse(h.generated) &&
			h.approval.closedAt < h.deadline &&
			h.cutoff.closedAt <= h.deadline &&
			h.cutoff.sequence >= h.approval.sequence,
	);
	if (
		h.next &&
		(h.next.sequence !== h.cutoff.sequence + 1 || h.next.closedAt <= h.deadline)
	)
		throw new Insufficient();
	if ((h.status === "final") !== (!!h.next || h.cutoff.closedAt === h.deadline))
		throw new Insufficient();
	if (body.scope === "summary") return { hash, body };
	const plan = freezePlan(body.plan);
	check(
		equal(plan, body.plan) &&
			h.digest === (await commitment(plan)).digest &&
			h.owner === plan.owner &&
			h.contractId === plan.contractId &&
			h.campaignId === plan.campaignId &&
			h.deadline === plan.deadline,
	);
	const operations = body.operations;
	const result = reconcile(plan, operations, {
		network: TESTNET,
		history: "complete",
		approval: h.approval,
		cutoff: h.cutoff,
		...(h.next ? { next: h.next } : {}),
	});
	check(
		result.status !== "incomplete" &&
			result.status === h.status &&
			equal(result, body.result) &&
			equal(t, result.totals) &&
			result.eligibleIds.length + result.wrongAssetIds.length ===
				operations.length,
	);
	const listed = new Set(plan.rows.map((r) => r.destination));
	check(
		operations.every(
			(o) =>
				o.wrongAsset === (o.asset !== "native") &&
				o.unlisted === !listed.has(o.destination) &&
				o.closedAt > h.approval.closedAt &&
				o.closedAt <= h.cutoff.closedAt &&
				BigInt(o.id) >> 32n === BigInt(o.ledger),
		),
	);
	return { hash, body: { ...body, plan, result } };
}
export function csv(body: Extract<Body, { scope: "private" }>) {
	const cell = (s: string) =>
		`"${/^[=+@-]/.test(s) ? "'" : ""}${s.replaceAll('"', '""')}"`;
	const amount = (v: string) => xlm(BigInt(v));
	const rows = body.result.rows.map((r) => [
		r.id,
		r.destination,
		...[r.amountStroops, r.received, r.credited, r.outstanding, r.excess].map(
			amount,
		),
		r.status,
		String(r.wrongAsset),
	]);
	const listed = new Set(body.plan.rows.map((r) => r.destination));
	const other = new Map(
		body.result.unlistedPayments.map((r) => [r.destination, r.amountStroops]),
	);
	const wrong = new Set(
		body.operations
			.filter((o) => o.asset !== "native")
			.map((o) => o.destination),
	);
	for (const dest of new Set([...other.keys(), ...wrong]))
		if (!listed.has(dest))
			rows.push([
				"",
				dest,
				"0",
				amount(other.get(dest) ?? "0"),
				"0",
				"0",
				"0",
				"unlisted",
				String(wrong.has(dest)),
			]);
	return `${[
		"obligation_id,destination,approved_xlm,received_xlm,credited_xlm,outstanding_xlm,excess_xlm,status,wrong_asset",
		...rows.map((r) => r.map(cell).join(",")),
	].join("\r\n")}\r\n`;
}
