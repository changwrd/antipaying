import { reportList } from "../../../packages/db/src/reports";
import { scanView } from "../../../packages/db/src/scan";
import { linkedWallet } from "../../../packages/db/src/wallet";
import { Store, Denied } from "../../../packages/db/src/service";
import { cookies } from "next/headers";
import { sql } from "drizzle-orm";
import { z } from "zod";
let current: Store | undefined;
export function store() {
	current ??= new Store(
		process.env.DATABASE_URL || "",
		process.env.IDENTITY_DATABASE_URL || "",
		process.env.VERCEL === "1" ? 2 : 5,
	);
	return current;
}
export const secure =
	process.env.NODE_ENV === "production" ||
	process.env.APP_ORIGIN?.startsWith("https://") === true;
export const cookieName = secure ? "__Host-ap" : "ap";
export const options = {
	secure,
	path: "/",
	httpOnly: true,
	sameSite: "lax" as const,
	maxAge: 28800,
};
export async function context() {
	const jar = await cookies();
	return {
		token: jar.get(cookieName)?.value || "",
		org: jar.get("org")?.value || "",
	};
}
export async function load(path: string, query: Record<string, string>) {
	const { token, org } = await context();
	if (!token) throw new Denied(401);
	const selected = path === "onboarding" ? "" : org;
	return store().run(token, selected, async (w, q) => {
		const active = w.session.orgs.find((o) => o.id === org);
		const role = active?.role;
		const common = { session: w.session, org: active?.id ?? "", role };
		if (path === "account") {
			const [row] = await q<{
				info: {
					display: string;
					email: string;
					sessions: {
						id: string;
						current: boolean;
						created: string;
						touched: string;
						mfa: boolean;
					}[];
				};
			}>(sql`select my_settings() info`);
			return {
				...common,
				settings: row?.info,
				wallet: role ? await linkedWallet(q) : null,
				trusted: role
					? ((
							await q<{ trusted_owner: string | null }>(
								sql`select trusted_owner from organizations where id=tenant()`,
							)
						)[0]?.trusted_owner ?? null)
					: null,
			};
		}
		if (!role) return common;
		if (path === "exceptions") {
			if (role === "distributor") throw new Denied(403);
			const page = z.coerce
				.number()
				.int()
				.min(0)
				.max(1000000)
				.default(0)
				.parse(query.page);
			const cases = await q<{
				campaign: string;
				name: string;
				issue: string;
				status: string;
				stage: string;
				actor: string | null;
				cutoff: string;
			}>(sql`with latest as (
 select distinct on (s.campaign) s.org,s.id,s.campaign,s.cutoff,s.job,s.result->'report'->'rows' items,v.name from snapshots s join scan_jobs j on j.id=s.job and j.org=s.org join campaigns c on c.id=s.campaign and c.org=s.org join plan_versions v on v.campaign=c.id and v.revision=c.revision where s.engine='stroops-v1' order by s.campaign,s.cutoff desc,j.finished desc,s.id
 ) select l.campaign,l.name,l.cutoff,d.issue,d.status,coalesce(n.stage,'openCase') stage,n.actor from latest l cross join lateral (
 select r->>'destination' issue,case when r->>'wrongAsset'='true' then 'wrong' else r->>'status' end status from jsonb_array_elements(l.items) r where r->>'status'<>'matched' or r->>'wrongAsset'='true'
 union select o.evidence->>'destination','unlisted' from scan_observations b join operations o using(org,network,operation_id) where b.org=l.org and b.job=l.job and b.campaign=l.campaign and not exists(select from jsonb_array_elements(l.items) r where r->>'destination'=o.evidence->>'destination')
 ) d left join findings f on f.org=l.org and f.snapshot=l.id and f.issue=d.issue left join lateral (select stage,actor from review_notes where org=l.org and finding=f.id order by written desc limit 1) n on true order by l.name,l.campaign,d.status,d.issue limit 51 offset ${page * 50}`);
			return {
				...common,
				cases: cases.slice(0, 50),
				page,
				more: cases.length > 50,
			};
		}
		if (path === "reports") {
			if (role !== "reviewer" && role !== "owner") throw new Denied(403);
			return { ...common, reports: await reportList(q) };
		}
		if (path === "team") {
			if (role !== "owner") throw new Denied(403);
			return { ...common, team: await w.team() };
		}
		if (path === "activity") {
			const page = z.coerce
				.number()
				.int()
				.min(0)
				.max(1000000)
				.default(0)
				.parse(query.page);
			const events = await w.activity(
				z.string().max(100).default("").parse(query.search),
				z.string().max(80).default("").parse(query.event),
				z
					.union([z.iso.date(), z.literal("")])
					.default("")
					.parse(query.day),
				page,
			);
			return {
				...common,
				events: events.slice(0, 50),
				more: events.length > 50,
				page,
				actions: await q<{ action: string }>(
					sql`select distinct action from audit_events order by action`,
				),
			};
		}
		if (path === "campaigns/new" && role !== "distributor")
			throw new Denied(403);
		if (path.startsWith("campaigns/") && path !== "campaigns/new") {
			const detail = await w.detail(
				z.uuid().parse(path.split("/")[1]),
				z.coerce.number().int().positive().optional().parse(query.rev),
			);
			if (
				path.endsWith("/approval") &&
				(role !== "owner" ||
					w.session.id === detail.version.author ||
					!detail.version.digest)
			)
				throw new Denied(403);
			const scan = detail.version.tx_hash
				? await scanView(
						q,
						detail.version.id,
						z.coerce
							.number()
							.int()
							.min(0)
							.max(10000)
							.default(0)
							.parse(query.evidence),
					)
				: undefined;
			return {
				...common,
				detail,
				scan,
				notes:
					scan && role !== "distributor"
						? await q<{
								id: string;
								issue: string;
								written: string;
								body: string;
								stage: string;
								actor: string;
								cutoff: string;
							}>(
								sql`select n.id,f.issue,n.written,n.body,n.stage,n.actor,s.cutoff from review_notes n join findings f on f.org=n.org and f.id=n.finding join snapshots s on s.org=f.org and s.id=f.snapshot where s.campaign=${detail.version.id} order by n.written desc`,
							)
						: [],
				reports:
					scan && role !== "distributor"
						? await reportList(q, detail.version.id)
						: [],
			};
		}
		if (path === "workspace")
			return {
				...common,
				overview: await w.overview(),
				linked: await linkedWallet(q),
			};
		if (path === "campaigns") {
			const filters = z
				.object({
					search: z.string().max(100).default(""),
					state: z.enum(["", "draft", "review", "confirmed"]).default(""),
					page: z.coerce.number().int().min(0).max(10000).default(0),
					until: z.union([z.iso.date(), z.literal("")]).default(""),
					sort: z.string().optional(),
				})
				.parse(query);
			return {
				...common,
				list: await w.list(
					filters.search,
					filters.state,
					filters.page,
					filters.until ? `${filters.until}T23:59:59.999Z` : "",
					filters.sort === "old",
				),
			};
		}
		return common;
	});
}
export type Data = Awaited<ReturnType<typeof load>>;
