import { visit } from "jsonc-parser";
import {
	address,
	objectFields,
	positive,
	requireValue,
	utc,
	validateRows,
	type Row,
} from "./validation.js";
import { TESTNET } from "./network.js";
export { TESTNET };
export type Plan = Readonly<{
	version: 2;
	networkPassphrase: typeof TESTNET;
	contractId: string;
	owner: string;
	campaignId: string;
	sender: string;
	asset: "native";
	deadline: string;
	totalStroops: string;
	salt: string;
	rows: readonly Row[];
}>;
function campaign(value: unknown): asserts value is string {
	requireValue(
		typeof value === "string" &&
			/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value),
		"campaignId",
		"expected lowercase UUID",
	);
}
export function freezePlan(value: unknown): Plan {
	objectFields(value, [
		"version",
		"networkPassphrase",
		"contractId",
		"owner",
		"campaignId",
		"sender",
		"asset",
		"deadline",
		"totalStroops",
		"salt",
		"rows",
	]);
	const {
		version,
		networkPassphrase,
		contractId,
		owner,
		campaignId,
		sender,
		asset,
		deadline,
		totalStroops,
		salt,
	} = value;
	requireValue(
		version === 2 && networkPassphrase === TESTNET && asset === "native",
		"scope",
		"expected v2 testnet native",
	);
	address(contractId, "contractId", undefined, 16);
	address(owner, "owner");
	address(sender, "sender");
	requireValue(owner !== sender, "owner", "use a separate signer");
	campaign(campaignId);
	utc(deadline);
	requireValue(
		typeof salt === "string" && /^[0-9a-f]{64}$/.test(salt),
		"salt",
		"expected 32 lowercase hex bytes",
	);
	const rows = validateRows(
		value.rows,
		sender,
		positive(totalStroops, "totalStroops"),
	);
	return Object.freeze({
		version,
		networkPassphrase,
		contractId,
		owner,
		campaignId,
		sender,
		asset,
		deadline: String(deadline),
		totalStroops: String(totalStroops),
		salt,
		rows,
	});
}
// Always use this entry point on raw JSON. JSON.parse alone silently drops duplicate keys.
export function parseUnique(json: string): unknown {
	const stack: Set<string>[] = [];
	visit(
		json,
		{
			onObjectBegin: () => {
				stack.push(new Set());
			},
			onObjectProperty: (key) => {
				const keys = stack.at(-1);
				requireValue(keys && !keys.has(key), "schema", "duplicate JSON key");
				keys.add(key);
			},
			onObjectEnd: () => {
				stack.pop();
			},
			onError: () => {
				throw new SyntaxError("Invalid plan JSON");
			},
		},
		{ disallowComments: true, allowTrailingComma: false },
	);
	return JSON.parse(json);
}
export function parsePlan(json: string): Plan {
	return freezePlan(parseUnique(json));
}
// RFC 8785 for this closed schema. Keys sort by UTF-16, values are validated
// ASCII strings, arrays, objects and the literal integer 2. No numeric money.
export function jcs(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(jcs).join(",")}]`;
	if (value !== null && typeof value === "object") {
		const entries = Object.entries(value).sort(([a], [b]) =>
			a < b ? -1 : a > b ? 1 : 0,
		);
		return (
			"{" +
			entries.map(([k, v]) => `${JSON.stringify(k)}:${jcs(v)}`).join(",") +
			"}"
		);
	}
	return JSON.stringify(value);
}
const utf8 = new TextEncoder();
const hex = (bytes: Uint8Array) =>
	Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
export const randomSalt = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export const canonicalBytes = (input: Plan) =>
	utf8.encode(jcs(freezePlan(input)));
export async function commitment(input: Plan) {
	const bytes = canonicalBytes(input);
	const digest = hex(
		new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
	);
	return { bytes, digest };
}
export async function contractKey(id: string) {
	campaign(id);
	return new Uint8Array(
		await crypto.subtle.digest("SHA-256", utf8.encode(`antipaying:v2:${id}`)),
	);
}
