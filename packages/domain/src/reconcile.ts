import { freezePlan, type Plan, TESTNET } from "./plan.js";
import {
	address,
	positive,
	requireValue,
	ValidationError,
} from "./validation.js";

// Normalized observations from a trusted adapter. No provider calls in this module.
export type Operation = Readonly<{
	id: string;
	network: string;
	ledger: number;
	successful: boolean;
	source: string;
	kind: string;
	destination?: string;
	asset?: string;
	amountStroops?: string;
}>;
type Ledger = Readonly<{ sequence: number; hash: string; closedAt: string }>;
export type Coverage = Readonly<{
	network: string;
	approval: Ledger;
	cutoff: Ledger;
	history: "complete" | "gap" | "outage" | "reset" | "unresolved";
	// For a final cutoff before deadline, prove the immediately following ledger closed after it.
	next?: Ledger;
}>;
function validLedger(l: Ledger) {
	return (
		Number.isSafeInteger(l.sequence) &&
		l.sequence > 0 &&
		/^[a-f0-9]{64}$/.test(l.hash) &&
		Number.isFinite(Date.parse(l.closedAt)) &&
		new Date(l.closedAt).toISOString() === l.closedAt
	);
}
const incomplete = (reason: string) =>
	({ status: "incomplete", reason, totals: null, rows: null }) as const;
function fingerprint(op: Operation) {
	return JSON.stringify([
		op.ledger,
		op.successful,
		op.source,
		op.kind,
		op.destination,
		op.asset,
		op.amountStroops,
	]);
}
export function reconcile(
	input: Plan,
	operations: readonly Operation[],
	coverage: Coverage,
) {
	const plan = freezePlan(input);
	const { approval, cutoff, next } = coverage;
	if (coverage.network !== TESTNET) return incomplete("network");
	if (coverage.history !== "complete") return incomplete(coverage.history);
	if (
		!validLedger(approval) ||
		!validLedger(cutoff) ||
		approval.closedAt >= plan.deadline ||
		cutoff.sequence < approval.sequence ||
		cutoff.closedAt > plan.deadline ||
		(cutoff.sequence === approval.sequence
			? cutoff.hash !== approval.hash || cutoff.closedAt !== approval.closedAt
			: cutoff.hash === approval.hash || cutoff.closedAt <= approval.closedAt)
	)
		return incomplete("ledger");
	if (
		next !== undefined &&
		(!next ||
			!validLedger(next) ||
			next.sequence !== cutoff.sequence + 1 ||
			next.closedAt <= cutoff.closedAt ||
			next.hash === cutoff.hash ||
			next.hash === approval.hash ||
			next.closedAt <= plan.deadline)
	)
		return incomplete("cutoff");
	const final = cutoff.closedAt === plan.deadline || next !== undefined;
	const seen = new Map<string, Operation>(),
		duplicates = new Set<string>();
	for (const op of operations) {
		if (
			op.network !== TESTNET ||
			!Number.isSafeInteger(op.ledger) ||
			op.ledger < 1 ||
			typeof op.id !== "string" ||
			!/^[1-9]\d*$/.test(op.id)
		)
			return incomplete("identity");
		const prior = seen.get(op.id);
		if (prior) {
			if (fingerprint(prior) !== fingerprint(op))
				return incomplete("conflicting-operation");
			duplicates.add(op.id);
		} else seen.set(op.id, op);
	}
	const received = new Map<string, bigint>(),
		wrong = new Set<string>();
	const wrongAssetIds: string[] = [],
		eligibleIds: string[] = [];
	let sent = 0n,
		credited = 0n,
		excess = 0n;
	for (const id of [...seen.keys()].sort()) {
		const op = seen.get(id);
		if (!op || op.ledger <= approval.sequence || op.ledger > cutoff.sequence)
			continue;
		if (typeof op.successful !== "boolean")
			return incomplete("invalid-operation");
		if (!op.successful) continue;
		try {
			address(op.source, "source");
			if (op.source !== plan.sender) continue;
			if (op.kind !== "payment" || op.destination === plan.sender)
				return incomplete("unsupported-outgoing");
			address(op.destination, "destination");
			const amount = positive(op.amountStroops, "amountStroops");
			requireValue(
				typeof op.asset === "string" && op.asset.length > 0,
				"asset",
				"missing",
			);
			if (op.asset !== "native") {
				wrong.add(op.destination);
				wrongAssetIds.push(id);
				continue;
			}
			eligibleIds.push(id);
			sent += amount;
			received.set(
				op.destination,
				(received.get(op.destination) ?? 0n) + amount,
			);
		} catch (error) {
			if (error instanceof ValidationError)
				return incomplete("invalid-operation");
			throw error;
		}
	}
	const rows = plan.rows.map((row) => {
		const due = BigInt(row.amountStroops),
			actual = received.get(row.destination) ?? 0n;
		received.delete(row.destination);
		const credit = actual < due ? actual : due;
		credited += credit;
		excess += actual - credit;
		const status: "missing" | "pending" | "partial" | "matched" | "overpaid" =
			actual === 0n
				? final
					? "missing"
					: "pending"
				: actual < due
					? "partial"
					: actual === due
						? "matched"
						: "overpaid";
		return {
			...row,
			status,
			wrongAsset: wrong.has(row.destination),
			received: String(actual),
			credited: String(credit),
			outstanding: String(due - credit),
			excess: String(actual - credit),
		};
	});
	const approved = BigInt(plan.totalStroops);
	let unlisted = 0n;
	const unlistedPayments = Array.from(received, ([destination, amount]) => {
		unlisted += amount;
		return { destination, amountStroops: String(amount) };
	});
	requireValue(
		sent === credited + excess + unlisted,
		"totals",
		"conservation failed",
	);
	return {
		status: final ? ("final" as const) : ("provisional" as const),
		rows,
		eligibleIds,
		wrongAssetIds,
		duplicateIds: [...duplicates].sort(),
		unlistedPayments,
		totals: {
			approved: String(approved),
			sent: String(sent),
			credited: String(credited),
			outstanding: String(approved - credited),
			excess: String(excess),
			unlisted: String(unlisted),
		},
	};
}
