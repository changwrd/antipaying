import { test } from "node:test";
import assert from "node:assert/strict";
import { SupabaseProvider, account } from "../apps/web/lib/auth.js";
const email = "synthetic@example.org";
const provider = new SupabaseProvider((_id, _email, change) => change());
const input = { email, password: "synthetic-test-value" };
process.env.SUPABASE_URL = "https://auth.invalid";
process.env.SUPABASE_PUBLISHABLE_KEY = "synthetic";
const user = {
	id: "00000000-0000-4000-8000-000000000003",
	email,
	email_confirmed_at: "2026-01-01T00:00:00Z",
	factors: [],
};
const session = {
	user,
	access_token: "mock",
	refresh_token: "mock",
	expires_in: 3600,
	token_type: "bearer",
};
test("mock provider: registration, resend and recovery do not disclose account existence", async (t) => {
	t.mock.method(globalThis, "fetch", async () =>
		Response.json({ message: "already registered" }, { status: 400 }),
	);
	for (const action of ["register", "resend", "recover"] as const)
		assert.deepEqual(await provider.authenticate({ ...input, action }), {
			message: "sent",
		});
	assert.equal(
		account.safeParse({ email: "bad", action: "login" }).success,
		false,
	);
});
test("mock provider: failed password and unverified email cannot issue an identity", async (t) => {
	let invalid = true;
	t.mock.method(globalThis, "fetch", async () =>
		invalid
			? Response.json({ message: "denied" }, { status: 400 })
			: Response.json({
					...session,
					user: { ...user, email_confirmed_at: null },
				}),
	);
	await assert.rejects(provider.authenticate({ ...input, action: "login" }));
	invalid = false;
	await assert.rejects(provider.authenticate({ ...input, action: "login" }));
});
test("mock provider: verified password identity includes no bearer tokens", async (t) => {
	t.mock.method(globalThis, "fetch", async (url: string) =>
		Response.json(String(url).includes("/token") ? session : user),
	);
	const result = await provider.authenticate({ ...input, action: "login" });
	assert.deepEqual(result, {
		message: "login",
		identity: { id: user.id, email, mfa: false },
	});
});
test("mock provider: reset consumes a recovery token before updating the password", async (t) => {
	const calls: string[] = [];
	t.mock.method(globalThis, "fetch", async (url: string) => {
		const path = new URL(url).pathname;
		calls.push(path);
		return Response.json(path.endsWith("/verify") ? session : user);
	});
	assert.equal(
		(await provider.authenticate({ ...input, action: "reset", code: "123456" }))
			.recovered,
		user.id,
	);
	assert.ok(
		calls[0]?.endsWith("/verify") &&
			calls.some((path) => path.endsWith("/user")),
	);
});
test("mock provider: TOTP challenge rejection blocks session issuance", async (t) => {
	const enrolled = {
		...user,
		factors: [{ id: "test-id", factor_type: "totp", status: "verified" }],
	};
	let challenged = false;
	t.mock.method(globalThis, "fetch", async (url: string) => {
		const path = new URL(url).pathname;
		if (path.endsWith("/challenge")) {
			challenged = true;
			return Response.json({ message: "denied" }, { status: 400 });
		}
		return Response.json(
			path.endsWith("/token") ? { ...session, user: enrolled } : enrolled,
		);
	});
	await assert.rejects(
		provider.authenticate({ ...input, action: "login", code: "123456" }),
	);
	assert.ok(challenged);
});

test("mock provider: verified TOTP account requests a challenge without issuing identity", async (t) => {
	const enrolled = {
		...user,
		factors: [{ id: "test-id", factor_type: "totp", status: "verified" }],
	};
	t.mock.method(globalThis, "fetch", async (url: string) =>
		Response.json(
			new URL(url).pathname.endsWith("/token")
				? { ...session, user: enrolled }
				: enrolled,
		),
	);
	assert.deepEqual(await provider.authenticate({ ...input, action: "login" }), {
		message: "challenge",
	});
});

test("registration distinguishes upstream email and database failures without logging private data", async (t) => {
	const log = t.mock.method(console, "error", () => {});
	let message = "";
	t.mock.method(globalThis, "fetch", async () =>
		Response.json(
			{ code: "unexpected_failure", message: `${message} private@example.org` },
			{ status: 500, headers: { "x-supabase-api-version": "2024-01-01" } },
		),
	);
	for (const [reason, category] of [
		["Error sending confirmation email", "email_dispatch"],
		["Database error saving new user", "provider_database"],
	] as const) {
		message = reason;
		await assert.rejects(
			provider.authenticate({ ...input, action: "register" }),
			{ status: 503 },
		);
		assert.deepEqual(log.mock.calls.at(-1)?.arguments, [
			"auth.mail_failure",
			{ action: "register", status: 500, category, code: "unexpected_failure" },
		]);
	}
});

