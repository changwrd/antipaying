import {
	Networks,
	StrKey,
	TransactionBuilder,
	xdr,
} from "@stellar/stellar-sdk";
const delay = (ms: number) =>
	new Promise<void>((resolve) => setTimeout(resolve, ms));
import { z } from "zod";

export const endpoint = "https://soroban-testnet.stellar.org";
type Method =
	| "sendTransaction"
	| "getNetwork"
	| "getHealth"
	| "getLatestLedger"
	| "getLedgerEntries"
	| "simulateTransaction"
	| "getLedgers"
	| "getTransaction";
type Failure =
	| "invalid_address"
	| "invalid_hash"
	| "network_mismatch"
	| "timeout"
	| "unavailable"
	| "rate_limited"
	| "invalid_response"
	| "rpc_error"
	| "http_error"
	| "unhealthy";
export class TestnetError extends Error {
	constructor(
		readonly code: Failure,
		readonly status?: number,
		readonly retryAfterMs?: number,
	) {
		super(`Stellar Testnet: ${code}`);
	}
}
const ledger = z.int().positive().max(4294967295);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const history = z
	.object({ latestLedger: ledger, oldestLedger: ledger })
	.refine((v) => v.latestLedger >= v.oldestLedger);
const rpcResult = z.object({
	jsonrpc: z.literal("2.0"),
	id: z.literal(1),
	error: z.unknown().optional(),
	result: z.unknown().optional(),
});
function decode<T>(schema: z.ZodType<T>, value: unknown) {
	const parsed = schema.safeParse(value);
	if (!parsed.success) throw new TestnetError("invalid_response");
	return parsed.data;
}
function retryDelay(value: string | null) {
	if (!value) return undefined;
	const ms = /^\d+$/.test(value)
		? Number(value) * 1000
		: Date.parse(value) - Date.now();
	return Number.isFinite(ms) ? Math.max(0, ms) : undefined;
}
export async function read(response: Response) {
	if (!response.body) throw new TestnetError("invalid_response");
	const parts: Uint8Array[] = [];
	let size = 0;
	const reader = response.body.getReader();
	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.length;
		if (size > 8388608) {
			await reader.cancel();
			throw new TestnetError("invalid_response");
		}
		parts.push(value);
	}
	try {
		const bytes = new Uint8Array(size);
		let offset = 0;
		for (const part of parts) {
			bytes.set(part, offset);
			offset += part.length;
		}
		return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
	} catch {
		throw new TestnetError("invalid_response");
	}
}
async function rpc(method: Method, params: Record<string, unknown> = {}) {
	for (let attempt = 0; ; attempt++) {
		const signal = AbortSignal.timeout(5000);
		try {
			const response = await fetch(endpoint, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				redirect: "manual",
				cache: "no-store",
				signal,
				body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
			});
			if (!response.ok) {
				await response.body?.cancel();
				const status = response.status;
				throw new TestnetError(
					status === 429
						? "rate_limited"
						: status >= 500 || status === 408
							? "unavailable"
							: "http_error",
					status,
					retryDelay(response.headers.get("retry-after")),
				);
			}
			const body = decode(rpcResult, await read(response));
			if (body.error !== undefined) throw new TestnetError("rpc_error");
			return body.result;
		} catch (cause) {
			const error =
				cause instanceof TestnetError
					? cause
					: new TestnetError(
							signal.aborted ||
								(cause instanceof Error && cause.name === "TimeoutError")
								? "timeout"
								: "unavailable",
						);
			const wait =
				error.retryAfterMs ?? (error.code === "rate_limited" ? 1000 : 250);
			if (
				method === "sendTransaction" ||
				attempt >= 1 ||
				wait > 1500 ||
				!["rate_limited", "timeout", "unavailable"].includes(error.code)
			)
				throw error;
			await delay(Math.max(wait, 100));
		}
	}
}
async function identify() {
	if ((process.env.STELLAR_RPC_URL ?? endpoint) !== endpoint)
		throw new TestnetError("network_mismatch");
	const network = decode(
		z.object({ passphrase: z.string() }),
		await rpc("getNetwork"),
	);
	if (network.passphrase !== Networks.TESTNET)
		throw new TestnetError("network_mismatch");
}
export async function health() {
	await identify();
	const result = await rpc("getHealth");
	if (decode(z.object({ status: z.string() }), result).status !== "healthy")
		throw new TestnetError("unhealthy");
	return { status: "healthy" as const, ...decode(history, result) };
}
export async function latestLedger() {
	await identify();
	return decode(
		z.object({
			sequence: ledger,
			protocolVersion: z.int().positive(),
			id: hash,
			closeTime: z.string().regex(/^\d+$/),
		}),
		await rpc("getLatestLedger"),
	);
}
export function validAddress(address: string) {
	return (
		/^G[A-Z2-7]{55}$/.test(address) && StrKey.isValidEd25519PublicKey(address)
	);
}
export async function accountInfo(address: string) {
	if (!validAddress(address)) throw new TestnetError("invalid_address");
	await identify();
	const id = xdr.PublicKey.publicKeyTypeEd25519(
		StrKey.decodeEd25519PublicKey(address),
	);
	const key = xdr.LedgerKey.account(
		new xdr.LedgerKeyAccount({ accountId: id }),
	).toXdr("base64");
	const { entries, latestLedger } = decode(
		z.object({
			latestLedger: ledger,
			entries: z.array(z.object({ key: z.string(), xdr: z.string() })).max(1),
		}),
		await rpc("getLedgerEntries", { keys: [key] }),
	);
	const entry = entries[0];
	if (!entry) return { exists: false as const, latestLedger, stroops: null };
	try {
		const value = xdr.LedgerEntryData.fromXdr(entry.xdr, "base64");
		if (value.type !== "account") throw Error();
		const stroops = value.account.balance;
		if (
			entry.key !== key ||
			!value.account.accountId.equals(id) ||
			stroops < 0n
		)
			throw Error();
		return {
			exists: true as const,
			latestLedger,
			stroops,
			sequence: String(value.account.seqNum),
		};
	} catch {
		throw new TestnetError("invalid_response");
	}
}
export async function transaction(txHash: string) {
	if (!hash.safeParse(txHash).success) throw new TestnetError("invalid_hash");
	await identify();
	const result = await rpc("getTransaction", { hash: txHash });
	const range = decode(history, result);
	const tx = decode(
		z.object({
			txHash: z.literal(txHash),
			status: z.enum(["NOT_FOUND", "SUCCESS", "FAILED"]),
		}),
		result,
	);
	if (tx.status === "NOT_FOUND") return { ...range, ...tx, ledger: null };
	const envelope = decode(z.object({ envelopeXdr: z.string() }), result);
	try {
		const tx = TransactionBuilder.fromXdr(
			envelope.envelopeXdr,
			Networks.TESTNET,
		);
		if (Buffer.from(tx.hash()).toString("hex") !== txHash) throw Error();
	} catch {
		throw new TestnetError("invalid_response");
	}
	const found = decode(
		z.object({
			ledger: ledger.min(range.oldestLedger).max(range.latestLedger),
		}),
		result,
	);
	return { ...range, ...tx, ...found };
}
export async function account(address: string) {
	const result = await accountInfo(address);
	if (!result.exists) return result;
	const { exists, latestLedger, stroops } = result;
	return { exists, latestLedger, stroops };
}
export async function evidence(
	method:
		| "simulateTransaction"
		| "getLedgers"
		| "getLedgerEntries"
		| "getTransaction",
	params: Record<string, unknown>,
) {
	await identify();
	return rpc(method, params);
}
// A transport acknowledgement is never ledger evidence. Never retry a write.
export async function broadcastOnce(
	transaction: string,
	expected: string,
	end: number,
) {
	await identify();
	if (Date.now() >= end * 1000)
		return { state: "unknown", status: "EXPIRED" } as const;
	try {
		const response = z
			.object({
				hash: z.literal(expected),
				status: z.enum(["PENDING", "DUPLICATE", "ERROR", "TRY_AGAIN_LATER"]),
			})
			.parse(await rpc("sendTransaction", { transaction }));
		return {
			status: response.status,
			state: response.status === "PENDING" ? "pending" : "unknown",
		} as const;
	} catch (error) {
		return {
			state: "unknown",
			status: error instanceof TestnetError ? error.code : "invalid_response",
		} as const;
	}
}
