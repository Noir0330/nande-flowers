# Admin Starter

A cleaned copy of the existing Express/Next.js platform. The original module/feature layout, shared UI and development/deployment tooling are retained. There is no application-specific business module or public website.

## Included

- `backend/`: Express 5, PostgreSQL/Prisma, session cookies and access/refresh tokens, password recovery, users, roles/permissions, audit and presigned uploads (media, optimized images/avatars, videos and private attachments).
- `portal/`: Next.js 16, isolated public/auth/admin layouts, the existing users table and filters, account forms, role permission settings, profile/avatar, MN/EN/ZH UI, shared forms and UI components.
- `backend/packages/contracts/src`: backend-owned Zod contracts. `pnpm gen:contracts` generates the portal copy.
- `deploy/`: local/dev Compose, Nginx, TLS, backups, release rollback, optional monitoring and portable deployment helpers.
- `.github/workflows`: typecheck/lint/test/build, contract sync and deployment checks. VPS deployment and external monitoring require explicit repository configuration.

Only `admin` is seeded, with the reusable platform permissions. There are no lawyer/manager roles, case/calendar scopes, branch-specific authorization rules, public team profiles, CMS or business dashboards. Future roles use their stored permissions without requiring an auth rewrite.

`Branch` and user branch assignment remain as reusable data. The initial seed creates `Main branch`; existing active branches are available in the user form. The original internal branch model had no separate CRUD screen; this cleanup does not add one. Add future branch management through the same module/contract/feature pattern if needed.

Public `/` contains a heading and a short sentence. `/admin` forwards to users or profile according to access. `/admin/users` contains the retained user and role/permission controls. Login and password recovery keep their existing routes.

## Start locally

Use Node 22, pnpm 11.22.0 and Docker Desktop. From the repository root:

```sh
sh deploy/local-up.sh
```

This creates a private, ignored `deploy/.local.config` with fresh random credentials. Retrieve your two initial administrator emails/passwords from that file locally. No credentials or data from another project are needed.

Default local URLs:

- Index: http://localhost:3100
- Login: http://localhost:3100/login
- Admin: http://localhost:3100/admin/users
- Mailpit: http://localhost:8126

The Compose project, database, object bucket and dev cache volumes use the independent `starter` namespace. The default published ports differ from the source application. If using several copies of this starter, give each copy its own namespace and published ports before starting it.

Hot reload:

```sh
sh deploy/dev.sh up
sh deploy/dev.sh down
```

Stop the production-like local stack without deleting data:

```sh
docker compose --env-file deploy/.local.config down
```

Do not use `down -v` unless you intend to erase this starter's local data.

## Develop a feature

Keep the existing folder structure:

```text
backend/src/modules/<domain>/           routes, services and integration tests
backend/packages/contracts/src/        Zod schemas and API types
backend/prisma/schema.prisma           models; migrations live alongside it
portal/src/features/<domain>/          API calls, hooks and UI
portal/src/app/(admin)/admin/<domain>/  thin page files
portal/src/components/                 shared UI and forms
portal/src/lib/                        API client, i18n and utilities
```

`backend/` and `portal/` remain separate pnpm projects; there is no root workspace. The portal never imports backend source directly.

After changing contracts:

```sh
cd backend
pnpm gen:contracts
```

After changing the schema, create a new named migration against your own local database:

```sh
sh deploy/dev-migrate.sh add-your-feature
```

Require permissions at admin endpoints, audit mutations without secrets, and keep version-based optimistic locking. Add the feature's permissions and navigation entries explicitly. See [RULES.md](RULES.md).

## Validate

```sh
cd backend
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm build
pnpm check:boundaries
# With the local stack running:
docker compose --env-file ../deploy/.local.config exec backend pnpm db:test:setup
docker compose --env-file ../deploy/.local.config exec backend pnpm test:run

cd ../portal
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test:admin-errors
pnpm test:image-crop
pnpm test:date-picker
pnpm build
```

The integration tests require the separate `starter_test` database. This starter has one fresh initial migration; it is for an empty database and must never be applied to another project's existing database.

## Deployment

Local startup is automated. Production infrastructure is retained, but its example hostnames and image repository are placeholders. Configure your own domain, registry, server, TLS, SMTP and repository variables before enabling deployment or monitoring. See [deployment notes](docs/deploy/README.md). No remote repository is configured and no commit or push is performed as part of the extraction.

The extraction and validation record is in [docs/starter-cleanup.md](docs/starter-cleanup.md).
