import { parse } from "csv-parse/sync";
import {
	requireValue,
	ValidationError,
	utc,
	stroops,
	validateRows,
} from "./validation.js";
export function importCsv(
	bytes: Uint8Array,
	settings: { budget: string; sender: string; deadline: string; nowMs: number },
) {
	requireValue(bytes.byteLength <= 102400, "csv", "maximum 100 KiB");
	requireValue(
		Number.isFinite(settings.nowMs) && utc(settings.deadline) > settings.nowMs,
		"deadline",
		"must be in the future",
	);
	let records: string[][];
	try {
		const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
		records = parse(text, {
			relax_column_count: false,
			skip_empty_lines: false,
			record_delimiter: ["\r\n", "\n"],
		});
	} catch (e) {
		throw new ValidationError(
			"csv",
			"check UTF-8, quoting and column count",
			e instanceof Error && "lines" in e ? Number(e.lines) : undefined,
		);
	}
	const header = records.shift();
	requireValue(
		header?.length === 3 &&
			header.join(",") === "obligation_id,destination,amount",
		"header",
		"expected obligation_id,destination,amount",
		1,
	);
	requireValue(records.length <= 500, "rows", "maximum 500 obligations");
	return validateRows(
		records.map(([id, destination, amount = ""], i) => ({
			id,
			destination,
			amountStroops: stroops(amount, "amount", i + 2).toString(),
		})),
		settings.sender,
		stroops(settings.budget, "budget"),
	);
}
