import { capturePage } from "./capture.mjs";
import { Keypair, Networks } from "@stellar/stellar-sdk";
import assert from "node:assert/strict";
// Exercise the real browser SDK with the extension transport emulated in an isolated Chrome page.
export async function walletChecks(page, origin, owner, org) {
	const key = Keypair.random();
	const api = `${origin}/api/v1`;
	const csrf = await page.request.get(api);
	const cookie = csrf.headers()["set-cookie"].split(";")[0];
	await page.route(api, async (route) => {
		const req = route.request();
		if (req.method() === "GET") return route.fulfill({ response: csrf });
		const response = await route.fetch({
			maxRedirects: 0,
			headers: {
				...req.headers(),
				cookie: `${cookie}; __Host-ap=${owner}; org=${org}`,
			},
		});
		return route.fulfill({ response });
	});
	await page.exposeFunction("testSign", (message) =>
		Buffer.from(key.signMessage(message)).toString("base64"),
	);
	await page.evaluate(
		({ address, networkPassphrase }) => {
			window.freighter = true;
			window.walletRequests = [];
			window.testAddress = address;
			window.addEventListener("message", async ({ data }) => {
				if (data?.source !== "FREIGHTER_EXTERNAL_MSG_REQUEST") return;
				window.walletRequests.push(data.type);
				const reply = {
					source: "FREIGHTER_EXTERNAL_MSG_RESPONSE",
					messagedId: data.messageId,
					networkDetails: { network: "TESTNET", networkPassphrase },
					publicKey: window.testAddress,
					isAllowed: true,
				};
				if (data.type === "SUBMIT_BLOB") {
					reply.signedBlob = await window.testSign(data.blob);
					reply.signerAddress = address;
				}
				window.postMessage(reply, location.origin);
			});
		},
		{ address: key.publicKey(), networkPassphrase: Networks.TESTNET },
	);
	const panel = page.locator(".walletBar");
	const button = (name) => panel.getByRole("button", { name, exact: true });
	await button("Connect wallet").click();
	await button("Sign to verify ownership").waitFor();
	assert.ok(
		!(await page.evaluate(() => window.walletRequests)).includes("SUBMIT_BLOB"),
	);
	await button("Sign to verify ownership").click();
	await button("Remove verification").waitFor({ timeout: 12000 });
	assert.equal(
		(await page.evaluate(() => window.walletRequests)).filter(
			(x) => x === "SUBMIT_BLOB",
		).length,
		1,
	);
	await capturePage(page, "wallet");
	await button("Remove verification").click();
	await button("Sign to verify ownership").waitFor();
	await page.evaluate(() => {
		window.testAddress = "changed";
		window.dispatchEvent(new Event("focus"));
	});
	await button("Connect wallet").waitFor({ timeout: 8000 });
	await page.evaluate((address) => {
		window.testAddress = address;
	}, key.publicKey());
	await button("Connect wallet").click();
	await button("Disconnect").click();
	await button("Connect wallet").waitFor();
	await page.unroute(api);
}
