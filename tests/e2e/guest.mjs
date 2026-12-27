import { chromium } from "playwright-core";
import { audit } from "./accessibility.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
const sentCaption = {
	en: "Sent",
	"zh-CN": "已发送",
	es: "Enviado",
	ar: "المرسل",
	fr: "Envoyé",
	he: "נשלח",
	de: "Gesendet",
	ko: "송금",
	ja: "送金額",
};
export function guestChecks(origin) {
	test("Guest archive, tab isolation, CSV, role walkthrough, recalculation and reset", async () => {
		const browser = await chromium.launch({ channel: "chrome" });
		try {
			const context = await browser.newContext();
			const page = await context.newPage();
			const issues = [];
			page.on("pageerror", (e) => issues.push(e.message));
			page.on("request", (req) => {
				if (req.url().includes("/api/") || req.method() !== "GET")
					issues.push("unexpected guest request");
			});
			const url = `${origin}/demo/workspace`;
			assert.equal(
				(
					await page.goto(url, { waitUntil: "networkidle", timeout: 90000 })
				).status(),
				200,
			);
			const button = (name) =>
				page.getByRole("button", { name, exact: true }).click();
			const stage = (i) => page.locator("main nav button").nth(i).click();
			const inspect = async (name) => {
				await audit(page, name, issues);
				for (const width of [320, 375, 768, 1024, 1366, 1440]) {
					await page.setViewportSize({ width, height: 850 });
					if (
						await page.evaluate(
							() => document.documentElement.scrollWidth > innerWidth,
						)
					)
						issues.push([name, width]);
				}
			};
			const language = page.locator("header select");
			const role = page.locator("main select").first();
			assert.deepEqual(
				await page.locator(".liveTotals bdi").allTextContents(),
				["1000 XLM", "870 XLM", "820 XLM", "180 XLM", "50 XLM", "0 XLM"],
			);
			assert.equal(await page.locator("progress").getAttribute("value"), "82");
			await inspect("archive");
			for (const l of [
				"zh-CN",
				"es",
				"ar",
				"fr",
				"he",
				"de",
				"ko",
				"ja",
				"en",
			]) {
				await language.selectOption(l);
				const sentTile = page
					.locator(".liveTotals > div")
					.filter({ hasText: "870 XLM" });
				assert.equal(
					await sentTile.locator("small").textContent(),
					sentCaption[l],
					l,
				);
				assert.equal(
					await page.locator("html").getAttribute("dir"),
					["ar", "he"].includes(l) ? "rtl" : "ltr",
				);
				assert(!/guest[A-Z]/.test(await page.locator("body").innerText()));
				await page.setViewportSize({ width: 320, height: 740 });
				assert(
					await page.evaluate(
						() => document.documentElement.scrollWidth <= innerWidth,
					),
					l,
				);
			}
			await page.locator("tbody summary").first().click();
			assert.match(
				await page.locator("tbody a").first().getAttribute("href"),
				/testnet\/tx\/[0-9a-f]{64}$/,
			);
			await page.getByRole("checkbox").check();
			assert.equal(await page.locator("tbody tr").count(), 3);
			await button("Explore freely");
			await role.selectOption("owner");
			assert.equal(
				await page.locator("main nav [aria-current]").textContent(),
				"Owner review",
			);
			await role.selectOption("distributor");
			await inspect("editor");
			const csv = decodeURIComponent(
				(await page.locator("[download]").getAttribute("href")).split(",")[1],
			);
			const upload = (buffer) =>
				page
					.locator("[type=file]")
					.setInputFiles({ name: "a.csv", mimeType: "text/csv", buffer });
			await button("Start blank");
			for (const bad of [
				Buffer.alloc(16385),
				Buffer.from(`${csv}\r\n${csv.split("\n")[1]}`),
				Buffer.from("bad"),
			]) {
				await upload(bad);
				await page.locator("main").getByRole("alert").waitFor();
				await button("Start blank");
			}
			await page.locator("fieldset input").first().fill("DemoCase");
			await page.locator("[inputmode=decimal]").fill("1000");
			await upload(Buffer.from(csv));
			await button("Remove recipient G01");
			const [id, wallet, value] = csv.split(/\r?\n/)[1].split(",");
			for (const [key, v] of Object.entries({ id, wallet, value }))
				await page.locator(`[name=${key}]`).fill(v);
			await page.locator("form button").click();
			await button("Save and preview");
			assert.equal(await role.inputValue(), "owner");
			await inspect("review");
			await button("Simulate approval");
			assert.equal(await role.inputValue(), "reviewer");
			await inspect("replay");
			await button("Generate private report");
			await inspect("report");
			const box = page.locator("textarea");
			const text = await box.inputValue();
			assert.equal(JSON.parse(text).totals.credited, "8200000000");
			assert(!text.includes("412854d660"));
			await button("Verify report");
			assert.match(await page.locator("output").innerText(), /Matches/);
			await box.fill(text.replace("8200000000", "8100000000"));
			await button("Verify report");
			assert.match(await page.locator("output").innerText(), /differs/);
			await stage(5);
			await button("Add demo member");
			await button("Remove member #1");
			await inspect("team");
			await stage(1);
			assert.equal(await page.locator("input[type=file]").count(), 0);
			const other = await context.newPage();
			await other.goto(url, { waitUntil: "networkidle" });
			await other.locator("main nav button").nth(1).click();
			assert.notEqual(
				await other.locator("fieldset input").first().inputValue(),
				"DemoCase",
			);
			await other.close();
			await button("Reset sample");
			await stage(1);
			assert.notEqual(
				await page.locator("fieldset input").first().inputValue(),
				"DemoCase",
			);
			assert.deepEqual(issues, []);
		} finally {
			await browser.close();
		}
	});
}
