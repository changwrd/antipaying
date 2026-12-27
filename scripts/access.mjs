import { Client } from "pg";
import {
	connection,
	assertAccess,
} from "../dist/packages/db/src/connection.js";
// Run in an isolated release shell. No privileged credentials or customer queries.
let target;
for (const [role, name] of [
	["ap_app", "DATABASE_URL"],
	["ap_identity", "IDENTITY_DATABASE_URL"],
	["ap_scan", "SCAN_DATABASE_URL"],
]) {
	let client;
	try {
		const settings = connection(process.env[name], role);
		const id = JSON.stringify([
			settings.host,
			settings.port,
			settings.database,
		]);
		if (!settings.ssl || (target && id !== target))
			throw Error("Invalid target");
		target = id;
		client = new Client({ ...settings, statement_timeout: 10000 });
		await client.connect();
		await client.query("begin read only");
		await assertAccess(client, role);
		await client.query("rollback");
		console.log(role, "verified TLS and restricted access");
	} catch {
		console.error(role, "connection or privilege check failed");
		process.exitCode = 1;
		break;
	} finally {
		await client?.end();
	}
}
