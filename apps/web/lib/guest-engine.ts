import fixture from "../../../tests/fixtures/v2-ten.json";
import {
	freezePlan,
	TESTNET,
	type Plan,
} from "../../../packages/domain/src/plan";
import { reconcile } from "../../../packages/domain/src/reconcile";
import {
	stroops,
	validateRows,
	xlm,
	type Row,
} from "../../../packages/domain/src/validation";
import archive from "./guest-history.json";
const seed = freezePlan(fixture.plan);
export const amount = (n: string) => xlm(BigInt(n)).replace(/\.0+$/, "");
export const sum = (rows: readonly Row[]) =>
	rows.reduce((s, r) => s + BigInt(r.amountStroops), 0n);
// Public fixture destinations stand in for archived recipients. Never export the alias plan as a commitment.
export const samples = archive.amounts.map((amountStroops, i) => ({
	id: `G0${i + 1}`,
	destination: seed.rows[i]?.destination ?? "",
	amountStroops,
}));
export function schedule(rows: readonly Row[], budget: string) {
	return freezePlan({
		...seed,
		rows,
		totalStroops: String(stroops(budget)),
		deadline: archive.deadline,
	});
}
export const example = schedule(samples, amount(String(sum(samples))));
export function calculate(plan: Plan) {
	const result = reconcile(
		plan,
		archive.operations.map((o) => ({
			id: o.id,
			ledger: o.ledger,
			amountStroops: o.amountStroops,
			network: TESTNET,
			successful: true,
			source: seed.sender,
			kind: "payment",
			asset: "native",
			destination: samples[o.index]?.destination ?? "",
		})),
		{
			network: TESTNET,
			approval: archive.approval,
			cutoff: archive.cutoff,
			history: "complete",
		},
	);
	if (
		result.status === "incomplete" ||
		result.eligibleIds.length !== archive.operations.length
	)
		throw Error("Invalid archive");
	return result;
}
export function draftReport(plan: Plan, name: string) {
	const { rows, totals, unlistedPayments } = calculate(plan);
	return JSON.stringify(
		{
			format: "ANTIPAYING-DEMO-ONLY",
			simulation: true,
			campaign: name,
			asset: "XLM",
			unit: "stroops",
			totals,
			rows,
			unlistedPayments,
		},
		null,
		2,
	);
}
export const header = "obligation_id,destination,amount";
export const sampleCsv = [
	header,
	...samples.map((r) =>
		[r.id, r.destination, amount(r.amountStroops)].join(","),
	),
].join("\r\n");
export function addRows(rows: readonly Row[], lines: string[]) {
	if (rows.length + lines.length > 25 || !lines.length) throw Error();
	const combined = [
		...rows,
		...lines.map((line) => {
			const fields = line.split(",");
			if (fields.length !== 3) throw Error();
			const [id = "", destination = "", value = ""] = fields;
			return { id, destination, amountStroops: String(stroops(value)) };
		}),
	];
	return validateRows(combined, seed.sender, sum(combined));
}
// Restricted sample CSV dialect. Fields cannot contain delimiters, quotes or line breaks.
export async function readSample(file: File) {
	if (!/\.csv$/i.test(file.name) || file.size > 16384) throw Error();
	const lines = new TextDecoder("utf-8", { fatal: true })
		.decode(await file.arrayBuffer())
		.replace(/\r?\n$/, "")
		.split(/\r?\n/);
	if (lines.shift() !== header) throw Error();
	return addRows([], lines);
}
