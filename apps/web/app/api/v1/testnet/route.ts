import { sql } from "drizzle-orm";
import { HistoricalEvidence } from "../../../../../../packages/stellar/src/epoch";
import { verifiedContract } from "../../../../../../packages/stellar/src/commit";
import { context, store } from "../../../../lib/server";
import {
	health,
	TestnetError,
} from "../../../../../../packages/stellar/src/index";
import { Denied } from "../../../../../../packages/db/src/service";

// Only public network health is shared. Authenticate every request before reading it.
let cached: Promise<boolean> | undefined;
let expires = 0;
function available() {
	if (!cached || Date.now() >= expires) {
		expires = Date.now() + 30000;
		cached = health()
			.then(() => true)
			.catch((error) => {
				if (error instanceof TestnetError && error.retryAfterMs)
					expires = Math.max(expires, Date.now() + error.retryAfterMs);
				return false;
			});
	}
	return cached;
}
export async function GET(request: Request) {
	const { token, org } = await context();
	if (!token || !org) return new Response(null, { status: 401 });
	let binding:
		| { trusted_owner: string | null; contract: string | null }
		| undefined;
	const selected = new URL(request.url).searchParams.get("org");
	if (selected && selected !== org) return new Response(null, { status: 409 });
	try {
		binding = await store().run(token, org, async (w, q) => {
			if (!w.session.orgs.some((o) => o.id === org)) throw new Denied(403);
			if (!selected) return undefined;
			return (
				await q<{ trusted_owner: string | null; contract: string | null }>(
					sql`select trusted_owner,contract from organizations where id=tenant()`,
				)
			)[0];
		});
	} catch (error) {
		return new Response(null, {
			status: error instanceof Denied ? error.status : 503,
		});
	}
	const connected = await available();
	let historical = false;
	const contract =
		connected && binding
			? await verifiedContract(org, binding).catch((e) => {
					historical = e instanceof HistoricalEvidence;
					return null;
				})
			: null;
	return Response.json(
		selected
			? { connected, contract, ...(historical ? { historical } : {}) }
			: { connected },
		{
			status: connected ? 200 : 503,
			headers: { "Cache-Control": "private, no-store" },
		},
	);
}
