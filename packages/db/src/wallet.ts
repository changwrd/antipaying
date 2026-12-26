import { sql } from "drizzle-orm";
import {
	ownershipMessage,
	verifyOwnership,
} from "../../stellar/src/ownership.js";
import { validAddress } from "../../stellar/src/index.js";
import { Denied, secret, type Workspace, type Query } from "./service.js";

export async function linkedWallet(q: Query) {
	return (
		(await q<{ address: string }>(sql`select address from wallet_proofs`))[0]
			?.address ?? null
	);
}
export async function walletAction(
	w: Workspace,
	q: Query,
	origin: string,
	action: "challenge" | "verify" | "remove",
	address: string,
	signature = "",
) {
	if (!validAddress(address) || !w.org || new URL(origin).origin !== origin)
		throw new Denied(422);
	const person = w.session.id,
		org = w.org;
	// Serialize competing tabs and sessions for this membership, including removal.
	await q(
		sql`select pg_advisory_xact_lock(hashtextextended(${org + person},0))`,
	);
	if (action === "remove") {
		await q(sql`delete from wallet_challenges`);
		const removed = await q(
			sql`delete from wallet_proofs where address=${address} returning id`,
		);
		return { ok: removed.length === 1 };
	}
	if (await linkedWallet(q)) throw new Denied(409);
	if (action === "challenge") {
		const nonce = secret();
		await q(sql`delete from wallet_challenges`);
		const [row] = await q<{ expires: string | Date }>(
			sql`insert into wallet_challenges(org,person,session_hash,address,origin,nonce,expires) values(tenant(),actor(),current_setting('ap.token'),${address},${origin},${nonce},date_trunc('milliseconds',clock_timestamp()+interval '2 minutes')) returning expires`,
		);
		if (!row) throw new Denied(503);
		return {
			ok: true,
			message: ownershipMessage({
				person,
				org,
				address,
				origin,
				nonce,
				expires: new Date(row.expires),
			}),
		};
	}
	// Commit consumption even for an invalid signature. The route returns an error without throwing.
	const [row] = await q<{ expires: string | Date; nonce: string }>(
		sql`delete from wallet_challenges where session_hash=current_setting('ap.token') and origin=${origin} and address=${address} and expires>clock_timestamp() returning nonce,expires`,
	);
	if (
		!row ||
		!verifyOwnership(
			address,
			ownershipMessage({
				person,
				org,
				address,
				origin,
				nonce: row.nonce,
				expires: new Date(row.expires),
			}),
			signature,
		)
	)
		return { ok: false };
	const saved = await q(
		sql`insert into wallet_proofs(org,person,address) values(tenant(),actor(),${address}) on conflict do nothing returning id`,
	);
	return { ok: saved.length === 1 };
}
