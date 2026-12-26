import { sql } from "drizzle-orm";
import { parsePlan, commitment } from "../../domain/src/plan.js";
import { broadcastOnce } from "../../stellar/src/index.js";
import {
	inspect,
	signingLimit,
	testnetPolicy,
} from "../../stellar/src/envelope.js";
import { approvalKey, hold, recoverEnvelope } from "./signature.js";
import {
	freshApproval,
	expiredWithoutReceipt,
	confirm,
	simulateApproval,
	trust,
} from "../../stellar/src/commit.js";
import { linkedWallet } from "./wallet.js";
import { Denied, type Query, type Workspace } from "./service.js";
export class ApprovalDenied extends Denied {
	constructor(
		readonly reason:
			| "approvalMfa"
			| "approvalWallet"
			| "approvalTrust"
			| "approvalLock"
			| "staleQuote"
			| "approvalSchedule",
		status = 403,
	) {
		super(status);
	}
}
export async function approval(
	w: Workspace,
	q: Query,
	id: string,
	action: string,
	expected: string,
	envelope = "",
	confirmation = "",
) {
	if (w.session.orgs.find((o) => o.id === w.org)?.role !== "owner")
		throw new Denied(403);
	if (!w.session.mfa || !w.session.fresh)
		throw new ApprovalDenied("approvalMfa");
	const [row] = await q<{
		doc: string;
		digest: string;
		state: string | null;
		expected: string | null;
		end: number | null;
	}>(
		sql`select convert_from(f.canonical,'UTF8') doc,f.digest,a.state,a.expected_hash expected,extract(epoch from a.expires)::integer as "end" from frozen f join organizations o on o.id=f.org join campaigns c on c.id=f.campaign left join approval_attempts a on a.campaign=c.id and a.state<>'failed' where c.id=${id} and c.author<>actor() and c.state='review' and o.contract=f.contract and o.trusted_owner=f.owner_key`,
	);
	if (!row) throw new Denied(404);
	const plan = parsePlan(row.doc),
		{ digest, bytes } = await commitment(plan);
	if (
		plan.campaignId !== id ||
		digest !== row.digest ||
		new TextDecoder().decode(bytes) !== row.doc
	)
		throw new ApprovalDenied("approvalSchedule");
	if ((await linkedWallet(q)) !== plan.owner)
		throw new ApprovalDenied("approvalWallet");
	let wasm: string;
	try {
		wasm = trust(plan, w.org);
	} catch {
		throw new ApprovalDenied("approvalTrust", 503);
	}
	if (row.state === "confirmed") return { state: "confirmed" };
	if (action === "approval.prepare") {
		if (row.state === "unknown")
			return { state: "unknown", hash: row.expected };
		approvalKey();
		if (row.state === "pending" && row.end && row.end * 1000 > Date.now())
			throw new ApprovalDenied("approvalLock", 409);
		const prepared = await simulateApproval(plan, digest, wasm);
		if (prepared.state === "feeLimit") return prepared;
		const [attempt] = await q<{ id: string }>(
			sql`select approval_step(${id},${prepared.hash},'reserve',to_timestamp(${prepared.end}),null,null,null) id`,
		);
		return {
			...prepared,
			state: "pending",
			salt: plan.salt,
			request: attempt?.id,
		};
	}
	if (!expected || expected !== row.expected) throw new Denied(409);
	if (action === "approval.submit") {
		if (
			row.state !== "unknown" ||
			!row.end ||
			envelope ||
			confirmation !== `submit:${expected}`
		)
			throw new Denied(409);
		if (
			w.org !== "56da2388-8db1-4d9e-9ca1-0afd763ec6c5" ||
			plan.owner !== testnetPolicy.owner ||
			plan.contractId !== testnetPolicy.contractId ||
			wasm !==
				"9daa3caba0e2fcf8c487f99820b1a321a6c21661ba558e673ab976b9b32e5284"
		)
			throw new ApprovalDenied("approvalTrust");
		const end = row.end;
		const [payload] = await q<{ sealed: string }>(
			sql`select claim_submission(${id},${expected}) sealed`,
		);
		if (!payload) throw new ApprovalDenied("approvalLock", 409);
		const signed = await recoverEnvelope(
			plan,
			digest,
			w.org,
			expected,
			payload.sealed,
			approvalKey(),
		);
		if (!(await freshApproval(plan, digest, wasm, signed, expected, end, true)))
			throw new ApprovalDenied("staleQuote", 409);
		// The caller must commit the claim before performing any external write.
		return () => broadcastOnce(signed, expected, end);
	}
	if (action === "approval.validate") {
		if (!(await freshApproval(plan, digest, wasm, envelope, expected, row.end)))
			throw new ApprovalDenied("staleQuote", 409);
		const [live] = await q(
			sql`select id from approval_attempts where campaign=${id} and expected_hash=${expected} and signer=actor() and state='pending' and expires>clock_timestamp()`,
		);
		if (!live) throw new ApprovalDenied("staleQuote", 409);
		approvalKey();
		await q(
			sql`select approval_step(${id},${expected},'signed',null,null,null,null)`,
		);
		return { state: "pending" };
	}
	// A lost preflight response may leave an unsigned reservation. Never release a wallet-exposed attempt here.
	if (action === "approval.check" && row.state === "pending") {
		await q(
			sql`select approval_step(${id},${expected},'cancel',null,null,null,null)`,
		);
		return { state: "failed" };
	}
	if (action === "approval.check" && row.state === "unknown") {
		const result = await confirm(plan, digest, wasm, expected);
		if (result.state === "confirmed")
			await q(
				sql`select approval_step(${id},${expected},'confirmed',null,${result.ledger},${result.block},${result.closed})`,
			);
		else if (
			result.state === "unknown" &&
			row.end &&
			(await expiredWithoutReceipt(plan, wasm, expected, row.end))
		) {
			await q(
				sql`select approval_step(${id},${expected},'failed',null,null,null,null)`,
			);
			return { state: "expired" };
		} else if (result.state === "failed")
			await q(
				sql`select approval_step(${id},${expected},'failed',null,null,null,null)`,
			);
		if (result.state === "unknown" && row.end && Date.now() < row.end * 1000) {
			const [payload] = await q<{ sealed: string | null }>(
				sql`select review_signature(${id},${expected}) sealed`,
			);
			if (payload?.sealed) {
				const signed = await recoverEnvelope(
					plan,
					digest,
					w.org,
					expected,
					payload.sealed,
					approvalKey(),
				);
				const checked = await inspect(plan, digest, signed, true);
				if (checked.end !== row.end)
					throw new ApprovalDenied("staleQuote", 409);
				return { state: "held", ...checked, limit: String(signingLimit(plan)) };
			}
		}
		return result;
	}
	if (action === "approval.signed" && row.state === "unknown") {
		const sealed = await hold(
			plan,
			digest,
			w.org,
			expected,
			envelope,
			approvalKey(),
		);
		await q(sql`select hold_signature(${id},${expected},${sealed})`);
		return { state: "held" };
	}
	if (action !== "approval.cancel" || row.state !== "pending")
		throw new Denied(409);
	await q(
		sql`select approval_step(${id},${expected},'cancel',null,null,null,null)`,
	);
	return { state: "review" };
}
