import type { ClientBase, ClientConfig } from "pg";
export type RuntimeRole = "ap_app" | "ap_identity" | "ap_scan";
// Do not pass arbitrary DSN query parameters through to pg. They can override TLS, user or startup settings.
export function connection(value: string, role?: RuntimeRole): ClientConfig {
	let u: URL;
	try {
		u = new URL(value);
	} catch {
		throw Error("Invalid PostgreSQL configuration");
	}
	const local = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
	if (
		!["postgresql:", "postgres:"].includes(u.protocol) ||
		!u.username ||
		!u.password ||
		!/^\/[a-zA-Z0-9_-]+$/.test(u.pathname) ||
		u.hash ||
		(role && u.username !== role) ||
		(local && process.env.VERCEL === "1")
	)
		throw Error("Invalid PostgreSQL endpoint or role");
	if (local && !u.search)
		return { connectionString: value, connectionTimeoutMillis: 5000 };
	if (
		!/^[a-z0-9.-]+$/i.test(u.hostname) ||
		(!local && !u.hostname.includes(".")) ||
		/^\d+(\.\d+){3}$/.test(u.hostname) ||
		u.hostname.includes("-pooler.") ||
		u.hostname.endsWith(".pooler.supabase.com") ||
		u.search !== "?sslmode=verify-full" ||
		process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0"
	)
		throw Error(
			"Direct PostgreSQL DNS endpoint and sslmode=verify-full required",
		);
	return {
		host: u.hostname,
		port: Number(u.port || 5432),
		database: u.pathname.slice(1),
		user: decodeURIComponent(u.username),
		password: decodeURIComponent(u.password),
		ssl: { rejectUnauthorized: true, minVersion: "TLSv1.2" },
		enableChannelBinding: true,
		connectionTimeoutMillis: 12000,
	};
}
export async function assertAccess(client: ClientBase, role: RuntimeRole) {
	const result = await client.query(
		`select current_user=session_user and current_user::text=$1::text and rolcanlogin and not (rolsuper or rolbypassrls or rolcreaterole or rolcreatedb or rolreplication)
and not exists(select from pg_auth_members where member=r.oid)
and current_setting('row_security')='on' and has_schema_privilege('ap','USAGE') and not has_schema_privilege('ap','CREATE')
and not has_schema_privilege('public','CREATE') and not has_database_privilege(current_database(),'CREATE')
and has_function_privilege('ap.take_scan()','execute')=($1='ap_scan')
and has_function_privilege('ap.snapshot_input()','execute')=($1='ap_scan')
and has_table_privilege('ap.limits','INSERT')=($1='ap_identity')
and has_table_privilege('ap.campaigns','SELECT')=($1='ap_app')
and not has_any_column_privilege('ap.operations','INSERT,UPDATE')
and not has_table_privilege('ap.operations','DELETE,TRUNCATE')
and not exists(select from pg_class c where c.relnamespace='ap'::regnamespace and c.relowner=r.oid)
and (select count(*)=6 from pg_class where relnamespace='ap'::regnamespace and relname in ('campaigns','organizations','operations','commitments','snapshots','reports') and relrowsecurity) as safe from pg_roles r where rolname=current_user`,
		[role],
	);
	if (result.rows[0]?.safe !== true)
		throw Error("Unsafe PostgreSQL role or policy");
}
export function runtimeConnection(value: string, role: RuntimeRole) {
	const config = connection(value, role);
	return {
		...config,
		...(config.ssl
			? { onConnect: (client: ClientBase) => assertAccess(client, role) }
			: {}),
	};
}
