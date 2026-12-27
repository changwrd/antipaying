import {
	approval,
	ApprovalDenied,
} from "../../../../../packages/db/src/approval";
import { sql } from "drizzle-orm";
import { walletAction } from "../../../../../packages/db/src/wallet";
import {
	account as readAccount,
	TestnetError,
	validAddress,
} from "../../../../../packages/stellar/src/index";
import { TESTNET, xlm } from "../../../../../packages/domain/src/index";
import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { account, SupabaseProvider } from "../../../lib/auth";
import { store, context, cookieName, options } from "../../../lib/server";
import {
	reportAction,
	reportList,
} from "../../../../../packages/db/src/reports";
import { pack } from "../../../../../packages/stellar/src/report";
import { Denied, secret, hash } from "../../../../../packages/db/src/service";
import { ValidationError } from "../../../../../packages/domain/src/index";
import {
	HistoricalEvidence,
	requireEpoch,
} from "../../../../../packages/stellar/src/epoch";
export const runtime = "nodejs";
export const maxDuration = 120;
const json = (value: unknown, status = 200) =>
	NextResponse.json(value, {
		status,
		headers: { "Cache-Control": "private, no-store" },
	});
const csrf = `${cookieName}-csrf`;
export async function GET() {
	const jar = await cookies();
	const nonce = jar.get(csrf)?.value || secret();
	jar.set(csrf, nonce, options);
	return json({ nonce });
}
const text = z.string().trim().min(1).max(100);
const role = z.enum(["owner", "reviewer", "distributor"]);
const uuid = z.uuid();
const revision = z.coerce.number().int().min(0);
async function handle(req: NextRequest) {
	const jar = await cookies();
	const origin = process.env.APP_ORIGIN;
	if (
		!origin ||
		req.headers.get("origin") !== origin ||
		!jar.get(csrf)?.value ||
		jar.get(csrf)?.value !== req.headers.get("x-csrf")
	)
		throw new Denied(403);
	const size = Number(req.headers.get("content-length"));
	if (!size || size > 120000) throw new Denied(413);
	const fields = await req.formData();
	const raw = Object.fromEntries(fields);
	const action = text.parse(raw.action);
	const { token, org } = await context();
	const db = store();
	const go = (path: string) => json({ path: `/${path}` });
	const choose = (id?: string) => {
		if (!id) throw new Denied(404);
		jar.set("org", id, options);
		return go("workspace");
	};
	if (action === "report.public") {
		await db.throttle(`public-report:${jar.get(csrf)?.value}`, 30);
		const code = z
			.string()
			.regex(/^[a-f0-9]{64}$/)
			.parse(raw.code);
		const body = (
			await db.pool.query("select ap.public_summary($1) body", [hash(code)])
		).rows[0]?.body;
		if (!body || body.scope !== "summary") throw new Denied(404);
		return json(await pack(body));
	}
	if (action === "logout") {
		if (token)
			await db.logout(token).catch((e) => {
				if (!(e instanceof Denied && e.status === 401)) throw e;
			});
		jar.delete(cookieName);
		jar.delete("org");
		jar.delete(csrf);
		return go("sign-in");
	}
	if (account.shape.action.safeParse(action).success) {
		const input = account.parse({
			...raw,
			locale:
				action === "register" || action === "login"
					? jar.get("language")?.value
					: undefined,
		});
		const source =
			process.env.TRUST_PROXY === "1" ? req.headers.get("x-real-ip") : "local";
		await db.throttle(`source:${source}`, 100);
		await db.throttle(`identity:${input.email}`, 12);
		if (["register", "resend", "recover"].includes(action))
			await db.throttle(`mail:${input.email}`, 3);
		const generation =
			input.action === "login" || input.action === "enroll"
				? await db.generation(input.email)
				: "0";
		const result = await new SupabaseProvider(
			db.protectReset.bind(db),
		).authenticate(input);
		if (result.recovered) {
			jar.delete(cookieName);
			jar.delete("org");
			jar.delete(csrf);
		}
		if (!result.identity)
			return json({
				message: result.message,
				setup: result.setup,
				factor: result.factor,
			});
		const { id, email, mfa } = result.identity;
		if (token)
			await db.logout(token).catch((e) => {
				if (!(e instanceof Denied && e.status === 401)) throw e;
			});
		const next = await db.issue(id, email, mfa, generation);
		jar.set(cookieName, next, options);
		jar.delete(csrf);
		jar.delete("org");
		const session = await db.run(next, "", async (w) => w.session);
		return session.orgs[0] ? choose(session.orgs[0].id) : go("onboarding");
	}
	if (!token) throw new Denied(401);
	await db.throttle(`write:${token}`, 120);
	if (action === "personal" || action === "endSession")
		return db.run(token, "", async (_, q) => {
			await q(
				sql`select change_settings(${action === "personal" ? text.parse(raw.display) : null},${action === "endSession" ? uuid.parse(raw.target) : null})`,
			);
			return go("account");
		});
	if (action === "create")
		return choose(
			await db.create(
				token,
				text.parse(raw.name),
				text.parse(raw.kind),
				text.parse(raw.display),
			),
		);
	if (action === "join")
		return choose(
			await db.join(
				token,
				z
					.string()
					.trim()
					.regex(/^[a-f0-9]{64}$/)
					.parse(raw.invite),
			),
		);
	if (action === "switch") {
		const target = uuid.parse(raw.target);
		await db.run(token, target, async () => true);
		return choose(target);
	}
	if (action === "report.originals") {
		if (!org) throw new Denied(403);
		await db.throttle(`report:${token}`, 30);
		return db.run(token, org, async (w, q) => {
			const active = w.session.orgs.find((o) => o.id === org);
			if (!active || (active.role !== "owner" && active.role !== "reviewer"))
				throw new Denied(403);
			const records = (await reportList(q))
				.filter((r) => r.id)
				.map(({ id, snapshot, name, cutoff }) => ({
					id,
					snapshot,
					name,
					cutoff,
				}));
			return json({ org, organization: active.name, records });
		});
	}
	if (!org || org !== raw.org) throw new Denied(409);
	if (action === "investigation")
		return db.run(token, org, async (_, q) => {
			const sid = uuid.parse(raw.snapshot);
			const [item] = await q<{ campaign: string }>(
				sql`select campaign from snapshots where id=${sid}`,
			);
			if (!item) throw new Denied(403);
			await q(
				sql`select annotate(${sid},${text.parse(raw.destination)},${z.enum(["openCase", "investigating", "reviewed"]).parse(raw.stage)},${z.string().trim().min(1).max(2000).parse(raw.note)})`,
			);
			return go(`campaigns/${item.campaign}#cases`);
		});
	if (action.startsWith("report.")) {
		const name = z
			.enum(["report.issue", "report.open", "report.share", "report.revoke"])
			.parse(action);
		await db.throttle(`report:${token}`, 30);
		return db.run(token, org, async (w, q) => {
			const role = w.session.orgs.find((o) => o.id === org)?.role;
			if (
				(role !== "owner" && role !== "reviewer") ||
				(name === "report.issue" && role !== "reviewer") ||
				((name === "report.share" || name === "report.revoke") &&
					(role !== "owner" || !w.session.fresh || !w.session.mfa))
			)
				throw new Denied(403);
			if (name === "report.share") {
				const [record] = await q<{ contract: string }>(
					sql`select f.contract from snapshots s join frozen f using(org,campaign) where s.id=${uuid.parse(raw.snapshot)}`,
				);
				if (!record) throw new Denied(404);
				await requireEpoch(record.contract);
			}
			return json(await reportAction(q, uuid.parse(raw.snapshot), name));
		});
	}
	if (action === "scan" || action === "scan.cancel") {
		await db.throttle(`scan:${token}`, 12);
		const id = uuid.parse(raw.id),
			request = uuid.parse(raw.request);
		return db.run(token, org, async (w, q) => {
			if (w.session.orgs.find((o) => o.id === org)?.role !== "reviewer")
				throw new Denied(403);
			if (action === "scan.cancel") {
				const [r] = await q<{ ok: boolean }>(
					sql`select cancel_scan(${id},${request}) ok`,
				);
				if (!r?.ok) throw new Denied(409);
				return json({ ok: true });
			}
			const [job] = await q<{ id: string | null }>(
				sql`select request_scan(${id},${request}) id`,
			);
			if (!job?.id) throw new Denied(404);
			return json(job, 202);
		});
	}
	if (action.startsWith("approval.")) {
		z.enum([
			"approval.prepare",
			"approval.validate",
			"approval.signed",
			"approval.cancel",
			"approval.submit",
			"approval.check",
		]).parse(action);
		await db.throttle(`approval:${token}`, 12);
		const outcome = await db.run(token, org, (w, q) =>
			approval(
				w,
				q,
				uuid.parse(raw.id),
				action,
				z
					.string()
					.max(64)
					.parse(raw.hash ?? ""),
				z
					.string()
					.max(60000)
					.parse(raw.envelope ?? ""),
				z
					.string()
					.max(71)
					.parse(raw.confirmation ?? ""),
			),
		);
		if (typeof outcome !== "function") return json(outcome);
		const result = await outcome();
		console.info("approval.dispatch", {
			state: result.state,
			status: result.status,
		});
		return json(result);
	}
	if (action.startsWith("wallet.")) {
		const address = z.string().refine(validAddress).parse(raw.address);
		if (raw.network !== TESTNET) throw new Denied(422);
		const op = z
			.enum(["balance", "challenge", "verify", "remove"])
			.parse(action.slice(7));
		if (op === "balance") {
			await db.run(token, org, async () => true);
			const result = await readAccount(address);
			return json({
				balance: result.exists ? xlm(result.stroops) : null,
				ledger: result.latestLedger,
			});
		}
		await db.throttle(`wallet:${token}`, 24);
		const signature =
			op === "verify" ? z.string().max(88).parse(raw.signature) : "";
		const result = await db.run(token, org, (w, q) =>
			walletAction(w, q, origin, op, address, signature),
		);
		return json(result, result.ok ? 200 : 409);
	}
	return db.run(token, org, async (w) => {
		const current = w.session.orgs.find((o) => o.id === org)?.role;
		if (action === "draft" || action === "review") {
			if (current !== "distributor") throw new Denied(403);
			if (action === "review") {
				const id = uuid.parse(raw.id);
				await w.submit(id, revision.parse(raw.revision));
				return go(`campaigns/${id}`);
			}
			await db.throttle(`upload:${token}`, 30);
			const file = raw.csv;
			if (!(file instanceof File) || file.size > 102400) throw new Denied(422);
			const d = z
				.object({
					name: text,
					sender: text,
					budget: text,
					deadline: z.iso.datetime(),
					revision,
					id: uuid.optional(),
				})
				.parse(raw);
			const id = await w.save({
				...d,
				deadline: new Date(d.deadline).toISOString(),
				bytes: new Uint8Array(await file.arrayBuffer()),
			});
			return go(`campaigns/${id}`);
		}
		if (current !== "owner") throw new Denied(403);
		if (action === "invite")
			return json({
				invite: await w.manage(
					action,
					null,
					z.email().parse(raw.email).toLowerCase(),
					null,
					role.parse(raw.role),
				),
			});
		if (action === "profile")
			await w.manage(
				action,
				null,
				text.parse(raw.name),
				text.parse(raw.kind),
				null,
			);
		else if (["revoke", "assign", "cancel"].includes(action))
			await w.manage(
				action,
				uuid.parse(raw.target),
				null,
				null,
				action === "assign" ? role.parse(raw.role) : null,
			);
		else throw new Denied(422);
		return go("team");
	});
}
export async function POST(req: NextRequest) {
	try {
		return await handle(req);
	} catch (e) {
		if (e instanceof HistoricalEvidence)
			return json({ status: 409, reason: "historicalEvidence" }, 409);
		if (e instanceof ApprovalDenied)
			console.warn("approval.denied", { reason: e.reason, status: e.status });
		if (e instanceof ApprovalDenied)
			return json({ status: e.status, reason: e.reason }, e.status);
		if (e instanceof TestnetError)
			return json({ status: 503, reason: "approvalRpc" }, 503);
		if (e instanceof ValidationError)
			return json({ field: e.field, row: e.row, reason: e.reason }, 422);
		const dbError = e instanceof Error && e.cause ? e.cause : e;
		const code =
			dbError && typeof dbError === "object" && "code" in dbError
				? String(dbError.code)
				: "";
		const status =
			e instanceof Denied
				? e.status
				: e instanceof z.ZodError
					? 422
					: code === "42501"
						? 403
						: ["23505", "23514", "40001", "40P01"].includes(code)
							? 409
							: 503;
		if (status === 503 && !(e instanceof Denied))
			console.error(
				"api.unavailable",
				[
					"ECONNREFUSED",
					"ETIMEDOUT",
					"ENOTFOUND",
					"28P01",
					"3D000",
					"42P01",
					"53300",
					"57P03",
				].includes(code)
					? code
					: "unexpected",
			);
		return json({ status }, status);
	}
}
