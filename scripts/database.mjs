import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	openSync,
	closeSync,
	readFileSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { Client } from "pg";

// Let the OS avoid reserved Windows port ranges for disposable clusters.
async function availablePort() {
	const server = createServer();
	return new Promise((resolve, reject) => {
		server.once("error", reject);
		server.listen(0, "127.0.0.1", () => {
			const address = server.address();
			server.close(() => {
				if (address && typeof address !== "string") resolve(address.port);
				else reject(Error("No test port available"));
			});
		});
	});
}
const mode = process.argv[2];
const drillFile = process.argv[3] === "--drill" ? process.argv[4] : undefined;
if (process.argv.includes("--drill") && (!drillFile || mode !== "test"))
	throw Error("Disposable drill requires a backup");
if (!["dev", "test", "migrate"].includes(mode))
	throw Error("Use dev, test or migrate");
const token = () => randomBytes(32).toString("hex");
const connect = async (connectionString) => {
	const db = new Client({ connectionString, connectionTimeoutMillis: 1500 });
	await db.connect();
	return db;
};
async function migrate(db, rollback = false) {
	await db.query("begin");
	try {
		await db.query(
			"create table if not exists public.ap_migrations(version int primary key,checksum text not null)",
		);
		await db.query("lock table public.ap_migrations in exclusive mode");
		for (const [version, file] of [
			[1, "001_foundation"],
			[2, "002_integrity"],
			[3, "003_wallet_proof"],
			[4, "004_commitments"],
			[5, "005_signature_hold"],
			[6, "006_submission"],
			[7, "007_review_signature"],
			[8, "008_scans"],
			[9, "009_snapshots"],
			[10, "010_reports"],
			[11, "011_fences"],
			[12, "012_reliability"],
			[13, "013_settings"],
		]) {
			const sql = readFileSync(
				`packages/db/migrations/${file}.sql`,
				"utf8",
			).replaceAll("\r\n", "\n");
			const sum = createHash("sha256").update(sql).digest("hex");
			const [installed] = (
				await db.query(
					"select checksum from public.ap_migrations where version=$1",
					[version],
				)
			).rows;
			if (installed && installed.checksum !== sum)
				throw Error("Migration checksum changed");
			if (!installed) {
				await db.query(sql);
				await db.query("insert into public.ap_migrations values($1,$2)", [
					version,
					sum,
				]);
			}
			console.log("Verified migration", file);
		}
		if (
			(await db.query("select count(*)::int n from public.ap_migrations"))
				.rows[0].n !== 13
		)
			throw Error("Unknown migration history");
		await db.query(rollback ? "rollback" : "commit");
		if (rollback) console.log("Migration rehearsal rolled back");
	} catch (error) {
		await db.query("rollback");
		throw error;
	}
}
if (mode === "migrate") {
	if (!process.env.MIGRATION_URL) throw Error("Set MIGRATION_URL");
	const { connection } = await import("../dist/packages/db/src/connection.js");
	let db;
	try {
		const cfg = connection(process.env.MIGRATION_URL);
		if (!cfg.ssl) throw Error("Managed TLS required");
		db = new Client(cfg);
		await db.connect();
		await db.query("set lock_timeout='5s'; set statement_timeout='60s'");
		await migrate(db, process.argv.includes("--rollback"));
	} catch {
		console.error(
			"Migration blocked. Check direct TLS, database ownership, migration history and role privileges.",
		);
		process.exitCode = 1;
	} finally {
		await db?.end();
	}
} else {
	const test = mode === "test";
	const bin =
		process.env.PG_BIN ||
		resolve(
			"private/tools/node_modules/@embedded-postgres/windows-x64/native/bin",
		);
	const exe = (name) =>
		join(bin, name + (process.platform === "win32" ? ".exe" : ""));
	const dir = resolve("private", test ? `test-${token().slice(0, 10)}` : "dev");
	if (drillFile) {
		mkdirSync(dir, { mode: 0o700 });
		if (process.platform === "win32") {
			const sid = execFileSync(
				"powershell.exe",
				[
					"-NoProfile",
					"-Command",
					"[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value",
				],
				{ encoding: "utf8", windowsHide: true },
			).trim();
			if (!/^S-[0-9-]+$/.test(sid)) throw Error("User identity unavailable");
			execFileSync(
				"icacls.exe",
				[dir, "/inheritance:r", "/grant:r", `*${sid}:(OI)(CI)F`],
				{ windowsHide: true, stdio: "ignore" },
			);
		}
	} else mkdirSync(dir, { recursive: true });
	const data = join(dir, "data");
	const port = test ? await availablePort() : 54821;
	const config = join(dir, "credentials.json");
	const fresh = !existsSync(config);
	const keys = fresh
		? { admin: token(), app: token(), identity: token() }
		: JSON.parse(readFileSync(config, "utf8"));
	if (fresh)
		writeFileSync(config, JSON.stringify(keys), { flag: "wx", mode: 0o600 });
	const url = (role, key, db) =>
		`postgresql://${role}:${key}@127.0.0.1:${port}/${db}`;
	const name = `antipaying_${mode}`;
	const admin = url("ap_admin", keys.admin, name);
	const env = {
		DATABASE_URL: url("ap_app", keys.app, name),
		IDENTITY_DATABASE_URL: url("ap_identity", keys.identity, name),
	};
	if (!existsSync(join(data, "PG_VERSION"))) {
		const pw = join(dir, "init.pw");
		writeFileSync(pw, keys.admin, { mode: 0o600 });
		try {
			execFileSync(
				exe("initdb"),
				[
					"-D",
					data,
					"-U",
					"ap_admin",
					"-A",
					"scram-sha-256",
					`--pwfile=${pw}`,
					"-E",
					"UTF8",
					"--locale=C",
				],
				{ windowsHide: true, stdio: "inherit" },
			);
		} finally {
			unlinkSync(pw);
		}
	}

	const tls = test && !drillFile && process.env.TEST_OPENSSL;
	const sslArgs = [];
	if (tls) {
		execFileSync(
			tls,
			[
				"req",
				"-x509",
				"-newkey",
				"rsa:2048",
				"-nodes",
				"-days",
				"1",
				"-subj",
				"/CN=localhost",
				"-addext",
				"subjectAltName=DNS:localhost",
				"-keyout",
				"server.key",
				"-out",
				"server.crt",
			],
			{ cwd: data, stdio: "ignore" },
		);
		sslArgs.push("-c", "ssl=on");
	}
	let proc;
	if (!existsSync(join(data, "postmaster.pid"))) {
		const log = openSync(join(dir, "postgres.log"), "a");
		proc = spawn(
			exe("postgres"),
			["-D", data, "-h", "127.0.0.1", "-p", String(port), ...sslArgs],
			{ windowsHide: true, detached: !test, stdio: ["ignore", log, log] },
		);
		closeSync(log);
		proc.unref();
	}
	try {
		let db;
		for (let i = 0; i < 60; i++) {
			try {
				db = await connect(url("ap_admin", keys.admin, "postgres"));
				break;
			} catch {
				await wait(500);
			}
		}
		if (!db) throw Error("Local PostgreSQL unavailable. Inspect private log.");
		if (
			!(await db.query("select from pg_database where datname=$1", [name]))
				.rowCount
		) {
			for (const role of ["app", "identity"])
				await db.query(
					`create role ap_${role} login nosuperuser nobypassrls password '${keys[role]}'`,
				);
			await db.query(`create database ${name}`);
		}
		await db.end();
		db = await connect(admin);
		if (test && !drillFile) {
			await migrate(db, true);
			if ((await db.query("select to_regnamespace('ap') as ns")).rows[0].ns)
				throw Error("Rehearsal persisted schema");
		}
		await migrate(db);
		if (test && !drillFile) {
			const password = token();
			await db.query(`alter role ap_scan login password '${password}'`);
			env.SCAN_DATABASE_URL = url("ap_scan", password, name);
			if (tls) env.NODE_EXTRA_CA_CERTS = join(data, "server.crt");
		}
		if (drillFile) {
			try {
				const { drill } = await import("./recovery.mjs");
				await drill(db, drillFile);
			} catch (e) {
				console.error(
					"Restore rejected",
					e.code ?? e.name,
					e.stack
						?.split("\n")
						.find((line) => line.includes("recovery.mjs:"))
						?.trim()
						.slice(-48) ?? "",
				);
				process.exitCode = 1;
			} finally {
				await db.end();
			}
		} else if (!test) {
			const file = join(dir, "scan.env");
			if (!existsSync(file)) {
				const password = token();
				await db.query(`alter role ap_scan login password '${password}'`);
				writeFileSync(
					file,
					`SCAN_DATABASE_URL=${url("ap_scan", password, name)}\n`,
					{ flag: "wx", mode: 0o600 },
				);
			}
		}
		if (!drillFile) await db.end();
		if (drillFile) {
			/* No application or test clients on the restored cluster. */
		} else if (test) {
			execFileSync(
				process.execPath,
				[
					"--test",
					process.argv.includes("--http")
						? "tests/web.test.mjs"
						: "tests/database.test.mjs",
				],
				{
					stdio: "inherit",
					env: { ...process.env, ...env, TEST_ADMIN_URL: admin },
					windowsHide: true,
				},
			);
		} else {
			const file = "apps/web/.env.local";
			if (!existsSync(file))
				writeFileSync(
					file,
					`${Object.entries({ ...env, APP_ORIGIN: "http://localhost:3000" })
						.map(([k, v]) => `${k}=${v}`)
						.join("\n")}\n`,
					{ flag: "wx", mode: 0o600 },
				);
			console.log("Local development DB ready. Existing .env.local preserved.");
		}
	} finally {
		if (test && proc) {
			if (existsSync(exe("pg_ctl")))
				execFileSync(exe("pg_ctl"), ["-D", data, "-m", "fast", "stop"], {
					windowsHide: true,
				});
			else proc.kill();
			if (drillFile && !existsSync(join(data, "postmaster.pid"))) {
				const { realpathSync, rmSync } = await import("node:fs");
				const { dirname, basename } = await import("node:path");
				const actual = realpathSync(dir);
				if (
					dirname(actual) !== join(realpathSync("."), "private") ||
					!/^test-[0-9a-f]{10}$/.test(basename(actual))
				) {
					console.error("Refused unexpected drill directory");
					process.exitCode = 1;
				} else rmSync(actual, { recursive: true, maxRetries: 5 });
			}
		}
	}
}
