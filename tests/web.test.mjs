import { capturePage } from "./e2e/capture.mjs";
import { Keypair, Networks } from "@stellar/stellar-sdk";
import { workspaceChecks } from "./e2e/workspace.mjs";
import { guestChecks } from "./e2e/guest.mjs";
import { refinement } from "./e2e/refinement.mjs";
import { Client } from "pg";
import { browserChecks } from "./e2e/browser.mjs";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { Store } from "../dist/packages/db/src/service.js";
const url = process.env.DATABASE_URL;
if (!url || new URL(url).pathname !== "/antipaying_test")
	throw Error("test only");
const port = 34000 + Math.floor(Math.random() * 8000);
const origin = `http://127.0.0.1:${port}`;
const store = new Store(url, process.env.IDENTITY_DATABASE_URL);
const server = spawn(
	process.execPath,
	[
		"node_modules/next/dist/bin/next",
		"start",
		"apps/web",
		"-H",
		"127.0.0.1",
		"-p",
		String(port),
	],
	{
		stdio: "inherit",
		windowsHide: true,
		env: {
			...process.env,
			TEST_ADMIN_URL: "",
			STELLAR_RPC_URL: "disabled",
			NODE_ENV: "production",
			APP_ORIGIN: origin,
			REPORT_ORIGIN: "https://audit.example.test",
			SUPABASE_URL: "",
			SUPABASE_PUBLISHABLE_KEY: "",
			NEXT_TELEMETRY_DISABLED: "1",
		},
	},
);
after(async () => {
	server.kill();
	await store.close();
});
for (let i = 0; i < 100; i++) {
	try {
		await fetch(origin);
		break;
	} catch {
		await wait(200);
	}
}
const api = `${origin}/api/v1`;
const nonceReq = await fetch(api);
const { nonce } = await nonceReq.json();
const csrf = nonceReq.headers.get("set-cookie").split(";")[0];
const post = (values, cookie = "", source = origin, proof = nonce) => {
	const body = new FormData();
	for (const [k, v] of Object.entries(values)) body.set(k, v);
	return fetch(api, {
		method: "POST",
		headers: { origin: source, "x-csrf": proof, cookie: `${csrf}; ${cookie}` },
		body,
	});
};
test("production SSR locales, RTL, unauthenticated routes and template", async () => {
	for (const lang of [
		"en",
		"zh-CN",
		"es",
		"ar",
		"fr",
		"he",
		"de",
		"ko",
		"ja",
	]) {
		const response = await fetch(`${origin}/sign-in`, {
			headers: { cookie: `language=${lang}` },
		});
		assert.equal(response.status, 200);
		const html = await response.text();
		assert.ok(html.includes(`lang="${lang}"`));
		assert.ok(
			html.includes(`dir="${["he", "ar"].includes(lang) ? "rtl" : "ltr"}"`),
		);
	}
	assert.match(await (await fetch(`${origin}/team`)).text(), /Access denied/);
	assert.match(
		await (
			await fetch(`${origin}/team`, {
				headers: { cookie: "__Host-ap=expired-test-session" },
			})
		).text(),
		/Session expired/,
	);
	assert.match(
		await (await fetch(`${origin}/api/template`)).text(),
		/^obligation_id,destination,amount/,
	);
});
test("CSRF, origin and missing provider fail closed", async () => {
	const values = {
		action: "login",
		email: "nobody@example.org",
		password: "synthetic",
	};
	assert.equal((await post(values, "", "https://invalid.example")).status, 403);
	assert.equal((await post(values, "", origin, "bad")).status, 403);
	assert.equal((await post(values)).status, 503);
});
test("test-only injected sessions exercise production organization and upload endpoints", async () => {
	const owner = await store.issue(randomUUID(), "web-owner@example.org", true);
	const ownerCookie = `__Host-ap=${owner}`;
	const org = await store.create(owner, "Round house", "fund", "Owner");
	const ownerHeaders = `${ownerCookie}; org=${org}`;
	const key = Keypair.random(),
		address = key.publicKey();
	const wallet = {
		org,
		network: Networks.TESTNET,
		address,
		action: "wallet.challenge",
	};
	assert.equal((await post(wallet)).status, 401);
	assert.equal(
		(await post({ ...wallet, network: "other" }, ownerHeaders)).status,
		422,
	);
	assert.equal((await post(wallet, ownerHeaders, origin, "bad")).status, 403);
	const challenge = await post(wallet, ownerHeaders);
	assert.equal(challenge.status, 200);
	const { message } = await challenge.json();
	assert.ok(message.includes(origin));
	const verify = {
		...wallet,
		action: "wallet.verify",
		signature: Buffer.from(key.signMessage(message)).toString("base64"),
	};
	assert.equal((await post(verify, ownerHeaders)).status, 200);
	assert.equal(
		(await post({ ...wallet, action: "wallet.remove" }, ownerHeaders)).status,
		200,
	);
	assert.equal((await post(verify, ownerHeaders)).status, 409);
	const networkUrl = `${origin}/api/v1/testnet`;
	assert.equal((await fetch(networkUrl)).status, 401);
	const offline = await fetch(networkUrl, {
		headers: { cookie: ownerHeaders },
	});
	assert.equal(offline.status, 503);
	assert.deepEqual(await offline.json(), { connected: false });
	const writer = await store.issue(
		randomUUID(),
		"web-writer@example.org",
		false,
	);
	const res = await post(
		{
			action: "invite",
			org,
			email: "web-writer@example.org",
			role: "distributor",
		},
		ownerHeaders,
	);
	assert.equal(res.status, 200);
	const { invite } = await res.json();
	const writerCookie = `__Host-ap=${writer}`;
	assert.equal(
		(await post({ action: "join", invite }, writerCookie)).status,
		200,
	);
	const cookie = `${writerCookie}; org=${org}`;
	const { plan } = JSON.parse(readFileSync("tests/fixtures/v2.json", "utf8"));
	const values = {
		action: "draft",
		org,
		revision: "0",
		name: "Web round",
		sender: plan.sender,
		deadline: "2099-01-01T00:00:00.000Z",
		budget: "100",
		csv: new Blob([
			"obligation_id,destination,amount\nR1," +
				plan.rows[0].destination +
				",100",
		]),
	};
	assert.equal((await post({ ...values, budget: "101" }, cookie)).status, 422);
	const saved = await post(values, cookie);
	assert.equal(saved.status, 200);
	const { path } = await saved.json();
	const response = await fetch(origin + path, { headers: { cookie } });
	assert.match(await response.text(), /Web round/);

	const admin = new Client({ connectionString: process.env.TEST_ADMIN_URL });
	await admin.connect();
	try {
		await admin.query(
			"update ap.organizations set trusted_owner=$1,contract=$2 where id=$3",
			[plan.owner, plan.contractId, org],
		);
	} finally {
		await admin.end();
	}
	const id = path.split("/").pop();
	const review = { action: "review", org, id, revision: "1" };
	assert.equal((await post(review, ownerHeaders)).status, 403);
	assert.equal((await post(review, cookie)).status, 409);
	await store.run(writer, org, async (_, q) => {
		const { sql } = await import("drizzle-orm");
		await q(
			sql`insert into wallet_proofs(org,person,address) values(tenant(),actor(),${plan.sender})`,
		);
	});
	assert.equal((await post(review, cookie)).status, 200);
	assert.equal((await post(review, cookie)).status, 409);
	const attempt = { action: "approval.prepare", org, id };
	assert.equal((await post(attempt, cookie)).status, 403);
	assert.equal((await post(attempt, ownerHeaders)).status, 403);
	assert.equal(
		(
			await post(
				{ ...attempt, action: "approval.signed", hash: "a".repeat(64) },
				ownerHeaders,
			)
		).status,
		403,
	);
	const approvedPage = `${origin + path}/approval`;
	const page = await (
		await fetch(approvedPage, { headers: { cookie: ownerHeaders } })
	).text();
	assert.ok(
		page.includes("Simulate commitment") &&
			page.includes("Unsigned") &&
			page.includes(plan.owner) &&
			page.includes(plan.contractId),
	);
	const blocked = await (
		await fetch(approvedPage, { headers: { cookie } })
	).text();
	assert.ok(blocked.includes("Access denied") && !blocked.includes(plan.owner));
	const reviewer = await store.issue(
		randomUUID(),
		"read-only@example.org",
		false,
	);
	const code = await store.run(owner, org, (w) =>
		w.manage("invite", null, "read-only@example.org", null, "reviewer"),
	);
	const accept = { action: "join", invite: code };
	const reviewerCookie = `__Host-ap=${reviewer}`;
	assert.equal((await post(accept, writerCookie)).status, 403);
	assert.equal(
		(await post({ ...accept, invite: ` ${code} ` }, reviewerCookie)).status,
		200,
	);
	assert.equal((await post(accept, reviewerCookie)).status, 403);
	assert.equal(
		(
			await post(
				{
					action: "invite",
					org,
					email: "web-owner@example.org",
					role: "reviewer",
				},
				ownerHeaders,
			)
		).status,
		409,
	);
	const candidate = await store.issue(
		randomUUID(),
		"candidate@example.org",
		false,
	);
	const ownerCode = await store.run(owner, org, (w) =>
		w.manage("invite", null, "candidate@example.org", null, "owner"),
	);
	assert.equal(
		(
			await post(
				{ action: "join", invite: ownerCode },
				`__Host-ap=${candidate}`,
			)
		).status,
		403,
	);
	const emptyOrg = await store.create(
		owner,
		"Another organization",
		"fund",
		"Owner",
	);
	const switched = await post(
		{ action: "switch", target: emptyOrg },
		ownerHeaders,
	);
	assert.equal(switched.status, 200);
	assert.equal(
		(await post({ action: "switch", target: emptyOrg }, cookie)).status,
		404,
	);
	const emptyPage = await (
		await fetch(`${origin}/workspace`, {
			headers: { cookie: `${ownerCookie}; org=${emptyOrg}` },
		})
	).text();
	assert.ok(
		emptyPage.includes("No campaigns yet") && !emptyPage.includes("Web round"),
	);
	if (process.env.TEST_CHROME === "1")
		await workspaceChecks(origin, org, owner, writer, path, reviewer);
	const scan = { action: "scan", org, id, request: randomUUID() };
	const reviewerHeaders = `__Host-ap=${reviewer}; org=${org}`;
	assert.equal((await post(scan, ownerHeaders)).status, 403);
	assert.equal((await post(scan, cookie)).status, 403);
	assert.equal((await post(scan, reviewerHeaders)).status, 404);
	const fixtureDb = new Client({
		connectionString: process.env.TEST_ADMIN_URL,
	});
	await fixtureDb.connect();
	try {
		const uid = await store.run(owner, org, (w) => w.session.id);
		const tx = "f".repeat(64);
		await fixtureDb.query(
			`with attempt as (insert into ap.approval_attempts(org,campaign,signer,state,expected_hash) values($1,$2,$3,'confirmed',$4) returning *) insert into ap.commitments select org,campaign,id,expected_hash,10,$5,now() from attempt`,
			[org, id, uid, tx, "b".repeat(64)],
		);
	} finally {
		await fixtureDb.end();
	}
	const queuedFixture = await post(
		{ action: "scan", org, id, request: randomUUID() },
		reviewerHeaders,
	);
	assert.equal(queuedFixture.status, 202);
	const { Pool } = await import("pg");
	const worker = new Pool({
		connectionString: process.env.TEST_ADMIN_URL,
		options: "-c role=ap_scan",
	});
	try {
		const { snapshotStep } = await import(
			"../dist/packages/db/src/snapshot.js"
		);
		const j = (await worker.query("select ap.take_scan() job")).rows[0].job;
		const last = {
			sequence: 11,
			hash: "d".repeat(64),
			closedAt: new Date(Date.now() + 60000).toISOString(),
		};
		const op = {
			id: "47244644353",
			source: plan.sender,
			destination: plan.rows[0].destination,
			network: plan.networkPassphrase,
			successful: true,
			asset: "native",
			kind: "payment",
			amountStroops: "123456789",
			ledger: 11,
			closedAt: last.closedAt,
			block: last.hash,
			tx: "a".repeat(64),
			wrongAsset: false,
			unlisted: false,
		};
		await worker.query("select ap.save_scan($1,$2,'complete',$3,$4)", [
			j.id,
			j.lease,
			{ last, target: last, final: false },
			JSON.stringify([op]),
		]);
		assert.equal(await snapshotStep(worker), true);
	} finally {
		await worker.end();
	}
	const reviewPage = await (
		await fetch(origin + path, { headers: { cookie: reviewerHeaders } })
	).text();
	assert.match(reviewPage, /Scan payments/);
	assert.match(reviewPage, /12\.3456789/);
	assert.match(reviewPage, /87\.6543211/);
	assert.match(reviewPage, /Payout reconciliation/);
	const { reportList } = await import("../dist/packages/db/src/reports.js");
	const [snapshot] = await store.run(reviewer, org, (_, q) =>
		reportList(q, id),
	);
	const note = {
		action: "investigation",
		org,
		snapshot: snapshot.snapshot,
		destination: plan.rows[0].destination,
		stage: "reviewed",
		note: "Private investigation text",
	};
	assert.equal(
		(await post({ ...note, org: randomUUID() }, reviewerHeaders)).status,
		409,
	);
	for (const who of [cookie, ownerHeaders])
		assert.equal((await post(note, who)).status, 403);
	assert.equal((await post(note, reviewerHeaders)).status, 200);
	const scopedPage = async (route, who) =>
		(await fetch(origin + route, { headers: { cookie: who } })).text();
	assert.match(await scopedPage("/exceptions", reviewerHeaders), /Reviewed/);
	assert.match(
		await scopedPage(path, ownerHeaders),
		/Private investigation text/,
	);
	assert.doesNotMatch(
		await scopedPage(path, cookie),
		/Private investigation text/,
	);
	assert.match(
		await scopedPage("/activity?event=investigation", ownerHeaders),
		/Exception review/,
	);
	const issue = { action: "report.issue", org, snapshot: snapshot.snapshot };
	assert.equal((await post(issue, cookie)).status, 403);
	assert.equal((await post(issue, ownerHeaders)).status, 403);
	const created = await post(issue, reviewerHeaders);
	assert.equal(created.status, 200);
	const { bundle } = await created.json();
	assert(!JSON.stringify(bundle).includes(note.note));
	assert.equal(bundle.body.result.totals.credited, "123456789");
	const listAction = { action: "report.originals" };
	assert.equal((await post(listAction)).status, 401);
	assert.equal((await post(listAction, cookie)).status, 403);
	const originals = await (await post(listAction, reviewerHeaders)).json();
	assert.equal(originals.org, org);
	assert.equal(originals.records[0].id, bundle.body.header.id);
	assert(!JSON.stringify(originals).includes(plan.sender));
	const publish = { ...issue, action: "report.share" };
	assert.equal((await post(publish, reviewerHeaders)).status, 403);
	const link = await post(publish, ownerHeaders);
	assert.equal(link.status, 200);
	const shared = await link.json();
	const lookup = { action: "report.public", code: shared.token };
	const safe = await (await post(lookup)).json();
	assert.deepEqual(safe, shared.bundle);
	assert(!JSON.stringify(safe).includes(plan.sender));
	assert.equal(
		(await post({ ...issue, action: "report.revoke" }, ownerHeaders)).status,
		200,
	);
	assert.equal((await post(lookup)).status, 404);
	if (process.env.TEST_CHROME === "1") {
		const { chromium } = await import("playwright-core");
		const browser = await chromium.launch({ channel: "chrome" });
		try {
			const tab = await browser.newPage();
			await tab.route(`${origin}/reports*`, async (route) => {
				const r = await tab.request.get(route.request().url(), {
					headers: { ...route.request().headers(), cookie: reviewerHeaders },
				});
				await route.fulfill({ response: r });
			});
			await tab.route(`${origin}/api/v1`, async (route) => {
				const req = route.request();
				const response = await route.fetch({
					headers: {
						...req.headers(),
						cookie: `${reviewerHeaders}; ${csrf}`,
						"x-csrf": nonce,
						origin,
					},
				});
				await route.fulfill({ response });
			});
			await tab.goto(`${origin}/reports`, { waitUntil: "networkidle" });
			await tab.locator(".reportEntry button").first().click();
			await tab.locator(".reportSeal svg").waitFor();

			await capturePage(tab, "audit-report");
			const pixels = await tab.locator(".reportSeal svg").evaluate((svg) => {
				const canvas = document.createElement("canvas");
				canvas.width = canvas.height = 512;
				const ctx = canvas.getContext("2d");
				const scale = 512 / svg.viewBox.baseVal.width;
				ctx.scale(scale, scale);
				for (const path of svg.querySelectorAll("path")) {
					ctx.fillStyle = path.getAttribute("fill");
					ctx.fill(new Path2D(path.getAttribute("d")));
				}
				return Array.from(
					ctx.getImageData(0, 0, 512, 512).data.filter((_, i) => i % 4 === 0),
				);
			});
			const { default: decode } = await import("jsqr");
			const decoded = decode(
				Uint8ClampedArray.from(pixels.flatMap((x) => [x, x, x, 255])),
				512,
				512,
			);
			assert.equal(
				decoded?.data,
				`https://audit.example.test/verify#file=${bundle.hash}`,
			);
			assert.match(
				await tab.locator(".reportPaper").innerText(),
				/87\.6543211/,
			);
			const pdfDownload = tab.waitForEvent("download");
			await tab.getByRole("button", { name: "Download PDF" }).click();
			const exported = await pdfDownload;
			assert.equal(exported.suggestedFilename(), "Web-round-Audit-v1.pdf");
			await exported.saveAs("private/phase-4c1/audit.pdf");
			assert.match(
				await tab.locator(".reportPaper").innerText(),
				/Round house/,
			);
			const { PDFDocument } = await import("pdf-lib");
			const direct = await PDFDocument.load(
				readFileSync(await exported.path()),
			);
			assert.equal(direct.getPageCount(), 2);
			assert.equal(direct.getTitle(), undefined);
			for (const format of ["JSON", "CSV"]) {
				const dl = tab.waitForEvent("download");
				await tab
					.locator(".reportPaper button")
					.filter({ hasText: format })
					.click();
				const file = await dl;
				const contents = readFileSync(await file.path(), "utf8");
				if (format === "JSON") assert.deepEqual(JSON.parse(contents), bundle);
				else assert.match(contents, /12\.3456789/);
			}
			await tab.emulateMedia({ media: "print" });
			assert.equal(
				await tab.locator(".reportEntry").first().isVisible(),
				false,
			);
			assert(await tab.locator(".reportPaper").isVisible());
			const pdf = await tab.pdf({ format: "A4", printBackground: true });
			assert.equal(pdf.slice(0, 5).toString(), "%PDF-");
			assert(pdf.length > 10000);
			await tab.emulateMedia({ media: "screen" });
			await tab.goto(`${origin}/verify`, { waitUntil: "networkidle" });
			const local = tab.locator("input[type=file]");
			const pdfBytes = readFileSync(await exported.path());
			const posts = [];
			tab.on("request", (req) => {
				if (req.method() === "POST") posts.push(req.postDataBuffer());
			});
			for (const changed of [false, true]) {
				await local.setInputFiles({
					name: "sensitive-test.pdf",
					mimeType: "application/pdf",
					buffer: changed
						? Buffer.concat([pdfBytes, Buffer.from("x")])
						: pdfBytes,
				});
				await tab.getByText("sensitive-test.pdf").waitFor();
				await tab.getByRole("button", { name: "Find my reports" }).click();
				await tab
					.locator(".pdfCompare button")
					.filter({ hasText: bundle.body.header.id })
					.click();
				await tab.locator("output strong").waitFor();
				assert.match(
					await tab.locator("output strong").innerText(),
					changed ? /PDF differs/ : /Exact PDF match/,
				);
				if (!changed) await capturePage(tab, "verification-result");
				await tab.getByRole("button", { name: "Remove file" }).click();
				assert.equal(await tab.locator("output strong").count(), 0);
			}
			assert(
				posts.length >= 4 &&
					posts.every(
						(body) =>
							body &&
							!body.includes("sensitive-test.pdf") &&
							!body.includes("%PDF-"),
					),
			);
			await tab.locator(".fileCheck").evaluate((el) => {
				const dataTransfer = new DataTransfer();
				dataTransfer.items.add(new File(["x"], "bad.csv"));
				el.dispatchEvent(
					new DragEvent("drop", {
						dataTransfer,
						bubbles: true,
						cancelable: true,
					}),
				);
			});
			await tab.getByText(/Unsupported file/).waitFor();
			await tab.unrouteAll({ behavior: "wait" });
			await tab.goto(`${origin}/verify`, { waitUntil: "networkidle" });
			const modified = structuredClone(bundle);
			modified.body.header.totals.sent = "1";
			await tab.locator("input[type=file]").setInputFiles({
				name: "modified.json",
				mimeType: "application/json",
				buffer: Buffer.from(JSON.stringify(modified)),
			});
			await tab
				.getByText("Modified or invalid report", { exact: true })
				.waitFor();
			for (const lang of [
				"en",
				"zh-CN",
				"es",
				"ar",
				"fr",
				"he",
				"de",
				"ko",
				"ja",
			]) {
				await tab
					.context()
					.addCookies([{ name: "language", value: lang, url: origin }]);
				await tab.goto(`${origin}/verify`);
				assert.equal(await tab.locator("html").getAttribute("lang"), lang);
				assert.equal(
					await tab.evaluate(
						() => getComputedStyle(document.documentElement).direction,
					),
					["ar", "he"].includes(lang) ? "rtl" : "ltr",
				);
				assert((await tab.locator(".verifyPage h1").innerText()).trim());
				for (const width of [320, 375, 768, 1024, 1366, 1440]) {
					await tab.setViewportSize({ width, height: 820 });
					assert(
						await tab.evaluate(
							() => document.documentElement.scrollWidth <= innerWidth + 1,
						),
						`${lang} verify ${width}`,
					);
				}
				const html = await (
					await fetch(origin + path, {
						headers: { cookie: `${reviewerHeaders}; language=${lang}` },
					})
				).text();
				await tab.route(
					origin + path,
					(route) => route.fulfill({ contentType: "text/html", body: html }),
					{ times: 1 },
				);
				await tab.goto(origin + path);
				await tab.locator(".comparison th button").click();
				await tab.locator(".comparison td a").waitFor();
				if (lang === "en") await capturePage(tab, "campaign-evidence");
				for (const width of [320, 375, 768, 1024, 1366, 1440]) {
					await tab.setViewportSize({ width, height: 820 });
					assert.ok(
						await tab
							.locator(".paymentScan")
							.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
						`${lang} scan ${width}`,
					);
				}
			}
		} finally {
			await browser.close();
		}
	}
	const queued = await post(scan, reviewerHeaders);
	assert.equal(queued.status, 202);
	const job = await queued.json();
	assert.equal((await (await post(scan, reviewerHeaders)).json()).id, job.id);
	assert.equal(
		(
			await post(
				{ ...scan, action: "scan.cancel", request: job.id },
				reviewerHeaders,
			)
		).status,
		200,
	);
	assert.equal((await post({ action: "logout" }, cookie)).status, 200);
	assert.equal((await post(values, cookie)).status, 401);
});

if (process.env.TEST_CHROME === "1") browserChecks(origin);

if (process.env.TEST_CHROME === "1") {
	refinement(origin);
	guestChecks(origin);
}
