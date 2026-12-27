# Documentation checklist for a hosted demonstration

Use after an authorized release. Until then, keep the local links in [README](../README.md) and [JUDGES](../JUDGES.md). This checklist grants no deployment or publication permission.

## Record the release

- [ ] Record the reviewed commit, release date, operator, stable HTTPS origin and rollback target in the private release log. Confirm hosting eligibility and the [supervised worker arrangements](zero-cost-demo.md).
- [ ] Check `APP_ORIGIN`, optional `REPORT_ORIGIN`, Supabase Site URL and proxy handling against the actual host. Keep localhost instructions in the local setup section.
- [ ] Verify `/`, `/demo/workspace`, `/demo` and `/verify` over HTTPS in a fresh browser without login or wallet. Confirm that a guest cannot access private campaigns. Check cold starts and Testnet network labels.
- [ ] Validate verification QR destinations on synthetic exports. Use an authorized disposable link to test expiry and revocation. Never put a token, digest-bearing private URL, inbox, invitation or report file in public docs.

## Update the guides

- [ ] Add the confirmed live homepage, guest workspace and verification links at the top of both guides. Update the timed walkthrough links. Preserve a clearly labeled local fallback and check each link from GitHub’s rendered view.
- [ ] Add the reviewed demo video link to both guides only after hosting and permission checks. Test playback while signed out, captions, audio, mobile viewing and any timestamps. Remove private data from frames, thumbnails, subtitles and audio.
- [ ] Recheck the contract and transaction references against the dated archive. If history has expired, label that limitation and keep the original identifiers. Never substitute a newer deployment for historical evidence.
- [ ] Confirm worker availability, operator hours, known UI limitations and tested release scope. Check the Sent and Credited captions against the guest archive in all nine languages.
- [ ] Refresh screenshots from public pages or disposable fixtures. Inspect full-resolution pixels, filenames and metadata for private details. Keep reports, QR tokens, wallet prompts and raw test output out of Git.
- [ ] Render the two flowcharts and the sequence diagram, check image alt text, relative links and headings, rerun privacy screening, and review the staged diff before a separate publication decision.
