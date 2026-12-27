import type { Pool } from "pg";
import { commitment, parsePlan, TESTNET } from "../../domain/src/plan.js";
import { reconcile } from "../../domain/src/reconcile.js";
import type { Checkpoint, Mark, Payment } from "../../stellar/src/payments.js";

type Input = {
	job: string;
	campaign: string;
	doc: string;
	digest: string;
	tx: string;
	approval: Mark;
	checkpoint: Checkpoint;
	operations: Payment[];
};
export type Report = Exclude<
	ReturnType<typeof reconcile>,
	{ status: "incomplete" }
>;
export async function calculateSnapshot(input: Input): Promise<Report> {
	const plan = parsePlan(input.doc),
		{ bytes, digest } = await commitment(plan);
	const { last, target, next, final } = input.checkpoint;
	const approval = {
		...input.approval,
		closedAt: new Date(input.approval.closedAt).toISOString(),
	};
	const hex = /^[0-9a-f]{64}$/;
	if (
		plan.campaignId !== input.campaign ||
		digest !== input.digest ||
		new TextDecoder().decode(bytes) !== input.doc ||
		!hex.test(input.tx) ||
		!last ||
		!target ||
		last.sequence > target.sequence ||
		(!final &&
			(last.sequence !== target.sequence ||
				last.hash !== target.hash ||
				last.closedAt !== target.closedAt)) ||
		(next && next.sequence > target.sequence)
	)
		throw Error("Invalid snapshot binding");
	const report = reconcile(plan, input.operations, {
		network: TESTNET,
		approval,
		cutoff: last,
		history: "complete",
		...(next ? { next } : {}),
	});
	if (
		report.status === "incomplete" ||
		final !== (report.status === "final") ||
		report.eligibleIds.length + report.wrongAssetIds.length !==
			input.operations.length ||
		input.operations.some(
			(op) =>
				!hex.test(op.tx) ||
				!hex.test(op.block) ||
				!Number.isFinite(Date.parse(op.closedAt)) ||
				op.closedAt <= approval.closedAt ||
				op.closedAt > last.closedAt ||
				(op.ledger === last.sequence &&
					(op.block !== last.hash || op.closedAt !== last.closedAt)),
		)
	)
		throw Error("Inconsistent scan evidence");
	return report;
}
export async function snapshotStep(pool: Pool) {
	// Claim commits before loading or calculating, so even a process crash consumes a bounded attempt.
	const claim = (
		await pool.query<{ input: { job: string; token: string } | null }>(
			"select ap.snapshot_input() input",
		)
	).rows[0]?.input;
	if (!claim) return false;
	const args = [claim.job, claim.token];
	try {
		const input = (
			await pool.query<{ input: Input }>(
				"select ap.snapshot_data($1,$2) input",
				args,
			)
		).rows[0]?.input;
		if (!input || input.job !== claim.job)
			throw Error("Snapshot input unavailable");
		const report = await calculateSnapshot(input);
		await pool.query("select ap.settle_snapshot($1,$2,$3)", [...args, report]);
		return true;
	} catch (error) {
		// A lost acknowledgment or database outage leaves only the original lease eligible for cleanup.
		await pool
			.query("select ap.settle_snapshot($1,$2,null)", args)
			.catch(() => console.warn("worker.snapshot_lease_unavailable"));
		throw error;
	}
}
