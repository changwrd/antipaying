import { capturePage } from "./capture.mjs";
import { audit } from "./accessibility.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { test } from "node:test";
export function refinement(origin) {
	test("Public interface at six widths, nine locales, file comparison and login steps", async () => {
		const browser = await chromium.launch({ channel: "chrome" });
		try {
			const page = await browser.newPage({ deviceScaleFactor: 1 });
			const issues = [];
			page.on("pageerror", (err) => issues.push(err.message));
			const paths = [
				"",
				"demo",
				"sign-in",
				"register",
				"recover",
				"reset",
				"enroll",
				"auth/verify",
				"verify",
			];
			for (const path of paths) {
				const response = await page.goto(`${origin}/${path}`, {
					waitUntil: "networkidle",
				});
				assert.equal(response.status(), 200);
				await audit(page, path, issues);
				await capturePage(page, path.replace("/", "-") || "home");
				for (const width of [1440, 1366, 1024, 768, 375, 320]) {
					await page.setViewportSize({
						width,
						height: width < 400 ? 812 : 920,
					});
					await page.evaluate(() => document.fonts.ready);

					const overflow = await page.evaluate(
						() => document.documentElement.scrollWidth - innerWidth,
					);
					if (overflow > 0) issues.push([path, width, overflow]);
				}
				for (const lang of [
					"ar",
					"he",
					"de",
					"fr",
					"es",
					"ko",
					"ja",
					"zh-CN",
					"en",
				]) {
					await page.locator("header select").selectOption(lang);
					await page.waitForFunction(
						(l) => document.documentElement.lang === l,
						lang,
					);
					for (const width of [1440, 1366, 1024, 768, 375, 320]) {
						await page.setViewportSize({
							width,
							height: width < 400 ? 812 : 920,
						});
						if (
							await page.evaluate(
								() => document.documentElement.scrollWidth > innerWidth,
							)
						)
							issues.push([path, lang, width]);
					}
				}
				if (!path) {
					assert.equal(await page.locator("tbody tr").count(), 3);
					const preview = page.locator(".hPreview");
					assert.deepEqual(await preview.locator("dt").allTextContents(), [
						"Budget",
						"Sent",
						"Credited",
						"Outstanding",
					]);
					assert.deepEqual(await page.locator("#case dd").allTextContents(), [
						"1,000 XLM",
						"870 XLM",
						"820 XLM",
						"180 XLM",
						"50 XLM",
						"0 XLM",
					]);
					assert.equal(
						await preview.locator("progress").getAttribute("value"),
						"82",
					);
					await preview.locator("button").nth(1).click();
					assert.match(await preview.locator("tbody p").innerText(), /120 XLM/);
					await preview.locator("button").nth(1).click();
					const discrepancy = page.locator("[aria-controls=details]");
					await discrepancy.first().click();
					await discrepancy.first().press("End");
					assert.match(await page.locator("#details").innerText(), /G05/);
					await discrepancy.last().press("ArrowLeft");
					assert.match(await page.locator("#details").innerText(), /G04/);
					const roles = page.locator("[aria-controls=memberRole]");
					await roles.first().click();
					await roles.first().press("ArrowRight");
					assert.match(await page.locator("#memberRole").innerText(), /G03/);
					await roles.last().click();
					assert.match(
						await page.locator("#memberRole").innerText(),
						/820 XLM/,
					);
					assert.equal(
						await page
							.locator(
								'#stellar a[href^="https://stellar.expert/explorer/testnet/"]',
							)
							.count(),
						3,
					);
					assert.equal(
						await page.locator(".intro .btn").first().getAttribute("href"),
						"/demo/workspace",
					);
					assert.equal(
						await page.locator(".intro .btn").last().getAttribute("href"),
						"/verify",
					);
					const icon = await page
						.locator('link[rel="icon"][href*="icon.svg"]')
						.first()
						.getAttribute("href");
					const responseIcon = await page.request.get(
						new URL(icon, origin).href,
					);
					assert.equal(responseIcon.status(), 200);
					assert.match(await responseIcon.text(), /M0 29 17 2H23/);
					await page.locator(".menuToggle").click();
					assert.ok(await page.locator(".menuLinks").isVisible());
					await page.locator(".menuToggle").click();
					await page.locator("summary").first().click();
					assert.ok(await page.locator("details[open]").count());
				}
				if (path === "demo") {
					await page.locator("input[type=checkbox]").check();
					assert.equal(await page.locator("tbody tr").count(), 4);
					assert.match(
						await page.locator(".controls h2").innerText(),
						/Scheduled recipients\s*4 \/ 10/,
					);
					await page.locator(".outside summary").press("Enter");
					assert.match(await page.locator(".outside").innerText(), /#11/);
					assert.match(
						await page.locator(".outside p[dir]").innerText(),
						/^G[A-Z2-7]{55}$/,
					);
					assert.match(await page.locator(".outside").innerText(), /25 XLM/);
					await page.locator(".statusFilter select").selectOption("unlisted");
					assert.equal(await page.locator("tbody tr").count(), 0);
					await page.locator(".statusFilter select").selectOption("wrong");
					await page.locator("tbody button").press("Enter");
					assert.match(await page.locator("dialog").innerText(), /100 USD/);
					assert.match(
						await page.locator("dialog").innerText(),
						/Asset issuer\s+G[A-Z2-7]{55}/,
					);
					await page.keyboard.press("Escape");
					await page.locator(".statusFilter select").selectOption("");
					await page.locator("[type=search]").fill("G07");
					await page.locator("tbody button").first().click();
					assert.ok(await page.locator("dialog").isVisible());
					await page.keyboard.press("Escape");
					await page.locator(".auditTitle button").click();
					assert.equal(await page.locator("tbody tr").count(), 10);
					const href = await page.locator("[download]").getAttribute("href");
					const content = decodeURIComponent(href.split(",")[1]);
					for (const [text, result] of [
						[content, "Same sample file"],
						[content.replace("100", "101"), "File differs"],
					]) {
						await page.locator("input[type=file]").setInputFiles({
							name: "test.csv",
							mimeType: "text/csv",
							buffer: Buffer.from(text),
						});
						await page
							.getByText(result, { exact: false })
							.first()
							.waitFor({ timeout: 3000 });
					}
				}
				if (path === "sign-in" || path === "register") {
					assert.equal(await page.locator("[name=code]").count(), 0);
					await page.locator(".passwordBox button").click();
					assert.equal(
						await page.locator("[name=password]").getAttribute("type"),
						"text",
					);
				}
			}
			// Synthetic provider responses stay inside this isolated browser context.
			await page.goto(`${origin}/enroll`, { waitUntil: "networkidle" });
			const responses = [
				{ message: "unfinished", factor: "old" },
				{ message: "cancelled" },
				{ message: "setup", setup: "synthetic-only", factor: "replacement" },
				{ message: "cancelled" },
			];
			await page.route(`${origin}/api/v1`, (route) =>
				route.fulfill({
					json:
						route.request().method() === "GET"
							? { nonce: "fixture" }
							: responses.shift(),
				}),
			);
			for (const fresh of [false, true]) {
				await page.locator("[name=email]").fill("fixture@example.org");
				await page.locator("[name=password]").fill("synthetic-test-value");
				await page.locator(".access form button.btn").click();
				await page.locator("#cancelEnrollment").waitFor();
				assert.equal(await page.locator("[name=code]").count(), Number(fresh));
				if (fresh)
					assert.equal(
						await page
							.locator(".access form button[type=submit]")
							.first()
							.getAttribute("class"),
						"btn",
					);
				await page.locator("#cancelEnrollment").click();
				await page.locator("[name=password]").waitFor();
				assert.equal(await page.locator("[name=password]").inputValue(), "");
				assert.equal(await page.locator(".access output").count(), 0);
			}
			assert.equal(responses.length, 0);
			assert.deepEqual(issues, []);
		} finally {
			await browser.close();
		}
	});
}
