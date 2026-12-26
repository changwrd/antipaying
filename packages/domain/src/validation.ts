export class ValidationError extends Error {
	constructor(
		readonly field: string,
		readonly reason: string,
		readonly row?: number,
	) {
		super(
			[row === undefined ? "" : `row ${row}`, field, reason]
				.filter(Boolean)
				.join(" "),
		);
	}
}
export function requireValue(
	ok: unknown,
	field: string,
	reason: string,
	row?: number,
): asserts ok {
	if (!ok) throw new ValidationError(field, reason, row);
}
export const MAX_STROOPS = 9223372036854775807n;
const SCALE = 10000000n;
export function stroops(value: string, field = "amount", row?: number): bigint {
	requireValue(
		typeof value === "string" && /^\d+(?:\.\d{1,7})?$/.test(value),
		field,
		"use a positive decimal with at most seven places",
		row,
	);
	const [whole = "", fraction = ""] = value.split(".");
	const digits = whole.replace(/^0+/, "");
	requireValue(digits.length <= 12, field, "overflow", row);
	const n = BigInt(digits) * SCALE + BigInt(fraction.padEnd(7, "0"));
	requireValue(
		n > 0n && n <= MAX_STROOPS,
		field,
		"outside positive int64 range",
		row,
	);
	return n;
}
export function xlm(n: bigint): string {
	requireValue(n >= 0n, "amount", "negative");
	return `${String(n / SCALE)}.${String(n % SCALE).padStart(7, "0")}`;
}
export function positive(n: unknown, field: string, row?: number): bigint {
	requireValue(
		typeof n === "string" &&
			/^[1-9]\d{0,18}$/.test(n) &&
			BigInt(n) <= MAX_STROOPS,
		field,
		"expected positive int64 string",
		row,
	);
	return BigInt(n);
}
// StrKey encodes version + 32 bytes + little-endian CRC16-XModem.
export function address(
	value: unknown,
	field: string,
	row?: number,
	version = 48,
): asserts value is string {
	const fail = "invalid Stellar address";
	requireValue(
		typeof value === "string" && /^[A-Z2-7]{56}$/.test(value),
		field,
		fail,
		row,
	);
	let bits = 0,
		buffer = 0,
		crc = 0;
	const bytes: number[] = [];
	for (const c of value) {
		buffer = (buffer << 5) | "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c);
		bits += 5;
		if (bits >= 8) {
			bits -= 8;
			bytes.push((buffer >>> bits) & 255);
		}
	}
	for (const byte of bytes.slice(0, 33)) {
		crc ^= byte << 8;
		for (let i = 0; i < 8; i++)
			crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 65535;
	}
	requireValue(
		bytes[0] === version &&
			bytes[33] === (crc & 255) &&
			bytes[34] === crc >>> 8,
		field,
		fail,
		row,
	);
}
export function utc(value: unknown): number {
	requireValue(
		typeof value === "string" &&
			/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) &&
			Number.isFinite(Date.parse(value)) &&
			new Date(value).toISOString() === value,
		"deadline",
		"use UTC with milliseconds",
	);
	return Date.parse(value);
}
export type Row = Readonly<{
	id: string;
	destination: string;
	amountStroops: string;
}>;
export function objectFields(
	value: unknown,
	keys: string[],
): asserts value is Record<string, unknown> {
	requireValue(
		typeof value === "object" &&
			value !== null &&
			!Array.isArray(value) &&
			Object.keys(value).length === keys.length &&
			keys.every((k) => Object.hasOwn(value, k)),
		"schema",
		"unexpected or missing fields",
	);
}
export function validateRows(
	input: unknown,
	sender: string,
	total: bigint,
): readonly Row[] {
	address(sender, "sender");
	requireValue(
		Array.isArray(input) && input.length >= 1 && input.length <= 500,
		"rows",
		"expected 1 to 500 obligations",
	);
	const ids = new Set<string>(),
		destinations = new Set([sender]);
	let sum = 0n;
	const rows = Array.from(input, (item: unknown, i) => {
		objectFields(item, ["id", "destination", "amountStroops"]);
		const { id, destination, amountStroops } = item;
		const line = i + 2;
		requireValue(
			typeof id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(id),
			"obligation_id",
			"use 1-64 ASCII letters, digits, _ or -",
			line,
		);
		requireValue(!ids.has(id), "obligation_id", "duplicate", line);
		address(destination, "destination", line);
		requireValue(
			!destinations.has(destination),
			"destination",
			"duplicate or self-payment",
			line,
		);
		sum += positive(amountStroops, "amount", line);
		requireValue(sum <= MAX_STROOPS, "budget", "overflow", line);
		ids.add(id);
		destinations.add(destination);
		return Object.freeze({
			id,
			destination,
			amountStroops: String(amountStroops),
		});
	});
	requireValue(sum === total, "budget", "total mismatch");
	return Object.freeze(
		rows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
	);
}
