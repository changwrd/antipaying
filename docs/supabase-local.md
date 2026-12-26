# Antipaying · Test live authentication locally

Use a separate development project and a test inbox you control. This sends real account information and email through Supabase Auth. The application database, organization permissions, rate limits and opaque sessions stay in local PostgreSQL. Keep one Supabase project paired with this local database. Do not run Antipaying migrations in Supabase.

## 1. Prepare the dashboard

1. Sign into [Supabase](https://supabase.com/dashboard), open or create a development project and wait for it to finish provisioning. Store any database password privately. The app does not need it.
2. Open **Authentication → Sign In / Providers**. Allow new users to sign up, enable **Email** with password sign-in and turn **Confirm email** on. Save. Leave anonymous login, phone and social login unused. Set a minimum password length of 12. The app accepts 12–256 characters for registration and replacement passwords. Meet any stricter provider policy. [Authentication settings](https://supabase.com/docs/guides/auth/general-configuration)
3. Under the Email provider, use a numeric email OTP. A suggested test configuration is 6 digits with a 600-second expiry. The form accepts 6–12 digits. Retain resend and rate protections. Under **Authentication → URL Configuration** set **Site URL** to `http://localhost:3000`. No additional redirect, OAuth callback or wildcard is needed. The server verifies codes directly.
4. Under **Authentication → Multi-Factor** verify that both authenticator app (TOTP) enrollment and verification are enabled. Use a time-synced authenticator app. No SMS provider is needed. [TOTP settings](https://supabase.com/docs/guides/auth/auth-mfa/totp)
5. Use a development project compatible with the current client. It supplies no CAPTCHA token, custom email hook or additional password-change nonce. If an existing project requires these, keep its protections in place and use a separate test project or integrate those requirements first. [CAPTCHA](https://supabase.com/docs/guides/auth/auth-captcha)

## 2. Set up mail before submitting forms

The [built-in mail service](https://supabase.com/docs/guides/auth/auth-smtp) only delivers to email addresses on the project's organization team and currently allows two messages per hour for the project. One signup and one recovery can consume both. Do not grant dashboard access just to receive test mail.

For other inboxes or repeated tests, use **Authentication → Emails → SMTP Settings**. Enable custom SMTP, supply your mail provider's verified sender address, sender name Antipaying, SMTP host, port, username and password. Save and check **Authentication → Rate Limits** against your provider quota. Keep SMTP credentials in the dashboard. Test delivery and check spam. No SMTP environment variables are used by Next.js.

Under **Authentication → Emails → Templates**, select each template, replace its body with the corresponding HTML and save each one. Keep the double braces literally. These are example English messages for the manual test. The app sends no locale to Supabase.

**Confirm signup** (also used on resend), subject “Confirm your Antipaying account”

```html
<p>Enter this code in Antipaying to confirm your email address.</p>
<p><strong>{{ .Token }}</strong></p>
<p>If you did not register, ignore this message. Never share this code.</p>
```

**Reset password**, subject “Reset your Antipaying password”

```html
<p>Enter this code in Antipaying to choose a new password.</p>
<p><strong>{{ .Token }}</strong></p>
<p>If you did not request a reset, ignore this message. Never share this code.</p>
```

Use the actual token, not a hash or a confirmation link. No magic link, invitation or change-email template is used by these flows. [Template variables](https://supabase.com/docs/guides/auth/auth-email-templates)

## 3. Connect the local web app

From the project root in PowerShell, run `npm.cmd run db:dev` if local PostgreSQL is stopped. It uses port 54821 and creates the local environment file only if absent. Preserve existing database settings.

Open **Connect** for the project URL and **Project Settings → API Keys** for the publishable key (`sb_publishable_…`) from the same project. [Key types](https://supabase.com/docs/guides/api/api-keys)

Open `apps/web/.env.local` privately. Add or update these two lines once, replacing the examples. Do not paste the file into chat, commit it or put a secret, service-role key, JWT signing secret or Supabase database URL here.

```dotenv
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Keep the other settings as follows.

| Variable | Local setting |
| --- | --- |
| APP_ORIGIN | `http://localhost:3000` exactly, without a trailing slash |
| DATABASE_URL | Preserve the generated local ap_app connection |
| IDENTITY_DATABASE_URL | Preserve the separate local ap_identity connection |
| TRUST_PROXY | Leave unset or use `0` for direct local access |
| NODE_ENV | Next.js manages this automatically |

No NEXT_PUBLIC variables are required. PG_BIN is optional for using another PostgreSQL installation. MIGRATION_URL is for the separate migration command only. TEST_ADMIN_URL and TEST_CHROME belong to tests. None of these four belongs in the web environment.

Next development mode normally reloads the environment on save. Check the terminal for a reload or restart the development process with Ctrl+C in its terminal and `npm.cmd run dev`. If the preview was started in the background and does not reload, restart it from the original launcher. Use the same localhost address in every tab. Switching to 127.0.0.1 or port 3001 will fail the origin check.

## 4. Verify one flow at a time

1. Open [registration](http://localhost:3000/register) in a private browser window. Use your approved inbox and a unique test password. Enter the latest signup code on the next screen or at [/auth/verify](http://localhost:3000/auth/verify). Confirm the user is verified under **Authentication → Users**. The public /verify route is unrelated.
2. Use [sign in](http://localhost:3000/sign-in). A verified account without a factor should reach onboarding or an existing workspace. Sign out. Before enrolling MFA, test [recovery](http://localhost:3000/recover). Enter the recovery code and a fresh password on the next screen or at [/reset](http://localhost:3000/reset). Verify that the old password fails and the new one works. Check that previous local sessions no longer authorize requests.
3. Open [authenticator enrollment](http://localhost:3000/enroll). Enter your confirmed email and current password. In your authenticator choose manual setup, time-based, and enter the displayed setup key privately. Enter the current authenticator code in Antipaying. Never record the setup key or codes in screenshots or logs.
4. Sign out and sign in again. Only after the password succeeds should the authenticator challenge appear. Check that an invalid code grants no access. Enter a fresh valid code. Confirm access and sign out. Keep the authenticator available. Email recovery does not remove MFA. For enrolled accounts, enter the current authenticator code separately from the email code. The server verifies the email code once per submission and requires AAL2 before changing the password. A failed update after verification consumes the email code. Use a fresh one for a new attempt.
5. Record only pass/fail, time and sanitized error categories. Avoid repeated submissions. No wallet, transactions, hosted database or deployment are needed.

## Troubleshooting

- A generic email-sent response protects account privacy and does not confirm delivery. Inspect **Authentication → Logs** or Logs Explorer's Auth logs privately, plus SMTP delivery logs. Check the team address, quota, correct template and most recent code.
- 403 usually means a mismatched origin or stale CSRF cookie. Reload at the exact localhost URL. 401 can indicate a wrong password, unconfirmed address, expired code or incorrect factor. Check device time.
- 429 means wait for the relevant limit. The local five-minute windows allow 100 authentication requests per source, 12 per email and 3 mail requests per email. Local clients share the source bucket. Supabase has [separate limits](https://supabase.com/docs/guides/auth/rate-limits).
- 503 can mean missing provider configuration or a provider outage. Check both Supabase settings and restart if necessary. Local database access is required even before email delivery. If PostgreSQL fails to start, inspect private/dev/postgres.log locally. Never delete the data directory or manually remove a live lock.

Implementation references include apps/web/lib/auth.ts, apps/web/lib/access.tsx, apps/web/app/api/v1/route.ts, apps/web/lib/server.ts and packages/db/src/service.ts.
