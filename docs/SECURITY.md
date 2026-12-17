# Sweety security review

Reviewed 17 December 2026 for a synthetic-data take-home demonstration. This review covers repository configuration, local tests and a browser walkthrough. It does not certify clinical use or regulatory compliance.

## Request and access boundaries

- Authentication uses bcrypt and opaque HttpOnly, SameSite=Lax cookies with server-side digests. Hosted cookies require HTTPS. Public review accounts are shared and unsuitable for private information. Only the patient and doctor demo keys can be requested. Registration never accepts a demo key. Password login and recovery exclude demo identities. Disable hosted demos before using this build outside the synthetic review environment.
- The API accepts normal same-origin browser writes. A mismatched Origin or an explicit cross-origin Fetch Metadata value is rejected before parsing the body. Headerless clients still need endpoint authentication. Do not enable permissive cross-origin credentials. See the [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).
- Each API process allows 20 login attempts, 10 registrations and 20 combined recovery attempts per client IP per 15 minutes. The API returns 429 and Retry-After when exhausted. Restarting a process clears its counters. Shared IPs can affect one another. Move counters to a shared service and add account-based protections before scaling. See [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).
- Patient identity comes from the session. Doctor reports check the active grant before reading the patient’s report cache. Revocation stops subsequent authorized reads. Previously saved PDFs and viewed information cannot be recalled. A cached response is never evidence of permission.
- Redis holds report data including optional notes for up to five minutes. Use a private per-environment Redis instance with restricted access. Cache keys obscure identifiers but do not encrypt report contents.
- Nginx denies framing and restricts scripts to the same origin. The theme initializer lives in a separate static asset. Inline CSS remains enabled for dynamic calendar positions and charts. API responses use no-store. Ensure equivalent headers at the actual web host if Nginx is replaced.

## Hosted release gates

1. Serve the website and API from one HTTPS origin. Set APP_ORIGIN to the exact public origin without a trailing slash. Verify the Secure cookie, logout and reset flows over HTTPS. Configure TLS and HSTS at the public edge after verifying HTTPS routing.
2. Leave TRUST_SINGLE_PROXY=0 unless exactly one trusted proxy fronts a private API and overwrites X-Forwarded-For. Compose enables this for its internal Nginx hop. Re-evaluate this setting for managed hosting. Never expose a trusted backend port directly.
3. Keep database, Redis and email credentials outside the repository and frontend. Use separate private stores for preview and production. Check provider access controls, backups and a restoration drill. Verify password reset delivery and failures with an owned mailbox.
4. Confirm demo doctors cannot request registered patients or read their reports. Verify revocation in separate sessions. Registration reveals whether an address already exists. Resolve this before collecting sensitive real-world identities.
5. Run the CI suite, dependency audit, container image scan and browser checks on the release candidate. Review logs for credentials, cookies, reset links and reading content. Audit findings cover known package advisories at scan time only.

## Reproduction

Run `pnpm audit` and the suite described in [Testing](TESTING.md). The HTTP tests cover origin checks, retry timing, session isolation, grant changes and reset replay. The Compose smoke test checks proxy headers and ordinary app flows. Local verification used native Nginx with isolated PostgreSQL and Redis, with paths and upstream addresses adjusted for the host.