test("reset verifies one recovery OTP and uses the elevated session only after TOTP", async (t) => {
	const enrolled = {
		...user,
		factors: [{ id: "factor", factor_type: "totp", status: "verified" }],
	};
	const jwt = `e30.${Buffer.from(JSON.stringify({ aal: "aal2" })).toString("base64url")}.YWJj`;
	const calls: string[] = [];
	t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
		const path = new URL(url).pathname;
		calls.push(`${init.method} ${path}`);
		const body = JSON.parse(String(init.body || "{}"));
		if (path === "/auth/v1/verify") {
			assert.equal(body.type, "recovery");
			assert.equal(body.email, email);
			assert.equal(body.token, "01234567");
			return Response.json({ ...session, user: enrolled });
		}
		if (path.endsWith("/challenge")) return Response.json({ id: "challenge" });
		if (path.endsWith("/factor/verify")) {
			assert.equal(body.code, "098765");
			return Response.json({
				...session,
				user: enrolled,
				expires_in: 3600,
				access_token: jwt,
			});
		}
		if (init.method === "PUT") {
			assert.equal(
				new Headers(init.headers).get("authorization"),
				`Bearer ${jwt}`,
			);
			assert.equal(body.password, input.password);
		}
		return Response.json(enrolled);
	});
	const result = await provider.authenticate({
		...input,
		action: "reset",
		code: "01234567",
		totp: "098765",
	});
	assert.equal(result.recovered, user.id);
	assert.equal(calls.filter((c) => c === "POST /auth/v1/verify").length, 1);
	assert.equal(calls.filter((c) => c === "PUT /auth/v1/user").length, 1);
});
test("reset stops on expired OTP, missing session or missing TOTP and never retries a rejected update", async (t) => {
	const log = t.mock.method(console, "error", () => {});
	let scenario = "";
	let verifies = 0,
		updates = 0;
	t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
		const failure = Response.json(
			{ code: scenario, message: email },
			{ status: 403, headers: { "x-supabase-api-version": "2024-01-01" } },
		);
		if (new URL(url).pathname.endsWith("/verify")) {
			verifies++;
			if (scenario === "otp_expired") return failure;
			return Response.json(scenario === "missing_session" ? user : session);
		}
		if (init.method === "PUT") {
			updates++;
			return failure;
		}
		return Response.json(
			scenario === "missing_totp"
				? {
						...user,
						factors: [
							{ id: "factor", status: "verified", factor_type: "totp" },
						],
					}
				: user,
		);
	});
	for (scenario of [
		"otp_expired",
		"missing_session",
		"missing_totp",
		"same_password",
	]) {
		verifies = updates = 0;
		await assert.rejects(
			provider.authenticate({ ...input, action: "reset", code: "123456" }),
			{ status: 401 },
		);
		assert.equal(verifies, 1);
		assert.equal(updates, scenario === "same_password" ? 1 : 0);
	}
	assert.equal(log.mock.calls[0]?.arguments[1]?.stage, "verify");
	assert.equal(log.mock.calls.at(-1)?.arguments[1]?.stage, "update");
	assert.ok(
		!JSON.stringify(log.mock.calls.map((c) => c.arguments)).includes(email),
	);
});

