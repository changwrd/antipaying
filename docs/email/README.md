# Supabase OTP email localization

Use the two combined files for automatic body localization. The language subdirectories are approved reference copies for testing and manual rollback.

1. In the correct Supabase project open Authentication > Emails > Templates. Save private copies of both current bodies and subjects.
2. Open Confirm signup. Replace the entire HTML source with `docs/email/combined/signup.html`, including the variable assignments before the doctype. Preview and save.
3. Open Reset password and repeat with `docs/email/combined/recovery.html`. Keep one `{{ .Token }}` in each. Keep existing subjects or use a language-neutral subject such as `Antipaying`. The HTML title does not set the subject.
4. Leave Brevo SMTP, OTP expiration, confirmation and MFA unchanged. Verify editor acceptance before any separately authorized delivery testing. Restore the saved bodies if necessary.

Registration uses the language cookie and stores `user_metadata.locale`. Changes made after login synchronize on the next successful password login in that browser after required MFA. Missing cookies leave existing preferences alone. A sync failure logs only `auth.locale_sync_failed` and retries on a later login with the preference. No provider session is retained for language updates. Recovery does not accept a language override. Supabase selects the stored language using `.Data.locale` and Brevo relays the result. Missing or unsupported metadata selects English. Only fixed translations enter the markup.

Run `go test tests/email_test.go` from the root with Go installed. Both templates must match the corresponding reference after rendering, preserve leading zeroes and fit a conservative 5,000-byte local budget. The public API schema does not specify a numeric maximum. This test does not confirm hosted dashboard acceptance.
