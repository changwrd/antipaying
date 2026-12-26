import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { Networks, StrKey, xdr } from "@stellar/stellar-sdk";
import {
	account,
	health,
	latestLedger,
	transaction,
	broadcastOnce,
	validAddress,
	endpoint,
} from "../packages/stellar/src/index.js";
const address = StrKey.encodeEd25519PublicKey(new Uint8Array(32));
const hash = "a".repeat(64);
const range = { latestLedger: 100, oldestLedger: 75 };
const answer = (result: unknown) =>
	Response.json({ id: 1, jsonrpc: "2.0", result });
function mock(
	t: TestContext,
	respond: (method: string, params: { keys: string[] }) => Response,
) {
	const calls: string[] = [];
	t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
		assert.equal(url, endpoint);
		assert.equal(init.redirect, "manual");
		assert.ok(init.signal);
		const { method, params } = JSON.parse(String(init.body));
		calls.push(method);
		return method === "getNetwork"
			? answer({ passphrase: Networks.TESTNET })
			: respond(method, params);
	});
	return calls;
}
test("invalid address, checksum, hash and untrusted endpoint never reach transport", async (t) => {
	const calls = mock(t, () => answer({}));
	assert.ok(validAddress(address));
	assert.ok(!validAddress(`G${"A".repeat(55)}`));
	await assert.rejects(account("invalid"), { code: "invalid_address" });
	await assert.rejects(transaction("short"), { code: "invalid_hash" });
	const previous = process.env.STELLAR_RPC_URL;
	try {
		process.env.STELLAR_RPC_URL = "https://example.invalid";
		await assert.rejects(health(), { code: "network_mismatch" });
	} finally {
		if (previous === undefined) delete process.env.STELLAR_RPC_URL;
		else process.env.STELLAR_RPC_URL = previous;
	}
	assert.deepEqual(calls, []);
});
test("wrong passphrase stops all subsequent reads", async (t) => {
	const fetch = t.mock.method(globalThis, "fetch", async () =>
		answer({ passphrase: "unexpected" }),
	);
	await assert.rejects(account(address), { code: "network_mismatch" });
	assert.equal(fetch.mock.callCount(), 1);
});
test("native XDR retains every stroop and distinguishes zero from absent", async (t) => {
	let balance: bigint | null = 9223372036854775807n;
	const calls = mock(t, (_, params) => {
		const entries =
			balance === null
				? []
				: [
						{
							key: params.keys[0],
							xdr: xdr.LedgerEntryData.account(
								new xdr.AccountEntry({
									accountId: xdr.PublicKey.publicKeyTypeEd25519(
										new Uint8Array(32),
									),
									balance,
									seqNum: 1n,
									numSubEntries: 0,
									inflationDest: null,
									flags: 0,
									homeDomain: "",
									thresholds: new Uint8Array(4),
									signers: [],
									ext: xdr.AccountEntryExt.v0(),
								}),
							).toXdr("base64"),
						},
					];
		return answer({ entries, latestLedger: 100 });
	});
	assert.equal((await account(address)).stroops, balance);
	balance = 0n;
	assert.equal((await account(address)).stroops, 0n);
	balance = null;
	assert.deepEqual(await account(address), {
		exists: false,
		latestLedger: 100,
		stroops: null,
	});
	assert.deepEqual(calls, [
		"getNetwork",
		"getLedgerEntries",
		"getNetwork",
		"getLedgerEntries",
		"getNetwork",
		"getLedgerEntries",
	]);
});
test("malformed account responses never mean absent", async (t) => {
	mock(t, () =>
		answer({ latestLedger: 100, entries: [{ key: "wrong", xdr: "invalid" }] }),
	);
	await assert.rejects(account(address), { code: "invalid_response" });
});
test("health and latest ledger validate independently", async (t) => {
	mock(t, (m) =>
		answer(
			m === "getHealth"
				? { status: "healthy", ...range }
				: {
						id: hash,
						sequence: 100,
						protocolVersion: 30,
						closeTime: "1798037493",
					},
		),
	);
	assert.equal((await health()).status, "healthy");
	assert.equal((await latestLedger()).sequence, 100);
});
test("transaction keeps history window and rejects unrelated envelopes", async (t) => {
	let status = "NOT_FOUND";
	mock(t, () =>
		answer({
			...range,
			status,
			txHash: hash,
			ledger: 90,
			envelopeXdr: "invalid",
		}),
	);
	assert.deepEqual(await transaction(hash), {
		...range,
		status,
		txHash: hash,
		ledger: null,
	});
	status = "SUCCESS";
	await assert.rejects(transaction(hash), { code: "invalid_response" });
});
test("rate limits honor long Retry-After without blocking", async (t) => {
	const calls = mock(
		t,
		() => new Response(null, { status: 429, headers: { "Retry-After": "60" } }),
	);
	await assert.rejects(health(), { code: "rate_limited", retryAfterMs: 60000 });
	assert.equal(calls.length, 2);
});
test("short throttling retried once and timeout bounded", async (t) => {
	let count = 0;
	const calls = mock(t, () => {
		if (++count === 1)
			return new Response(null, {
				status: 429,
				headers: { "Retry-After": "0" },
			});
		if (count === 2) return answer({ status: "healthy", ...range });
		throw new DOMException("timeout", "TimeoutError");
	});
	await health();
	await assert.rejects(health(), { code: "timeout" });
	assert.equal(calls.length, 6);
});
test("redirects and RPC errors fail closed", async (t) => {
	let redirect = true;
	mock(t, () =>
		redirect
			? new Response(null, { status: 302 })
			: Response.json({ id: 1, jsonrpc: "2.0", error: { code: -1 } }),
	);
	await assert.rejects(health(), { code: "http_error" });
	redirect = false;
	await assert.rejects(health(), { code: "rpc_error" });
});