import { reportOrigin } from "../apps/web/lib/report-origin.js";
test("audit links require a canonical HTTPS origin outside local development", () => {
	for (const value of [
		undefined,
		"",
		"http://localhost:3000",
		"https://localhost",
		"https://sub.localhost",
		"https://127.0.0.1",
		"https://[::1]",
		"https://127.1",
		"https://user:password@example.test",
		"https://example.test/verify",
		"https://example.test#token",
		"https://example.test?x",
		"http://example.test",
	]) {
		assert.equal(reportOrigin(value, true), "");
	}
	assert.equal(
		reportOrigin("http://localhost:3000", false),
		"http://localhost:3000",
	);
	assert.equal(
		reportOrigin("https://audit.example.test", true),
		"https://audit.example.test",
	);
});
test("only an unfinished personal authenticator can be cancelled; replacement gets a new factor", async (t) => {
	let status = "unverified";
	let removed = 0;
	t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
		const current = {
			...user,
			factors: status ? [{ id: "pending", factor_type: "totp", status }] : [],
		};
		const path = new URL(url).pathname;
		if (path.endsWith("/token"))
			return Response.json({ ...session, user: current });
		if (init.method === "DELETE") {
			assert.ok(path.endsWith("/pending"));
			removed++;
			status = "";
			return Response.json({ id: "pending" });
		}
		if (path.endsWith("/factors"))
			return Response.json({ id: "replacement", totp: { secret: "fixture" } });
		return Response.json(current);
	});
	const cancel = (factor: string) =>
		provider.authenticate({ ...input, action: "cancelEnrollment", factor });
	assert.equal(
		(await provider.authenticate({ ...input, action: "enroll" })).message,
		"unfinished",
	);
	await assert.rejects(cancel("another"));
	status = "verified";
	await assert.rejects(cancel("pending"));
	assert.equal(removed, 0);
	status = "unverified";
	assert.deepEqual(await cancel("pending"), { message: "cancelled" });
	assert.equal(removed, 1);
	await assert.rejects(cancel("pending"));
	assert.equal(
		(await provider.authenticate({ ...input, action: "enroll" })).factor,
		"replacement",
	);
});
test("failed local fence prevents provider password mutation", async (t) => {
	let writes = 0;
	const blocked = new SupabaseProvider(async () => {
		throw Error("database unavailable");
	});
	t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
		if (init.method === "PUT") writes++;
		return Response.json(url.endsWith("/verify") ? session : user);
	});
	await assert.rejects(
		blocked.authenticate({ ...input, action: "reset", code: "123456" }),
		/database unavailable/,
	);
	assert.equal(writes, 0);
});
test("global logout failure after a password write cannot report recovery success or leak provider text", async (t) => {
	const events: unknown[] = [];
	t.mock.method(console, "error", (...args: unknown[]) => events.push(args));
	let changed = false;
	t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
		const path = new URL(url).pathname;
		if (path.endsWith("/verify")) return Response.json(session);
		if (init.method === "PUT") changed = true;
		if (path.endsWith("/logout"))
			return Response.json(
				{ message: "private-provider-detail" },
				{ status: 400 },
			);
		return Response.json(user);
	});
	await assert.rejects(
		provider.authenticate({ ...input, action: "reset", code: "123456" }),
	);
	assert.equal(changed, true);
	const log = JSON.stringify(events);
	assert.match(log, /logout/);
	for (const value of [
		email,
		input.password,
		"123456",
		"private-provider-detail",
		session.access_token,
	])
		assert.ok(!log.includes(value));
});

test("all signup locales use metadata, invalid or missing preferences use English, recovery cannot override it", async (t) => {
	const calls: { path: string; body: { data?: unknown; locale?: string } }[] =
		[];
	t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
		calls.push({
			path: new URL(url).pathname,
			body: JSON.parse(String(init.body)),
		});
		return Response.json({});
	});
	for (const locale of [
		"en",
		"zh-CN",
		"es",
		"ar",
		"fr",
		"he",
		"de",
		"ko",
		"ja",
		"unsupported",
		undefined,
	]) {
		await provider.authenticate(
			account.parse({ ...input, action: "register", locale }),
		);
		assert.deepEqual(calls.at(-1)?.body.data, {
			locale: locale && locale !== "unsupported" ? locale : "en",
		});
	}
	await provider.authenticate({ ...input, action: "recover", locale: "ar" });
	assert.ok(calls.at(-1)?.path.endsWith("/recover"));
	assert.equal(calls.at(-1)?.body.data, undefined);
	assert.equal(calls.at(-1)?.body.locale, undefined);
});
test("metadata sync requires completed login, skips unchanged or absent selection and survives provider errors", async (t) => {
	const writes: unknown[] = [];
	let mfa = true;
	t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
		const current = {
			...user,
			user_metadata: { locale: "fr" },
			factors: mfa
				? [{ id: "test-id", factor_type: "totp", status: "verified" }]
				: [],
		};
		if (init.method === "PUT") {
			writes.push(JSON.parse(String(init.body)).data);
			return writes.length === 1
				? Response.json({ ...current, user_metadata: { locale: "he" } })
				: Response.json({ message: "unavailable" }, { status: 400 });
		}
		return Response.json(
			url.includes("/token") ? { ...session, user: current } : current,
		);
	});
	const login = { ...input, action: "login" as const };
	assert.equal(
		(await provider.authenticate({ ...login, locale: "he" })).message,
		"challenge",
	);
	mfa = false;
	await provider.authenticate(login);
	await provider.authenticate({ ...login, locale: "fr" });
	assert.deepEqual(writes, []);
	for (const locale of ["he", "de"] as const)
		assert.equal(
			(await provider.authenticate({ ...login, locale })).identity?.id,
			user.id,
		);
	assert.deepEqual(writes, [{ locale: "he" }, { locale: "de" }]);
});
