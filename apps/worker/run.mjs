import { snapshotStep } from "../../dist/packages/db/src/snapshot.js";
import { Pool } from "pg";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { setTimeout as wait } from "node:timers/promises";
import { scanStep } from "../../dist/packages/db/src/scan.js";
const url = process.env.SCAN_DATABASE_URL;
if (!url || new URL(url).username !== "ap_scan")
	throw Error("Dedicated scan login required");
const config =
	process.env.STELLAR_APPROVALS ??
	parseEnv(readFileSync("apps/web/.env.local", "utf8")).STELLAR_APPROVALS;
if (!config) throw Error("Missing Testnet approval configuration");
const pool = new Pool({
	connectionString: url,
	max: 1,
	connectionTimeoutMillis: 5000,
	statement_timeout: 10000,
});
pool.on("error", () => console.error("Scan database connection lost"));
let running = true;
for (const signal of ["SIGTERM", "SIGINT"])
	process.once(signal, () => {
		running = false;
	});
console.info("Testnet payment scanner ready");
while (running) {
	try {
		const worked = await scanStep(pool, config);
		const saved = await snapshotStep(pool);
		await wait(worked || saved ? 400 : 3000);
	} catch {
		console.error("Scan checkpoint unavailable");
		await wait(5000);
	}
}
await pool.end();
