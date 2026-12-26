import { execFileSync } from "node:child_process";
import {
	createCipheriv,
	createDecipheriv,
	randomBytes,
	randomUUID,
	scryptSync,
} from "node:crypto";
import {
	readFileSync,
	writeFileSync,
	mkdirSync,
	existsSync,
	readdirSync,
} from "node:fs";
import { parseEnv } from "node:util";
import { Client } from "pg";
import assert from "node:assert/strict";

// Exact migration set. Preserve PostgreSQL numeric and timestamp precision as text.
const tables =
	"users organizations memberships sessions limits invitations audit_events campaigns plan_versions obligations frozen approval_attempts commitments scan_jobs operations allocations snapshots findings review_notes reports wallet_challenges wallet_proofs approval_payloads scan_observations report_links".split(
		" ",
	);
const keyFile = "private/recovery/backup.dpapi";
const magic = Buffer.from("APDB0001");
function protect(bytes, unwrap = false) {
	const command = `$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security;$b=[Convert]::FromBase64String([Console]::ReadLine());[Console]::Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::${unwrap ? "Unprotect" : "Protect"}($b,$null,'CurrentUser')))`;
	return Buffer.from(
		execFileSync(
			"powershell.exe",
			["-NoProfile", "-NonInteractive", "-Command", command],
			{
				input: `${bytes.toString("base64")}\n`,
				windowsHide: true,
				stdio: ["pipe", "pipe", "ignore"],
			},
		).toString(),
		"base64",
	);
}
function key() {
	const k = protect(readFileSync(keyFile), true);
	assert.equal(k.length, 32);
	return k;
}
export function seal(data, k) {
	const iv = randomBytes(12),
		c = createCipheriv("aes-256-gcm", k, iv);
	c.setAAD(magic);
	return Buffer.concat([magic, iv, c.update(data), c.final(), c.getAuthTag()]);
}
export function open(data, k) {
	assert(data.length > 36 && data.subarray(0, 8).equals(magic));
	const c = createDecipheriv("aes-256-gcm", k, data.subarray(8, 20));
	c.setAAD(magic);
	c.setAuthTag(data.subarray(-16));
	return Buffer.concat([c.update(data.subarray(20, -16)), c.final()]);
}
async function manifest(db) {
	const names = (
		await db.query("select tablename from pg_tables where schemaname='ap'")
	).rows.map((r) => r.tablename);
	assert.deepEqual(names.sort(), [...tables].sort());
	return (
		await db.query(
			"select version,checksum from public.ap_migrations order by version",
		)
	).rows;
}
async function rows(db, t) {
	return (
		await db.query(
			`select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text collate "C"),'[]')::text payload from ap.${t} r`,
		)
	).rows[0].payload;
}
export async function backup() {
	mkdirSync("private/backups", { recursive: true, mode: 0o700 });
	mkdirSync("private/recovery", { recursive: true, mode: 0o700 });
	if (
		!existsSync(keyFile) &&
		readdirSync("private/backups").some((name) => name.endsWith(".apbak"))
	)
		throw Error("Escrow required");
	if (!existsSync(keyFile))
		writeFileSync(keyFile, protect(randomBytes(32)), {
			flag: "wx",
			mode: 0o600,
		});
	const k = key(),
		env = parseEnv(readFileSync("apps/web/.env.local", "utf8"));
	const approval = env.APPROVAL_ENCRYPTION_KEY;
	assert(
		/^[0-9a-f]{64}$/.test(approval ?? "") && approval !== k.toString("hex"),
	);
	const url = new URL(env.DATABASE_URL);
	assert(
		url.hostname === "127.0.0.1" &&
			url.port === "54821" &&
			url.pathname === "/antipaying_dev" &&
			url.username === "ap_app",
	);
	const db = new Client({
		host: "127.0.0.1",
		port: 54821,
		database: "antipaying_dev",
		user: "ap_admin",
		password: JSON.parse(readFileSync("private/dev/credentials.json")).admin,
		connectionTimeoutMillis: 5000,
	});
	await db.connect();
	try {
		await db.query("begin isolation level repeatable read read only");
		await db.query("set local timezone='UTC'");
		const pack = {
			created: new Date().toISOString(),
			migrations: await manifest(db),
			approval,
			trust: env.STELLAR_APPROVALS,
			tables: {},
		};
		for (const t of tables) pack.tables[t] = await rows(db, t);
		await db.query("rollback");
		const bytes = Buffer.from(JSON.stringify(pack));
		const path = `private/backups/${randomUUID()}.apbak`;
		writeFileSync(path, seal(bytes, k), { flag: "wx", mode: 0o600 });
		assert(open(readFileSync(path), key()).equals(bytes));
		console.log(
			"Authenticated backup",
			path,
			bytes.length,
			"bytes before encryption",
		);
	} finally {
		await db.end();
		k.fill(0);
	}
}
export async function drill(db, file) {
	assert(/^private\/backups\/[0-9a-f-]{36}\.apbak$/.test(file));
	const target = (
		await db.query("select current_database() name,inet_server_port() port")
	).rows[0];
	assert(target.name === "antipaying_test" && target.port !== 54821);
	const pack = JSON.parse(open(readFileSync(file), key()));
	assert.deepEqual(await manifest(db), pack.migrations);
	const { calculateSnapshot } = await import(
		"../dist/packages/db/src/snapshot.js"
	);
	const { pack: bundle, readBundle } = await import(
		"../dist/packages/stellar/src/report.js"
	);
	const { trust } = await import("../dist/packages/stellar/src/commit.js");
	await db.query("begin");
	try {
		await db.query("set local timezone='UTC'");
		for (const t of tables) {
			assert.equal(
				(await db.query(`select 1 from ap.${t} limit 1`)).rowCount,
				0,
			);
			// Skip application mutation hooks on isolated import only. FK and check constraints stay active.
			await db.query(`alter table ap.${t} disable trigger user`);
			await db.query(
				`insert into ap.${t} select * from jsonb_populate_recordset(null::ap.${t},$1::jsonb)`,
				[pack.tables[t]],
			);
			await db.query(`alter table ap.${t} enable trigger user`);
		}
		for (const t of tables) assert((await rows(db, t)) === pack.tables[t]);
		const commitments = await db.query(
			`select c.org,c.tx_hash,c.block_hash,c.ledger,convert_from(f.canonical,'UTF8') doc,f.digest from ap.commitments c join ap.frozen f using(org,campaign)`,
		);
		for (const c of commitments.rows) {
			const p = JSON.parse(c.doc);
			trust(p, c.org, pack.trust);
			assert(
				/^[a-f0-9]{64}$/.test(c.tx_hash) &&
					/^[a-f0-9]{64}$/.test(c.block_hash) &&
					Number(c.ledger) > 0,
			);
		}
		const snapshots = await db.query(
			`select s.result,ap.audit_body(s.id,s.id,j.finished,true) b from ap.snapshots s join ap.scan_jobs j on j.id=s.job`,
		);
		for (const { result, b } of snapshots.rows) {
			const h = b.header;
			assert.equal(result.transaction, h.transaction);
			assert.equal(result.digest, h.digest);
			const { doc } = commitments.rows.find((c) => c.tx_hash === h.transaction);
			const computed = await calculateSnapshot({
				campaign: h.campaignId,
				doc,
				digest: h.digest,
				tx: h.transaction,
				approval: h.approval,
				checkpoint: result.coverage,
				operations: b.operations,
			});
			assert.deepEqual(computed, result.report);
		}
		const reports = await db.query(
			"select bundle_hash,ap.audit_body(snapshot,id,generated,true) b from ap.reports",
		);
		for (const r of reports.rows)
			await readBundle(JSON.stringify(await bundle(r.b)), r.bundle_hash);
		const count = async (table) =>
			Number(
				(await db.query(`select count(*) from ap.${table}`)).rows[0].count,
			);
		const audit = await count("audit_events"),
			operations = await count("operations");
		const member = (
			await db.query(
				"select person,org from ap.memberships order by org limit 1",
			)
		).rows[0];
		assert(member);
		const token = randomBytes(32).toString("hex");
		await db.query(
			"insert into ap.sessions(token,person,mfa) values($1,$2,true)",
			[token, member.person],
		);
		await db.query("set local role ap_app;set local search_path=ap,pg_catalog");
		await db.query(
			"select set_config('ap.token',$1,true),set_config('ap.org',$2,true)",
			[token, member.org],
		);
		assert.equal(await count("organizations"), 1);
		await db.query("select set_config('ap.org',$1,true)", [randomUUID()]);
		for (const table of [
			"organizations",
			"campaigns",
			"audit_events",
			"snapshots",
			"reports",
			"commitments",
		])
			assert.equal(await count(table), 0);
		console.log("Exact restore and RLS passed", {
			tables: tables.length,
			commitments: commitments.rowCount,
			operations,
			snapshots: snapshots.rowCount,
			reports: reports.rowCount,
			audit,
		});
	} finally {
		await db.query("rollback");
	}
}
// Independent portable key wrapper. Only a local interactive operator supplies the recovery phrase.
export function derive(password, salt) {
	assert(password.length >= 20 && salt.length === 16);
	return scryptSync(password, salt, 32, {
		N: 131072,
		r: 8,
		p: 1,
		maxmem: 256 * 1024 * 1024,
	});
}
export function escrow(mode, password) {
	const file = "private/recovery/portable.escrow";
	if (mode === "export") {
		const salt = randomBytes(16),
			k = key();
		try {
			const wrapped = seal(k, derive(password, salt));
			assert(open(wrapped, derive(password, salt)).equals(k));
			writeFileSync(file, Buffer.concat([salt, wrapped]), {
				mode: 0o600,
				flag: "wx",
			});
		} finally {
			k.fill(0);
		}
	} else {
		assert.equal(mode, "import");
		const data = readFileSync(file);
		assert.equal(data.length, 84);
		const k = open(data.subarray(16), derive(password, data.subarray(0, 16)));
		try {
			const wrapped = protect(k);
			assert(protect(wrapped, true).equals(k));
			writeFileSync(keyFile, wrapped, { flag: "wx", mode: 0o600 });
		} finally {
			k.fill(0);
		}
	}
}
