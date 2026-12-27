import { runtimeConnection } from "./connection.js";
import { createHash, randomBytes } from "node:crypto";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql, type SQL } from "drizzle-orm";
import {
	importCsv,
	freezePlan,
	randomSalt,
	commitment,
	TESTNET,
	stroops,
	type Row,
} from "../../domain/src/index.js";
export const hash = (value: string) =>
	createHash("sha256").update(value).digest("hex");
export const secret = () => randomBytes(32).toString("hex");
export class Denied extends Error {
	constructor(readonly status: number) {
		super(String(status));
	}
}
export type Role = "owner" | "reviewer" | "distributor";
export type Session = {
	id: string;
	mfa: boolean;
	fresh: boolean;
	orgs: { id: string; name: string; role: Role }[];
};
export type Query = <T>(query: SQL) => Promise<T[]>;
type Version = {
	id: string;
	author: string;
	state: string;
	name: string;
	revision: number;
	sender: string;
	budget: string;
	deadline: string;
	digest: string | null;
	pending_hash?: string | null;
	pending_end?: number | null;
	pending_state?: string | null;
	closed_at?: string | null;
	tx_hash?: string | null;
	ledger?: string | null;
	owner_key: string | null;
	contract: string | null;
	total: number;
};
export type Draft = {
	name: string;
	sender: string;
	budget: string;
	deadline: string;
	bytes: Uint8Array;
	revision: number;
	id?: string | undefined;
};
export class Workspace {
	constructor(
		private q: Query,
		readonly session: Session,
		readonly org: string,
	) {}
	async manage(
		action: string,
		target: string | null,
		label: string | null,
		detail: string | null,
		role: Role | null,
	) {
		const invite = action === "invite" ? secret() : undefined;
		await this.q(
			sql`select manage(${action},${target},${label},${invite ? hash(invite) : detail},${role}::member_role)`,
		);
		// Check only after manage has authorized the owner and locked this organization.
		// Throwing rolls back both the invitation and its audit entry.
		if (
			invite &&
			(
				await this.q(
					sql`select 1 from members() where lower(email)=lower(${label}::text) limit 1`,
				)
			).length
		)
			throw new Denied(409);
		return invite;
	}
	async overview() {
		// Same transaction and tenant policies as the campaign list. Count each current revision once.
		const [summary] = await this.q<{
			count: number;
			drafts: number;
			reviews: number;
			budget: string;
		}>(
			sql`select count(*)::int as count, count(*) filter(where c.state='draft')::int drafts, count(*) filter(where c.state='review' and not exists(select from commitments where campaign=c.id))::int reviews, coalesce(sum(v.budget),0)::text budget from campaigns c join plan_versions v on v.org=c.org and v.campaign=c.id and v.revision=c.revision where c.org=${this.org}`,
		);
		if (!summary) throw new Denied(503);
		return {
			summary,
			trustedOwner:
				(
					await this.q<{ trusted_owner: string | null }>(
						sql`select trusted_owner from organizations where id=${this.org}`,
					)
				)[0]?.trusted_owner ?? null,
			coverage: (
				await this.q<{
					credited: string | null;
					outstanding: string | null;
					provisional: boolean;
					stale: boolean;
					covered: number;
					total: number;
				}>(
					sql`select sum((s.result#>>'{report,totals,credited}')::numeric)::text credited,sum((s.result#>>'{report,totals,outstanding}')::numeric)::text outstanding,bool_or(not s.final) provisional,bool_or(s.job is distinct from (select id from scan_jobs where campaign=c.campaign order by started desc limit 1)) stale,count(s.job)::int covered,count(*)::int total from commitments c left join lateral (select x.* from snapshots x join scan_jobs j on j.id=x.job where x.org=c.org and x.campaign=c.campaign and x.engine='stroops-v1' order by x.cutoff desc,j.finished desc limit 1) s on true where c.org=${this.org}`,
				)
			)[0],
			recent: (await this.list()).slice(0, 5),
			activity: (await this.activity()).slice(0, 5),
		};
	}
	async team() {
		const [profile] = await this.q<{ kind: string }>(
			sql`select kind from organizations where id=${this.org}`,
		);
		const members = await this.q<{ person: string; email: string; role: Role }>(
			sql`select * from members()`,
		);
		const invites = await this.q<{
			id: string;
			email: string;
			role: Role;
			expires: string;
			expired: boolean;
		}>(
			sql`select id,email,role,expires,expires<=now() expired from invitations where used is null order by expires desc`,
		);
		return { members, invites, kind: profile?.kind };
	}
	async activity(search = "", event = "", day = "", page = 0) {
		return this.q<{
			id: string;
			actor: string;
			action: string;
			at: string;
			record: string;
			campaign: string | null;
		}>(
			sql`select a.id,a.actor,a.action,a.at,a.record,v.name campaign from audit_events a left join campaigns c on c.org=a.org and c.id=a.record left join plan_versions v on v.campaign=c.id and v.revision=c.revision where (${event}::text='' or a.action=${event}) and (${day}::text='' or (a.at at time zone 'UTC')::date=nullif(${day},'')::date) and strpos(lower(concat_ws(' ',a.actor,a.record,a.action,v.name)),lower(${search}::text))>0 order by a.at desc,a.id limit 51 offset ${page * 50}`,
		);
	}
	async list(search = "", state = "", page = 0, until = "", oldest = false) {
		return this.q<Version>(
			sql`select c.id,c.author,c.revision,case when r.tx_hash is null then c.state::text else 'confirmed' end state,v.name,v.sender,v.budget,v.deadline,f.digest,f.owner_key,f.contract,count(*) over()::int total from campaigns c join plan_versions v on v.campaign=c.id and v.revision=c.revision left join frozen f on f.campaign=c.id left join commitments r on r.campaign=c.id where (position(lower(${search}) in lower(v.name||c.id::text))>0) and (${state}='' or (case when r.tx_hash is null then c.state::text else 'confirmed' end)=${state}) and v.deadline<=${until || "infinity"}::timestamptz order by v.created ${oldest ? sql`asc` : sql`desc`},c.id limit 20 offset ${page * 20}`,
		);
	}
	async detail(id: string, rev?: number) {
		const [version] = await this.q<Version>(
			sql`select c.id,c.author,case when r.tx_hash is null then c.state::text else 'confirmed' end state,v.name,v.sender,v.budget,v.deadline,v.revision,f.digest,f.owner_key,f.contract,r.tx_hash,r.ledger,r.closed_at,a.expected_hash pending_hash,extract(epoch from a.expires)::integer pending_end,case when a.dispatch_at is not null then 'dispatched' when a.invalidated then 'blocked' else a.state end pending_state from campaigns c join plan_versions v on v.campaign=c.id and v.revision=coalesce(${rev ?? null}::int,c.revision) left join frozen f on f.campaign=c.id and f.revision=v.revision left join commitments r on r.campaign=f.campaign left join approval_attempts a on a.campaign=f.campaign and a.signer=actor() and a.state in ('pending','unknown') where c.id=${id}`,
		);
		if (!version) throw new Denied(404);
		const rows = await this.q<Row>(
			sql`select id,destination,amount::text as "amountStroops" from obligations where campaign=${id} and revision=${version.revision} order by id collate "C"`,
		);
		const history = await this.q<{ revision: number; created: string }>(
			sql`select revision,created from plan_versions where campaign=${id} order by revision desc`,
		);
		return { version, rows, history };
	}
	async save(d: Draft) {
		const rows = importCsv(d.bytes, { ...d, nowMs: Date.now() });
		const id =
			d.id ??
			(
				await this.q<{ id: string }>(
					sql`insert into campaigns(org,author) values(tenant(),actor()) returning id`,
				)
			)[0]?.id;
		if (!id) throw new Denied(409);
		const [updated] = await this.q<{ revision: number }>(
			sql`update campaigns set revision=revision+1 where id=${id} and revision=${d.revision} and state='draft' returning revision`,
		);
		if (!updated) throw new Denied(409);
		const revision = updated.revision;
		await this.q(
			sql`insert into plan_versions(org,campaign,revision,name,sender,budget,deadline) values(tenant(),${id},${revision},${d.name},${d.sender},${String(stroops(d.budget))},${d.deadline})`,
		);
		await this.q(
			sql`insert into obligations(org,campaign,revision,id,destination,amount) select tenant(),${id},${revision},id,destination,"amountStroops"::numeric from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as x(id text,destination text,"amountStroops" text)`,
		);
		await this.q(sql`select record_event('draft',${id})`);
		return id;
	}
	async submit(id: string, revision: number) {
		const [locked] = await this.q(
			sql`select id from campaigns where id=${id} and revision=${revision} and state='draft' for update`,
		);
		if (!locked) throw new Denied(409);
		const { version, rows } = await this.detail(id);
		const [trust] = await this.q<{ trusted_owner: string; contract: string }>(
			sql`select trusted_owner,contract from organizations`,
		);
		if (!trust?.trusted_owner || !trust.contract) throw new Denied(503);
		if (new Date(version.deadline).getTime() <= Date.now())
			throw new Denied(422);
		const plan = freezePlan({
			version: 2,
			asset: "native",
			campaignId: id,
			sender: version.sender,
			owner: trust.trusted_owner,
			contractId: trust.contract,
			networkPassphrase: TESTNET,
			salt: randomSalt(),
			deadline: new Date(version.deadline).toISOString(),
			totalStroops: version.budget,
			rows,
		});
		const { bytes, digest } = await commitment(plan);
		await this.q(
			sql`insert into frozen values(tenant(),${id},${revision},decode(${Buffer.from(bytes).toString("hex")},'hex'),${digest},${plan.owner},${plan.contractId})`,
		);
		await this.q(sql`update campaigns set state='review' where id=${id}`);
		await this.q(sql`select record_event('review',${id})`);
		return digest;
	}
}
export class Store {
	readonly pool: Pool;
	readonly identity: Pool;
	constructor(url: string, identityUrl: string, max = 5) {
		if (!url || !identityUrl || url === identityUrl) throw new Denied(503);
		const appConfig = runtimeConnection(url, "ap_app"),
			identityConfig = runtimeConnection(identityUrl, "ap_identity");
		if (
			new URL(url).host !== new URL(identityUrl).host ||
			new URL(url).pathname !== new URL(identityUrl).pathname
		)
			throw new Denied(503);
		const connect = (config: typeof appConfig) =>
			new Pool({
				...config,
				max,
				idleTimeoutMillis: 10000,
				allowExitOnIdle: true,
				options: "-c search_path=ap,pg_catalog -c statement_timeout=10000",
			});
		this.pool = connect(appConfig);
		this.identity = connect(identityConfig);
		for (const pool of [this.pool, this.identity])
			pool.on("error", () => console.error("database.connection_lost"));
	}
	async close() {
		await Promise.all([this.pool.end(), this.identity.end()]);
	}
	async throttle(key: string, max: number) {
		const result = await this.identity.query(
			"insert into limits values($1,1,now()+interval '5 minutes') on conflict(bucket) do update set hits=case when limits.until_at<now() then 1 else limits.hits+1 end,until_at=case when limits.until_at<now() then excluded.until_at else limits.until_at end returning hits",
			[hash(key)],
		);
		if (result.rows[0].hits > max) throw new Denied(429);
	}
	async generation(email: string): Promise<string> {
		const r = await this.identity.query(
			"select auth_generation from users where email=$1",
			[email],
		);
		return r.rows[0]?.auth_generation ?? "0";
	}
	// Commit the fence before contacting the provider. Only a completed fresh reset may lift it.
	async protectReset(id: string, email: string, change: () => Promise<void>) {
		const client = await this.identity.connect();
		let stage = "lock";
		try {
			const lock = await client.query(
				"select pg_try_advisory_lock(hashtextextended($1,0)) ok",
				[id],
			);
			if (!lock.rows[0].ok) throw new Denied(409);
			stage = "fence";
			await client.query("begin");
			await client.query(
				"insert into users(id,email,recovering) values($1,$2,true) on conflict(id) do update set recovering=true",
				[id, email],
			);
			await client.query("select recover_sessions($1)", [id]);
			const generation = (
				await client.query("select auth_generation from users where id=$1", [
					id,
				])
			).rows[0].auth_generation;
			await client.query("commit");
			stage = "provider";
			await change();
			stage = "release";
			const result = await client.query(
				"update users set recovering=false,auth_generation=auth_generation+1 where id=$1 and auth_generation=$2 and recovering",
				[id, generation],
			);
			if (result.rowCount !== 1) throw new Denied(503);
		} catch (error) {
			console.error("auth.recovery_incomplete", { stage });
			throw error;
		} finally {
			client.release(true);
		}
	}
	async issue(id: string, email: string, mfa: boolean, generation = "0") {
		const token = secret();
		await drizzle(this.identity).transaction(async (tx) => {
			const user = await tx.execute(
				sql`insert into users(id,email) values(${id},${email}) on conflict(id) do update set email=excluded.email where not users.recovering and users.auth_generation=${generation} returning id`,
			);
			if (!user.rows.length) throw new Denied(409);
			await tx.execute(
				sql`insert into sessions(token,person,mfa) values(${hash(token)},${id},${mfa})`,
			);
		});
		return token;
	}
	async recover(id: string) {
		await this.identity.query("select recover_sessions($1)", [id]);
	}
	async run<T>(
		token: string,
		org: string,
		fn: (workspace: Workspace, q: Query) => Promise<T>,
	) {
		return drizzle(this.pool).transaction(async (tx) => {
			const q: Query = async <V>(query: SQL) =>
				(await tx.execute(query)).rows as V[];
			await q(
				sql`select set_config('ap.token',${hash(token)},true),set_config('ap.org',${org},true)`,
			);
			const [row] = await q<{ s: Session | null }>(
				sql`select identity_info() s`,
			);
			if (!row?.s) throw new Denied(401);
			if (org && !row.s.orgs.some((o) => o.id === org)) throw new Denied(404);
			return fn(new Workspace(q, row.s, org), q);
		});
	}
	async create(token: string, name: string, kind: string, display: string) {
		return this.run(
			token,
			"",
			async (_, q) =>
				(
					await q<{ id: string }>(
						sql`select create_org(${name},${kind},${display}) id`,
					)
				)[0]?.id,
		);
	}
	async join(token: string, invite: string) {
		return this.run(
			token,
			"",
			async (_, q) =>
				(await q<{ id: string }>(sql`select join_org(${hash(invite)}) id`))[0]
					?.id,
		);
	}
	async logout(token: string) {
		await this.run(token, "", async (_, q) => q(sql`select finish_session()`));
	}
}
