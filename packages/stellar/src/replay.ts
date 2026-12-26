import { TESTNET } from "../../domain/src/plan.js";
import { testnetPolicy } from "./envelope.js";
import {
	Gap,
	scanPage,
	verifyPublicCall,
	type Payment,
	type Checkpoint,
} from "./payments.js";
import { TestnetError } from "./index.js";
import { equal, Insufficient, readBundle, type Bundle } from "./report.js";
import { HistoricalEvidence } from "./epoch.js";
export const pins = {
	network: TESTNET,
	owner: testnetPolicy.owner as string,
	contract: testnetPolicy.contractId as string,
	wasm: "9daa3caba0e2fcf8c487f99820b1a321a6c21661ba558e673ab976b9b32e5284",
};
export type Outcome =
	| "historicalEvidence"
	| "verifiedReport"
	| "scanProvisional"
	| "invalidReport"
	| "insufficient"
	| "verifyOffline";
export async function verify(
	text: string,
	expected?: string,
	progress?: (n: number) => void,
	trust = pins,
	adapter = { verifyPublicCall, scanPage },
) {
	let integrity = false,
		chain = false,
		complete = false,
		calculated = false,
		bundle: Bundle | undefined;
	const finish = (status: Outcome) => ({
		status,
		integrity,
		chain,
		complete,
		calculated,
		bundle,
	});
	try {
		bundle = await readBundle(text, expected);
		integrity = true;
		const b = bundle.body,
			h = b.header;
		if (
			h.networkPassphrase !== trust.network ||
			h.contractId !== trust.contract ||
			h.owner !== trust.owner ||
			trust.network !== TESTNET
		)
			return finish("invalidReport");
		calculated = b.scope === "private";
		const start = await adapter.verifyPublicCall(
			h,
			h.approval,
			h.transaction,
			h.digest,
			trust.wasm,
		);
		chain = true;
		if (b.scope === "summary") return finish("insufficient");
		const target = h.next ?? h.cutoff;
		if (target.sequence > start.target.sequence) return finish("insufficient");
		let cp: Checkpoint = { ...start, target };
		const found: Payment[] = [];
		for (let i = 0; i < 10000; i++) {
			const page = await adapter.scanPage(b.plan, cp);
			cp = page.checkpoint;
			found.push(...page.payments);
			progress?.(cp.last.sequence);
			if (!page.done) continue;
			if (
				!equal(cp.last, h.cutoff) ||
				!equal(cp.next ?? null, h.next) ||
				cp.final !== (h.status === "final")
			)
				return finish("insufficient");
			const order = (a: Payment, b: Payment) =>
				a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
			if (!equal(found.sort(order), [...b.operations].sort(order)))
				return finish("invalidReport");
			complete = true;
			return finish(cp.final ? "verifiedReport" : "scanProvisional");
		}
		return finish("insufficient");
	} catch (e) {
		if (e instanceof HistoricalEvidence) return finish("historicalEvidence");
		if (e instanceof Gap || e instanceof Insufficient)
			return finish("insufficient");
		if (
			integrity &&
			(e instanceof TestnetError ||
				e instanceof TypeError ||
				e instanceof DOMException)
		)
			return finish("verifyOffline");
		return finish("invalidReport");
	}
}
