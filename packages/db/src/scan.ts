import type { Pool } from "pg";
import { sql } from "drizzle-orm";
import { ZodError } from "zod";
import { commitment, parsePlan } from "../../domain/src/plan.js";
import { ValidationError } from "../../domain/src/validation.js";
import { trust } from "../../stellar/src/commit.js";
import { TestnetError } from "../../stellar/src/index.js";
import {
	beginScan,
	Gap,
	scanPage,
	type Checkpoint,
	type Mark,
	type Payment,
} from "../../stellar/src/payments.js";
import type { Query } from "./service.js";
import { HistoricalEvidence, requireEpoch } from "../../stellar/src/epoch.js";
type Job = {
	id: string;
	org: string;
	campaign: string;
	lease: string;
	doc: string;
	digest: string;
	tx: string;
	approval: Mark;
	checkpoint: Checkpoint | null;
};
export async function scanStep(pool: Pool, config: string) {
	const job = (
		await pool.query<{ job: Job | null }>("select ap.take_scan() job")
	).rows[0]?.job;
	if (!job) return false;
	let progress = job.checkpoint,
		observations: Payment[] = [],
		outcome = "more";
	try {
		const plan = parsePlan(job.doc),
			{ bytes, digest } = await commitment(plan);
		if (
			new TextDecoder().decode(bytes) !== job.doc ||
			plan.campaignId !== job.campaign ||
			digest !== job.digest
		)
			throw new Gap();
		const wasm = trust(plan, job.org, config);
		if (!progress) {
			progress = await beginScan(
				plan,
				{
					...job.approval,
					closedAt: new Date(job.approval.closedAt).toISOString(),
				},
				job.tx,
				digest,
				wasm,
			);
		} else {
			await requireEpoch(plan.contractId);
			const page = await scanPage(plan, progress);
			progress = page.checkpoint;
			observations = page.payments;
			if (page.done) outcome = "complete";
		}
	} catch (error) {
		if (
			error instanceof HistoricalEvidence ||
			error instanceof Gap ||
			error instanceof ValidationError ||
			error instanceof ZodError
		)
			outcome = "gap";
		else if (
			error instanceof TypeError ||
			error instanceof TestnetError ||
			error instanceof DOMException
		)
			outcome = "retry";
		else outcome = "failed";
	}
	if (outcome === "retry" || outcome === "gap" || outcome === "failed")
		console.warn("worker.scan", { outcome });
	await pool.query("select ap.save_scan($1,$2,$3,$4,$5)", [
		job.id,
		job.lease,
		outcome,
		progress,
		JSON.stringify(observations),
	]);
	return true;
}
type Status = {
	id: string;
	state: string;
	finished: string | null;
	pages: number;
	checkpoint: Checkpoint | null;
	mine: boolean;
};
export async function scanView(q: Query, campaign: string, page = 0) {
	const [latest] = await q<Status>(
		sql`select id,state,finished,pages,checkpoint,actor=actor() mine from scan_jobs where campaign=${campaign} order by started desc limit 1`,
	);
	const [good] = await q<{
		blocked: boolean;
		finished: string;
		checkpoint: Checkpoint;
		id: string;
	}>(
		sql`select id,finished,checkpoint,snapshot_attempts=4 and (snapshot_until is null or snapshot_until<=now()) and not exists(select from snapshots where job=scan_jobs.id and engine='stroops-v1') blocked from scan_jobs where campaign=${campaign} and state='complete' order by finished desc limit 1`,
	);
	const rows = latest
		? await q<{ evidence: Payment; total: number }>(
				sql`select o.evidence||jsonb_build_object('unlisted',s.unlisted) evidence,count(*) over()::int total from scan_observations s join operations o using(org,network,operation_id) where s.campaign=${campaign} and s.job=${latest.id} order by o.ledger,o.operation_id::numeric limit 25 offset ${page * 25}`,
			)
		: [];
	const [snapshot] = await q<{
		job: string;
		id: string;
		cutoff: string;
		report: import("./snapshot.js").Report;
		operations: Payment[];
	}>(
		sql`select x.id,x.job,x.cutoff,x.result->'report' report,coalesce((select jsonb_agg(o.evidence order by o.ledger,o.operation_id) from scan_observations s join operations o using(org,network,operation_id) where s.org=x.org and s.campaign=x.campaign and s.job=x.job),'[]'::jsonb) operations from snapshots x join scan_jobs j on j.id=x.job and j.org=x.org where x.campaign=${campaign} and x.engine='stroops-v1' order by x.cutoff desc,j.finished desc limit 1`,
	);
	return { latest, good, rows, page, snapshot };
}
