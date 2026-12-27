import { runtimeConnection } from "../../dist/packages/db/src/connection.js";
import { snapshotStep } from "../../dist/packages/db/src/snapshot.js";
import { Pool } from "pg";
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { parseEnv } from "node:util";
import { setTimeout as wait } from "node:timers/promises";
import { scanStep } from "../../dist/packages/db/src/scan.js";
const url = process.env.SCAN_DATABASE_URL;
if (!url) throw Error("Dedicated scan login required");
const settings = runtimeConnection(url, "ap_scan");
const once = process.argv.includes("--once");
const config =
	process.env.STELLAR_APPROVALS ??
	(once || settings.ssl
		? undefined
		: parseEnv(readFileSync("apps/web/.env.local", "utf8")).STELLAR_APPROVALS);
if (!config) throw Error("Missing Testnet approval configuration");
if (once || settings.ssl) {
	let valid = false;
	try {
		const pins = JSON.parse(config);
		valid =
			Object.keys(pins).length > 0 &&
			Object.entries(pins).every(
				([id, pin]) =>
					/^[a-f0-9-]{36}$/.test(id) &&
					/^G[A-Z2-7]{55}$/.test(pin.owner) &&
					/^C[A-Z2-7]{55}$/.test(pin.contract) &&
					/^[a-f0-9]{64}$/.test(pin.wasm),
			);
	} catch {}
	if (!valid) throw Error("Invalid Testnet pins");
}
const pool = new Pool({
	...settings,
	max: 1,

	statement_timeout: 10000,
});
pool.on("error", () => console.error("worker.connection_lost"));
const heartbeat = "private/worker-status.json";
if (once) {
	try {
		const { runBatch } = await import("./batch.mjs");
		console.log(
			JSON.stringify(
				await runBatch(
					() => scanStep(pool, config),
					() => snapshotStep(pool),
				),
			),
		);
	} catch {
		console.error("worker.batch_failed");
		process.exitCode = 1;
	} finally {
		await pool.end();
	}
} else if (process.argv.includes("--health")) {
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
