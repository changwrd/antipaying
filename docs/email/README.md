# Supabase OTP email templates

Choose one folder matching the language of your intended audience. The English pair is in `en`. Each HTML file is self-contained and requires no hosted assets. These are manual installation files. Changing language in the application does not switch the installed message.

1. In the intended Supabase project, open the authentication email templates. Save a private copy of the current subjects and bodies for rollback.
2. For signup confirmation, paste the entire contents of `signup.html` into the HTML body. Use the localized title in the file as the subject.
3. For password reset, use `recovery.html` and its title in the same way.
4. Preview both. Keep exactly one `{{ .Token }}` in each body. The code stays left-to-right in Arabic and Hebrew. Keep confirmation, MFA, SMTP and OTP settings unchanged.
5. After approval, test each flow with an isolated account before broad use. Check mobile wrapping, spam handling and the ability to copy just the digits. Restore the saved templates if necessary. Never store real codes in screenshots or logs.

Each template uses a text wordmark for email clients that block images. No user metadata, tracking images or external links are included.
