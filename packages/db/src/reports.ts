import { sql } from "drizzle-orm";
import { pack, readBundle, type Body } from "../../stellar/src/report.js";
import { Denied, hash, secret, type Query } from "./service.js";
export async function reportList(q: Query, campaign?: string) {
	return q<{
		snapshot: string;
		campaign: string;
		name: string;
		cutoff: string;
		final: boolean;
		id: string | null;
		generated: string | null;
		expires: string | null;
	}>(
		sql`select s.id snapshot,s.campaign,v.name,s.cutoff,s.final,r.id,r.generated,case when l.revoked is null and l.expires>now() then l.expires end expires from snapshots s join frozen f using(org,campaign) join plan_versions v using(org,campaign,revision) left join reports r on r.org=s.org and r.snapshot=s.id left join report_links l on l.org=r.org and l.report=r.id where access_role() in ('owner','reviewer') and (${campaign ?? null}::uuid is null or s.campaign=${campaign ?? null}) order by s.cutoff desc,r.generated desc`,
	);
}
export async function reportAction(q: Query, sid: string, action: string) {
	const [row] = await q<{
		packet: { body: Body; expected: string | null } | null;
	}>(sql`select report_open(${sid},${action === "report.issue"}) packet`);
	if (!row?.packet) throw new Denied(404);
	const { body, expected } = row.packet;
	const bundle = await readBundle(
		JSON.stringify(await pack(body)),
		expected || undefined,
	);
	if (expected === "")
		await q(sql`select seal_report(${body.header.id},${bundle.hash})`);
	if (action === "report.share" || action === "report.revoke") {
		const token = action === "report.share" ? secret() : null;
		const [link] = await q<{ expires: string | null }>(
			sql`select change_link(${sid},${token ? hash(token) : null}) expires`,
		);
		return { bundle, token, expires: link?.expires };
	}
	return { bundle };
}
