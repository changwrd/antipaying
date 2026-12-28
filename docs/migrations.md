# Neon staging migration record

On 28 December 2026 the direct Frankfurt staging endpoint passed the independent pin, database, port 5432, PostgreSQL 18, ownership and row security checks. The operator verified the certificate chain and hostname over TLS 1.3 and observed SCRAM-SHA-256-PLUS. No runtime login was needed.

The clean preflight was repeated inside the transaction. All 13 SQL inputs matched Git revision `71b6a48` after line-ending normalization. The transaction created and locked `public.ap_migrations`, applied the ordered manifest in `scripts/database.mjs` and recorded SHA-256 checksums. Migration 008 created `ap_scan` with NOLOGIN. One COMMIT was acknowledged. A new read-only session repeated the checks below.

| Check | Before commit | Independent readback |
| --- | ---: | ---: |
| Matching migration checksums | 13 | 13 |
| Empty application tables | 25 | 25 |
| RLS tables | 22 | 22 |
| Policies | 26 | 26 |
| Enabled application triggers | 11 | 11 |
| Validated constraints | 240 | 240 |
| Valid indexes | 60 | 60 |
| Security-definer functions passing owner, search path and PUBLIC execute checks | 45 | 45 |

## Identity boundary

Three global tables have no tenant RLS. Only `ap_identity` received direct non-owner grants on these tables. None are grantable and no column grants extend access.

- `ap.users` maps a person to a global identity before organization selection. SELECT, INSERT and UPDATE support account provisioning and profile changes. Memberships control organization access separately.
- `ap.sessions` authenticates a person across organization switches. SELECT and INSERT support session lookup and creation. No direct UPDATE or DELETE is granted to runtime roles.
- `ap.limits` counts attempts even before authentication. SELECT, INSERT and UPDATE support shared rate-limit buckets.

The identity credential is sensitive across tenants. Keep it confined to trusted authentication code. Neither `ap_app` nor `ap_scan` receives direct access to these tables. All three roles remained restricted and NOLOGIN. Scanner access is limited to six application functions (`take_scan`, `save_scan`, `snapshot_input`, `snapshot_data`, `settle_snapshot`, `worker_health`) with no direct application table grants.

Catalog checks cover structure and selected privileges. Testing tenant boundaries, financial trigger behavior and worker operations in separate Neon sessions requires separate authorization. No staging fixtures were inserted. See [recovery](recovery.md) before provisioning access or handling an interrupted migration.
