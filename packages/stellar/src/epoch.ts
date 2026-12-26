import { Networks, hash, xdr } from "@stellar/stellar-sdk";
import { z } from "zod";
import { latestLedger, read, TestnetError } from "./index.js";
import { testnetPolicy, hex } from "./envelope.js";
// Reviewed post-deployment checkpoint in docs/commitments.md. Never learn a replacement from the network.
export const epoch = Object.freeze({
	contract: testnetPolicy.contractId,
	sequence: 6420897,
	hash: "de90772449352932b47003c0ae0e37dd743e06fdc98a37c680afdba16fa1e356",
});
export class HistoricalEvidence extends Error {}
export function checkAnchor(
	tip: number,
	observed: { sequence: number; hash: string } | null,
) {
	if (
		tip < epoch.sequence ||
		!observed ||
		observed.sequence !== epoch.sequence ||
		observed.hash !== epoch.hash
	)
		throw new HistoricalEvidence();
}
async function horizon(path: string) {
	const r = await fetch(`https://horizon-testnet.stellar.org${path}`, {
		cache: "no-store",
		redirect: "error",
		signal: AbortSignal.timeout(12000),
	});
	if (!r.ok) {
		await r.body?.cancel();
		if (r.status === 404 || r.status === 410) throw new HistoricalEvidence();
		throw new TestnetError("unavailable");
	}
	return read(r);
}
export async function requireEpoch(contract: string) {
	if (contract !== epoch.contract) return; // Other deployments still require their own signed approval ledger and trust pins.
	const [tip, root] = await Promise.all([latestLedger(), horizon("/")]);
	const info = z
		.object({
			network_passphrase: z.literal(Networks.TESTNET),
			history_latest_ledger: z.int().positive(),
			history_elder_ledger: z.int().positive(),
		})
		.safeParse(root);
	if (
		!info.success ||
		Math.abs(Date.now() - Number(tip.closeTime) * 1000) >= 120000 ||
		Math.abs(tip.sequence - info.data.history_latest_ledger) > 12
	)
		throw new TestnetError("invalid_response");
	const height = Math.min(tip.sequence, info.data.history_latest_ledger);
	if (
		height < epoch.sequence ||
		info.data.history_elder_ledger > epoch.sequence
	)
		throw new HistoricalEvidence();
	const block = z
		.object({ sequence: z.int(), hash: z.string(), header_xdr: z.string() })
		.safeParse(await horizon(`/ledgers/${epoch.sequence}`));
	if (!block.success) throw new TestnetError("invalid_response");
	checkAnchor(height, block.data);
	try {
		const header = xdr.LedgerHeader.fromXdr(block.data.header_xdr, "base64");
		checkAnchor(height, {
			sequence: header.ledgerSeq,
			hash: hex(hash(header.toXdr())),
		});
	} catch {
		throw new HistoricalEvidence();
	}
}
