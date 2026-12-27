import { snapshotStep } from "../../dist/packages/db/src/snapshot.js";
import { Pool } from "pg";
import { readFileSync, writeFileSync, renameSync } from "node:fs";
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
pool.on("error", () => console.error("worker.connection_lost"));
const heartbeat = "private/worker-status.json";
if (process.argv.includes("--health")) {
	try {
		const { at, scan, snapshot, pid } = JSON.parse(
			readFileSync(heartbeat, "utf8"),
		);
		if (!Number.isSafeInteger(pid) || pid <= 0) throw Error("Invalid worker");
		process.kill(pid, 0);
		const age = Date.now() - at;
		const healthy =
			age >= 0 && age < 200000 && scan === true && snapshot === true;
		const result = await pool.query("select ap.worker_health() summary");
		console.log(
			JSON.stringify({ healthy, ageMs: age, ...result.rows[0].summary }),
		);
		if (!healthy) process.exitCode = 1;
	} catch {
		console.error("worker.health_unavailable");
		process.exitCode = 1;
	}
	await pool.end();
} else {
	const stop = new AbortController();
	for (const signal of ["SIGTERM", "SIGINT"])
		process.once(signal, () => stop.abort());
	let failures = 0;
	async function execute(stage, step) {
		try {
			return await step();
		} catch {
			console.error("worker.step_failed", { stage });
			return null;
		}
	}
	try {
		while (!stop.signal.aborted) {
			const scan = await execute("scan", () => scanStep(pool, config));
			if (stop.signal.aborted) break;
			const snapshot = await execute("snapshot", () => snapshotStep(pool));
			const failed = scan === null || snapshot === null;
			failures = failed ? Math.min(failures + 1, 5) : 0;
			try {
				const tmp = `${heartbeat}.${process.pid}`;
				writeFileSync(
					tmp,
					JSON.stringify({
						at: Date.now(),
						pid: process.pid,
						scan: scan !== null,
						snapshot: snapshot !== null,
					}),
					{ mode: 0o600 },
				);
				renameSync(tmp, heartbeat);
			} catch {
				console.warn("worker.heartbeat_unavailable");
			}
			await wait(
				failed ? 1000 * 2 ** failures : scan || snapshot ? 400 : 3000,
				undefined,
				{ signal: stop.signal },
			).catch((error) => {
				if (!stop.signal.aborted) throw error;
			});
		}
	} finally {
		await pool.end();
	}
}