import {
	connectWallet,
	checkWallet,
	signProof,
	type Extension,
} from "../packages/stellar/src/freighter.js";
import { verifyOwnership } from "../packages/stellar/src/ownership.js";
import { Keypair } from "@stellar/stellar-sdk";
import { walletMessages } from "../apps/web/lib/wallet-messages.js";
function extension(overrides: Partial<Extension> = {}): Extension {
	return {
		isConnected: async () => ({ isConnected: true }),
		getNetwork: async () => ({ networkPassphrase: Networks.TESTNET }),
		requestAccess: async () => ({ address }),
		getAddress: async () => ({ address }),
		signMessage: async () => {
			throw Error("Unexpected signature request");
		},
		...overrides,
	};
}
test("Freighter connects without signing and rejects absent or declined access", async () => {
	assert.equal(await connectWallet(extension()), address);
	await assert.rejects(
		connectWallet(
			extension({ isConnected: async () => ({ isConnected: false }) }),
		),
		/walletMissing/,
	);
	await assert.rejects(
		connectWallet(
			extension({ requestAccess: async () => ({ address: "", error: true }) }),
		),
		/walletRejected/,
	);
	await assert.rejects(
		checkWallet(
			extension({ getAddress: async () => ({ address: "changed" }) }),
			address,
		),
		/walletChanged/,
	);
});
test("non-Testnet cannot request access or sign, mid-prompt network changes invalidate proof", async () => {
	let network = "other",
		requests = 0;
	const api = extension({
		getNetwork: async () => ({ networkPassphrase: network }),
		requestAccess: async () => {
			requests++;
			return { address };
		},
		signMessage: async () => {
			requests++;
			network = "changed";
			return { signedMessage: "unused", signerAddress: address };
		},
	});
	await assert.rejects(connectWallet(api), /wrongNetwork/);
	await assert.rejects(signProof(api, address, "challenge"), /wrongNetwork/);
	assert.equal(requests, 0);
	network = Networks.TESTNET;
	await assert.rejects(signProof(api, address, "challenge"), /wrongNetwork/);
	assert.equal(requests, 1);
});
test("SEP-53 signing checks signer, network, changed keys, altered bytes and rejection", async () => {
	const key = Keypair.random(),
		pub = key.publicKey();
	let current = pub;
	const api = extension({
		getAddress: async () => ({ address: current }),
		signMessage: async (message, opts) => {
			assert.deepEqual(opts, {
				networkPassphrase: Networks.TESTNET,
				address: pub,
			});
			return { signerAddress: pub, signedMessage: key.signMessage(message) };
		},
	});
	const proof = await signProof(api, pub, "message");
	assert.ok(verifyOwnership(pub, "message", proof));
	assert.ok(!verifyOwnership(pub, "other", proof));
	assert.ok(!verifyOwnership(address, "message", proof));
	assert.ok(!verifyOwnership(pub, "message", "invalid"));
	await assert.rejects(
		signProof(
			{
				...api,
				signMessage: async () => ({
					signedMessage: null,
					signerAddress: "",
					error: true,
				}),
			},
			pub,
			"message",
		),
		/walletRejected/,
	);
	await assert.rejects(
		signProof(
			{
				...api,
				signMessage: async () => {
					current = address;
					return { signedMessage: proof, signerAddress: pub };
				},
			},
			pub,
			"message",
		),
		/walletChanged/,
	);
});
test("all wallet strings cover nine locales", () => {
	for (const line of Object.values(walletMessages)) {
		assert.equal(line.split("|").length, 9);
		assert.ok(line.split("|").every((s) => s.trim()));
	}
});
test("a lost submission response never repeats a write", async (t) => {
	const calls = mock(t, () => new Response(null, { status: 503 }));
	assert.equal(
		(await broadcastOnce("mock", hash, Date.now() / 1000 + 30)).state,
		"unknown",
	);
	assert.deepEqual(calls, ["getNetwork", "sendTransaction"]);
});
test("expiry blocks transmission and an acknowledgement is never confirmation", async (t) => {
	const calls = mock(t, () => answer({ status: "PENDING", hash }));
	assert.equal((await broadcastOnce("mock", hash, 1)).state, "unknown");
	assert.equal(
		(await broadcastOnce("mock", hash, Date.now() / 1000 + 30)).state,
		"pending",
	);
	assert.deepEqual(calls, ["getNetwork", "getNetwork", "sendTransaction"]);
});
test("RPC rejection remains locked and mismatched responses are uncertain", async (t) => {
	let id = hash;
	const calls = mock(t, () => answer({ status: "ERROR", hash: id }));
	const send = () => broadcastOnce("mock", hash, Date.now() / 1000 + 30);
	assert.deepEqual(await send(), { state: "unknown", status: "ERROR" });
	id = "b".repeat(64);
	assert.deepEqual(await send(), {
		state: "unknown",
		status: "invalid_response",
	});
	assert.equal(calls.filter((c) => c === "sendTransaction").length, 2);
});
import {
	epoch,
	HistoricalEvidence,
	requireEpoch,
} from "../packages/stellar/src/epoch.js";
test("matching passphrase cannot override a rolled-back head, lost history, changed block or bad header", async (t) => {
	let height = epoch.sequence - 1,
		oldest = 1,
		status = 200,
		observed = hash;
	t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
		if (url === endpoint) {
			const method = JSON.parse(String(init.body)).method;
			if (method === "getNetwork")
				return answer({ passphrase: Networks.TESTNET });
			assert.equal(method, "getLatestLedger");
			return answer({
				sequence: height,
				protocolVersion: 24,
				id: hash,
				closeTime: String(Math.floor(Date.now() / 1000)),
			});
		}
		if (url === "https://horizon-testnet.stellar.org/")
			return Response.json({
				network_passphrase: Networks.TESTNET,
				history_latest_ledger: height,
				history_elder_ledger: oldest,
			});
		assert.equal(
			url,
			`https://horizon-testnet.stellar.org/ledgers/${epoch.sequence}`,
		);
		return Response.json(
			{ sequence: epoch.sequence, hash: observed, header_xdr: "bad" },
			{ status },
		);
	});
	const check = () => requireEpoch(epoch.contract);
	await assert.rejects(check(), HistoricalEvidence);
	height = epoch.sequence + 10;
	oldest = epoch.sequence + 1;
	await assert.rejects(check(), HistoricalEvidence);
	oldest = 1;
	status = 404;
	await assert.rejects(check(), HistoricalEvidence);
	status = 200;
	await assert.rejects(check(), HistoricalEvidence);
	observed = epoch.hash;
	await assert.rejects(check(), HistoricalEvidence);
	status = 503;
	await assert.rejects(check(), { code: "unavailable" });
});
