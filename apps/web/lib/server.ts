import { reportList } from "../../../packages/db/src/reports";
import { scanView } from "../../../packages/db/src/scan";
import { linkedWallet } from "../../../packages/db/src/wallet";
import { Store, Denied } from "../../../packages/db/src/service";
import { cookies } from "next/headers";
import { z } from "zod";
let current: Store | undefined;
export function store() {
	current ??= new Store(
		process.env.DATABASE_URL || "",
		process.env.IDENTITY_DATABASE_URL || "",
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
		if (!role) return common;
		if (path === "reports") {
			if (role !== "reviewer" && role !== "owner") throw new Denied(403);
			return { ...common, reports: await reportList(q) };
		}
		if (path === "team") {
			if (role !== "owner") throw new Denied(403);
			return { ...common, team: await w.team() };
		}
		if (path === "activity") return { ...common, events: await w.activity() };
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
