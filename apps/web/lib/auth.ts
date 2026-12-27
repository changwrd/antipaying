import { createClient } from "@supabase/supabase-js";
import { Denied } from "../../../packages/db/src/service.js";
import { locales, defaultLocale } from "../../../packages/i18n/src/locales.js";
import { z } from "zod";
const preferredLocale = z.enum(locales);
export const account = z.object({
	locale: preferredLocale.catch(defaultLocale).optional(),
	action: z.enum([
		"register",
		"verify",
		"login",
		"enroll",
		"cancelEnrollment",
		"recover",
		"reset",
		"resend",
	]),
	email: z
		.email()
		.max(254)
		.transform((s) => s.toLowerCase()),
	password: z.string().max(256).optional(),
	code: z.string().max(12).optional(),
	totp: z
		.string()
		.regex(/^(?:[0-9]{6})?$/)
		.optional(),
	factor: z.string().max(64).optional(),
});
type Input = z.infer<typeof account>;
type Result = {
	message: string;
	setup?: string;
	factor?: string;
	identity?: { id: string; email: string; mfa: boolean };
	recovered?: string;
};
export interface IdentityProvider {
	authenticate(input: Input): Promise<Result>;
}
export class SupabaseProvider implements IdentityProvider {
	constructor(
		private readonly protect: (
			id: string,
			email: string,
			change: () => Promise<void>,
		) => Promise<void>,
	) {}
	async authenticate({
		action,
		locale,
		email,
		password = "",
		code = "",
		factor,
		totp,
	}: Input): Promise<Result> {
		const url = process.env.SUPABASE_URL,
			key = process.env.SUPABASE_PUBLISHABLE_KEY;
		if (!url?.startsWith("https://") || !key) {
			console.error("auth.configuration_missing");
			throw new Denied(503);
		}
		// The installed Auth SDK drops structured codes on HTTP 5xx.
		let serverCode: unknown;
		const { auth } = createClient(url, key, {
			global: {
				fetch: async (input, init) => {
					const response = await fetch(input, {
						...init,
						signal: AbortSignal.timeout(15000),
					});
					if (
						response.status >= 500 &&
						response.headers.get("content-type")?.includes("application/json")
					) {
						try {
							const payload = await response.clone().json();
							serverCode = payload?.error_code ?? payload?.code;
						} catch {
							/* Leave the original response for the SDK. */
						}
					}
					return response;
				},
			},
			auth: {
				persistSession: false,
				autoRefreshToken: false,
				detectSessionInUrl: false,
			},
		});
		const generic = { message: "sent" };
		const check = (error: { status?: number | undefined } | null) => {
			if (error)
				throw new Denied(
					error.status === 429
						? 429
						: error.status && error.status >= 500
							? 503
							: 401,
				);
		};
		if (action === "register" || action === "reset")
			z.string().min(12).parse(password);
		if (action === "register" || action === "resend" || action === "recover") {
			const { error } =
				action === "register"
					? await auth.signUp({
							email,
							password,
							options: { data: { locale: locale ?? defaultLocale } },
						})
					: action === "resend"
						? await auth.resend({ email, type: "signup" })
						: await auth.resetPasswordForEmail(email);
			if (error) {
				// Never log provider text, payloads, identifiers or account-specific errors.
				const status = error.status || 0;
				const code =
					error.code ??
					(typeof serverCode === "string" ? serverCode : undefined);
				const category = !status
					? "transport"
					: /error sending (confirmation|recovery|magic link) email/i.test(
								error.message,
							)
						? "email_dispatch"
						: /database error saving new user/i.test(error.message)
							? "provider_database"
							: "provider";
				if (
					!status ||
					status >= 500 ||
					status === 429 ||
					status === 401 ||
					status === 403
				) {
					console.error("auth.mail_failure", {
						action,
						status,
						category,
						code:
							code &&
							[
								"unexpected_failure",
								"over_email_send_rate_limit",
								"over_request_rate_limit",
								"request_timeout",
								"email_provider_disabled",
								"signup_disabled",
								"captcha_failed",
							].includes(code)
								? code
								: "unknown",
					});
				}
				if (!status || status >= 500) throw new Denied(503);
			}
			return generic;
		}
		if (action === "reset") {
			z.string()
				.regex(/^[0-9]{6,12}$/)
				.parse(code);
			// Keep recovery and elevated sessions in this request's in-memory client only.
			let stage = "verify";
			function requireRecovery(
				error: {
					status?: number | undefined;
					code?: string | undefined;
				} | null,
			) {
				if (!error) return;
				const safe = [
					"otp_expired",
					"user_not_found",
					"insufficient_aal",
					"mfa_verification_failed",
					"same_password",
					"weak_password",
					"reauthentication_needed",
					"session_not_found",
					"over_request_rate_limit",
				];
				console.error("auth.reset_failure", {
					stage,
					status: error.status ?? 0,
					code:
						error.code && safe.includes(error.code) ? error.code : "unknown",
				});
				check(error);
			}
			const result = await auth.verifyOtp({
				email,
				token: code,
				type: "recovery",
			});
			requireRecovery(result.error);
			const { user, session } = result.data;
			if (
				!session?.access_token ||
				!user?.email_confirmed_at ||
				user.email?.toLowerCase() !== email ||
				session.user.id !== user.id
			) {
				console.error("auth.reset_session_invalid");
				throw new Denied(401);
			}
			stage = "factors";
			const factors = await auth.mfa.listFactors();
			requireRecovery(factors.error);
			if (!factors.data) throw new Denied(503);
			if (factors.data.all.some((f) => f.status === "verified")) {
				const factorId = factors.data.totp[0]?.id;
				if (!factorId || !totp) {
					console.error("auth.reset_factor_required");
					throw new Denied(401);
				}
				stage = "mfa";
				requireRecovery(
					(await auth.mfa.challengeAndVerify({ factorId, code: totp })).error,
				);
				stage = "assurance";
				const level = await auth.mfa.getAuthenticatorAssuranceLevel();
				requireRecovery(level.error);
				if (level.data?.currentLevel !== "aal2") {
					console.error("auth.reset_assurance_failed");
					throw new Denied(401);
				}
			}
			await this.protect(user.id, email, async () => {
				stage = "update";
				const updated = await auth.updateUser({ password });
				requireRecovery(updated.error);
				if (updated.data.user?.id !== user.id) throw new Denied(503);
				stage = "logout";
				requireRecovery((await auth.signOut({ scope: "global" })).error);
			});
			return { message: "changed", recovered: user.id };
		}
		if (action === "verify") {
			const { data, error } = await auth.verifyOtp({
				email,
				token: code,
				type: "signup",
			});
			check(error);
			if (!data.user?.email_confirmed_at) throw new Denied(401);
			await auth.signOut({ scope: "local" });
			return { message: "verified" };
		}
		const { data, error } = await auth.signInWithPassword({ email, password });
		check(error);
		if (
			!data.user?.email_confirmed_at ||
			data.user.email?.toLowerCase() !== email
		)
			throw new Denied(401);
		const factors = await auth.mfa.listFactors();
		check(factors.error);
		const verified = factors.data?.totp.find((f) => f.status === "verified");
		if (!factors.data) throw new Denied(503);
		const unfinished = factors.data.all.filter(
			(f) => f.factor_type === "totp" && f.status === "unverified",
		);
		if (!verified && factors.data.all.some((f) => f.status === "verified"))
			throw new Denied(403);
		if (action === "cancelEnrollment") {
			if (verified || !factor || !unfinished.some((f) => f.id === factor))
				throw new Denied(403);
			check((await auth.mfa.unenroll({ factorId: factor })).error);
			check((await auth.signOut({ scope: "local" })).error);
			return { message: "cancelled" };
		}
		if (factor && !unfinished.some((f) => f.id === factor))
			throw new Denied(403);
		if (action === "enroll" && !verified) {
			if (unfinished[0]) {
				await auth.signOut({ scope: "local" });
				return { message: "unfinished", factor: unfinished[0].id };
			}
			const result = await auth.mfa.enroll({
				factorType: "totp",
				issuer: "Antipaying",
			});
			check(result.error);
			if (!result.data) throw new Denied(503);
			return {
				message: "setup",
				setup: result.data.totp.secret,
				factor: result.data.id,
			};
		}
		// No application session is issued until the provider verifies the second factor.
		if (verified && !code) {
			await auth.signOut({ scope: "local" });
			return { message: "challenge" };
		}
		const factorId = verified?.id || factor;
		if (factorId) {
			check((await auth.mfa.challengeAndVerify({ factorId, code })).error);
			const level = await auth.mfa.getAuthenticatorAssuranceLevel();
			if (level.data?.currentLevel !== "aal2") throw new Denied(401);
		}
		// Only a fully authenticated provider session can change the email preference.
		// Do not let a metadata outage lock users out or persist provider tokens.
		if (
			action === "login" &&
			locale &&
			data.user.user_metadata?.locale !== locale
		) {
			try {
				const updated = await auth.updateUser({ data: { locale } });
				if (
					updated.error ||
					updated.data.user?.user_metadata?.locale !== locale
				)
					console.warn("auth.locale_sync_failed");
			} catch {
				console.warn("auth.locale_sync_failed");
			}
		}
		await auth.signOut({ scope: "local" });
		return {
			message: "login",
			identity: {
				id: data.user.id,
				email: data.user.email.toLowerCase(),
				mfa: Boolean(factorId),
			},
		};
	}
}
