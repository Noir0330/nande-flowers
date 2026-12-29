# Starter cleanup and validation

Date: 2026-12-29

The source checkout was copied into a separate Desktop/admin-starter Git repository. Git history/remotes, filled configuration, credentials, certificates, databases, object data, public assets, design previews and browser artifacts were not inherited. There are no commits or configured remotes in the new repository. The original checkout remains clean.

## Retained and cleaned

- Backend modules: auth, users, files, audit. Existing route/service and shared Prisma patterns are retained.
- Portal features: admin, auth, users. Existing user table/filter/column preferences, account dialogs, profile, shared UI/forms and API/query infrastructure remain.
- Only the admin role is seeded. Old job-title roles, case/calendar access scopes, head-office role policy, staff assignments and public team/profile fields are removed from auth, schema, contracts and UI.
- User-to-branch assignment and a generic initial Main branch remain. There was no internal Branch CRUD screen in the source; this extraction does not add one.
- Public routes/content, CMS, cases, clients, advisory, approvals, calendar, reminders and business dashboard dependencies are removed. Public index contains two text elements.
- Seven reusable database models and one fresh initial migration replace the business migration history. This is a new empty-database baseline only.
- Image/avatar optimization, generic media/video upload and private attachment helpers remain; former website/advisory upload scopes are generalized. Original image-processing tests are retained against the generic scopes.
- CI, Nginx, Compose, TLS, paired backups, rollback and optional monitoring/portable deployment mechanisms remain with independent starter names and example deployment identities.
- Local default ports are 3100 and 8126. Shared admin/auth styling and fonts are retained. The existing account menu is available on mobile after removing the business More menu.

## Passed

- Backend and portal typecheck, lint and production build.
- Backend: 72 tests across 10 files, including auth, password recovery, user administration, permissions, optimistic locking, soft deletion, last-admin protection and image/private-attachment handling.
- Contracts: 4 tests. All 5 generated portal contract files match their backend sources.
- Portal: 16 tests (7 translated error tests, 4 date-picker tests, 5 crop tests).
- Empty application and isolated test databases migrated successfully using a disposable local PostgreSQL instance. Migration drift check found no differences. Seed and login work with synthetic fixture accounts.
- Browser smoke against built backend/portal: anonymous admin navigation goes to login; login goes to users; a new user can be created; only admin is offered; branch selection remains; role settings open; the profile is accessible from mobile. No horizontal page overflow at 390px. Public index contains the intended heading and sentence.
- Portal/backend boundary checks.
- Four Compose configurations render: local, dev, bootstrap and production.
- Deployment/recovery suite: 11 passed, 1 Docker-dependent test skipped.
- Portable deployment suite: 27 passed, including exports from the initially uncommitted repository.

## Environment limits

Docker Desktop's daemon was unavailable, so container image builds, full Compose startup, real S3 upload/mail delivery and the Docker DNS integration test were not verified here. App integration and browser checks used an isolated disposable PostgreSQL process and built app processes instead.

Optional monitoring suite: 37 tests passed; 8 account-auth tests could not run successfully because this Mac's system Python 3.9.6 has no hashlib.scrypt. The retained monitoring password implementation was not weakened or replaced. Run those tests with a Python build that includes OpenSSL/scrypt (as required on the target Linux host).

No VPS deployment, registry publication, live SMTP, public TLS issuance or production restore was performed. Configure and validate these in your own environment before enabling the retained deployment/monitoring workflows.

Temporary validation app/database processes and synthetic data are stopped/removed after validation. They are not part of the starter.
