import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { test } from "node:test";
export function browserChecks(origin) {
	test("Chrome responsive sample, language switching, RTL and form persistence", async () => {
		const browser = await chromium.launch({
			channel: "chrome",
			headless: true,
		});
		try {
			const page = await browser.newPage();
			const errors = [];
			page.on("pageerror", (error) => errors.push(error.name));
			page.on("console", (msg) => {
				if (
					msg.type() === "error" &&
					msg.text().includes("Content Security Policy")
				)
					errors.push("CSP");
			});
			for (const width of [320, 768, 1440]) {
				await page.setViewportSize({ width, height: 900 });
				await page.goto(`${origin}/demo`, { waitUntil: "networkidle" });
				assert.equal(await page.locator("tbody tr").count(), 10);
				await page.screenshot({ path: `private/demo-${width}.png` });
				await page
					.locator('select[aria-label="Search"]')
					.selectOption("partial");
				await page.waitForFunction(
					() => document.querySelectorAll("tbody tr").length === 1,
					null,
					{ timeout: 4000 },
				);
				assert.ok(
					await page.evaluate(
						() => document.documentElement.scrollWidth <= innerWidth,
					),
					String(width),
				);
			}
			await page.goto(`${origin}/register`, { waitUntil: "networkidle" });
			await page.locator("[name=email]").fill("synthetic@example.org");
			for (const lang of [
				"ar",
				"he",
				"de",
				"zh-CN",
				"ko",
				"ja",
				"fr",
				"es",
				"en",
			]) {
				await page.locator("header select").selectOption(lang);
				assert.equal(
					await page.locator("html").getAttribute("dir"),
					["ar", "he"].includes(lang) ? "rtl" : "ltr",
				);
				assert.equal(
					await page.locator("[name=email]").inputValue(),
					"synthetic@example.org",
				);
			}
			assert.deepEqual(errors, []);
		} finally {
			await browser.close();
		}
	});
}
