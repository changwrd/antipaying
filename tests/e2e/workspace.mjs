import { capturePage } from "./capture.mjs";
import { walletChecks } from "./wallet.mjs";
import { audit } from "./accessibility.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
export async function workspaceChecks(
	origin,
	org,
	owner,
	writer,
	path,
	reviewer,
) {
	const browser = await chromium.launch({ channel: "chrome" });
	try {
		const page = await browser.newPage();
		const issues = [];
		page.on("pageerror", (err) => issues.push(err.name));
		for (const [token, routes] of [
			[
				owner,
				[
					"workspace",
					"campaigns",
					"activity",
					"exceptions",
					"reports",
					"team",
					"onboarding",
					"account",
					`${path.slice(1)}/approval`,
				],
			],
			[writer, ["workspace", "campaigns/new"]],
			[reviewer, ["workspace"]],
		]) {
			// Production __Host- cookies require HTTPS. Supply the real test session only on this loopback origin.
			await page.unroute(`${origin}/**`);
			await page.route(`${origin}/**`, async (route) => {
				const req = route.request();
				if (!req.isNavigationRequest()) return route.continue();
				const response = await page.request.get(req.url(), {
					maxRedirects: 0,
					headers: { cookie: `__Host-ap=${token}; org=${org}` },
				});
				await route.fulfill({ response });
			});
			for (const route of routes) {
				await page.goto(`${origin}/${route}`, { waitUntil: "networkidle" });
				await audit(page, route, issues);
				assert.equal(await page.locator(".primaryNav").count(), 1, route);
				assert.equal(
					await page.locator('.primaryNav a[href="/team"]').count(),
					token === owner ? 1 : 0,
				);
				if (
					route === "account" ||
					route === "activity" ||
					route === "exceptions"
				) {
					await page.locator(".skipMain").focus();
					await page.keyboard.press("Enter");
					assert.equal(await page.locator("main:focus").count(), 1);
					if (route === "account")
						assert.equal(
							await page.locator("main input[name=display]").count(),
							1,
						);
					if (route === "activity")
						assert.equal(
							await page.locator("main select[name=event]").count(),
							1,
						);
				}
				if (route === "workspace") {
					assert.match(await page.locator(".balances").innerText(), /100 XLM/);
					assert.equal(await page.locator(".balances strong").count(), 2);
					assert.equal(await page.locator(".recentRow").count(), 1);
					assert.equal(
						await page.locator('.deskHead a[href="/campaigns/new"]').count(),
						token === writer ? 1 : 0,
					);
				}
				if (route === "campaigns/new") {
					const sample = await page.request.get(
						`${origin}/api/template?sample=1`,
					);
					assert.ok(sample.ok());
					await page.locator("[name=budget]").fill("1000");
					await page
						.locator("[name=sender]")
						.fill("GAGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYXH2");
					await page
						.locator(".recipientEditor input[type=file]")
						.setInputFiles({
							name: "demo.csv",
							mimeType: "text/csv",
							buffer: await sample.body(),
						});
					const lines = page.locator(".recipientLine");
					await lines.first().waitFor({ timeout: 8000 });
					assert.equal(await lines.count(), 3);
					assert.match(await lines.first().innerText(), /50\.00%/);
					const payload = page.locator("[name=schedule]");
					assert.match(await payload.inputValue(), /DEMO-03/);
					await lines.last().locator("button:last-child").click();
					assert.equal(await payload.inputValue(), "");
					assert.match(
						await page.locator(".allocationSummary").innerText(),
						/200 XLM/,
					);
					await page.locator(".addRecipient").click();
					await lines
						.last()
						.locator("input")
						.nth(1)
						.fill("GABQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQHGPC");
					await lines.last().locator("input").last().fill("200.0000001");
					assert.equal(await payload.inputValue(), "");
					assert.match(
						await page.locator(".allocationSummary").innerText(),
						/0\.0000001 XLM/,
					);
					await lines.last().locator("input").last().fill("200");
					assert.match(await payload.inputValue(), /R4,/);
				}
				for (const lang of [
					"ar",
					"he",
					"zh-CN",
					"de",
					"ko",
					"ja",
					"fr",
					"es",
					"en",
				]) {
					await page.locator("header .language select").selectOption(lang);
					await page.waitForFunction(
						(l) => document.documentElement.lang === l,
						lang,
					);
					if (lang === "en" && (token === owner || route === "campaigns/new"))
						await capturePage(
							page,
							route.endsWith("/approval")
								? "approval"
								: route.replace("/", "-"),
						);
					for (const width of [1440, 1366, 1024, 768, 375, 320]) {
						await page.setViewportSize({ width, height: 900 });
						const problem = await page.evaluate(() => {
							if (document.documentElement.scrollWidth > innerWidth)
								return "overflow";
							for (const el of document.querySelectorAll(
								"input:not([type=hidden]),select,button,a",
							)) {
								if (!el.getClientRects().length) continue;
								if (
									!el.getAttribute("aria-label") &&
									!el.labels?.length &&
									!el.textContent.trim()
								)
									return el.tagName;
							}
							for (const b of document.querySelectorAll(".fields > button"))
								if (getComputedStyle(b).marginTop !== "22px") return "spacing";
							return "";
						});
						if (problem) issues.push([route, width, lang, problem]);
					}
				}
				if (route === "workspace") {
					assert.match(
						await page.locator(".networkStatus").innerText(),
						/Connection unknown/,
					);
					const toggle = page.locator(".mobileToggle");
					await toggle.press("Enter");
					const drawer = page.locator("#mobileNav");
					await drawer.waitFor();
					assert.equal(
						await drawer.locator('a[href="/team"]').count(),
						token === owner ? 1 : 0,
					);
					await page.keyboard.press("Escape");
					await drawer.waitFor({ state: "hidden" });
					assert.ok(
						await toggle.evaluate((el) => el === document.activeElement),
					);
					await page.setViewportSize({ width: 1440, height: 900 });
					assert.equal(
						await page
							.locator(".primaryNav [aria-current]")
							.getAttribute("href"),
						"/workspace",
					);
					const avatar = page.locator(".avatar");
					await avatar.press("Enter");
					for (const href of ["/account", "/onboarding"]) {
						await page.keyboard.press("Tab");
						assert.equal(
							await page.locator(":focus").getAttribute("href"),
							href,
						);
					}
					await page.keyboard.press("Tab");
					assert.ok(await page.locator(".profilePanel button:focus").count());
					await page.keyboard.press("Escape");
					assert.ok(
						await avatar.evaluate((el) => el === document.activeElement),
					);
					await page.locator(".orgTrigger").click();
					assert.ok(await page.locator(".orgPanel").isVisible());
					await page.locator("main").click({ position: { x: 4, y: 4 } });
					assert.ok(await page.locator(".orgPanel").isHidden());
					if (token === owner) await walletChecks(page, origin, owner, org);
				}
				if (route === "onboarding") {
					await page.getByLabel("Your full name").fill("Test Name");
					await page
						.locator("main")
						.getByLabel("Organization name", { exact: true })
						.fill("Example");
					await page.locator("[name=kind]").fill("Fund");
					await page.getByRole("button", { name: "Review details" }).click();
					assert.ok(
						await page
							.locator("input[name=display]")
							.evaluate((el) => el.readOnly),
					);
				}
			}
		}
		assert.deepEqual(issues, []);
	} finally {
		await browser.close();
	}
}
