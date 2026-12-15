# HIMS

A hospital information management demo built for a single fictional facility. Use demo records only. This application is for evaluation and has no clinical use.

**Current milestone · M2** — Staff authentication, role-based access and patient records run locally. Scheduling, consultation, inpatient care, billing, discharge and deployment are tracked in the [module tickets](docs/tickets.md).

[Product specification](docs/spec.md) · [Design system](design.md) · [API and database plan](docs/contracts.md) · [Repository](https://github.com/ParampreetSingh23/HospitalInformationManagementSystem)

![HIMS staff sign-in screen](docs/screenshots/sign-in.png)

## Local setup

Use Node.js 24 (see `.nvmrc`), npm and a running PostgreSQL instance. The example uses a new local database named `hims_mvp`. Skip database creation and the copy step if your environment is already set up.

```sh
npm ci
createdb hims_mvp
cp -n .env.example .env
```

Fill in the ignored `.env` file before proceeding. Use separate random values for every secret. Run `openssl rand -base64 32` once per value.

| Variable | Value |
| --- | --- |
| DATABASE_URL | PostgreSQL application connection string for your local database or pooled Neon connection |
| DIRECT_URL | Direct PostgreSQL connection string for migrations, same as DATABASE_URL locally |
| AUTH_URL | `http://127.0.0.1:3180` locally, canonical HTTPS site URL on deployment |
| AUTH_SECRET | Random secret used by Auth.js |
| SEED_ADMIN_PASSWORD | Password for `admin@hims.test` |
| SEED_RECEPTION_PASSWORD | Password for `reception@hims.test` |
| SEED_DOCTOR_PASSWORD | Password for `doctor@hims.test` |

Use at least 12 characters and at most 72 bytes per demo password. Share the seeded passwords privately with reviewers. The seed creates three fictional staff accounts, one doctor profile and eight sample patients. Rerunning it updates the demo password hashes and preserves patient edits.

```sh
npx prisma generate
npm run db:deploy
npm run db:seed
npm run dev
```

Open [the local workspace](http://127.0.0.1:3180). Sign in with a role from the table. Admin can read the staff directory. Reception and Doctor see their own profiles. Sign out before switching accounts.

## Try patient registration

1. Sign in as Reception or Admin. Open [Patients](http://127.0.0.1:3180/patients) and search by name, UHID or phone.
2. Choose **Register patient**. Enter fictional demographics, address and emergency contact information. The saved profile displays a permanent UHID such as `H-100009`.
3. Choose **Edit patient**, change the address and save. Reload and verify the new address and original UHID. Return to the directory and retrieve the patient by UHID.
4. Sign in as Doctor. The patient list is empty until appointments or stays assign patients to the doctor. History sections display empty states until their respective modules are implemented.

![Patient directory with fictional records](docs/screenshots/patients.png)

## Verification

```sh
npm run lint
npm run typecheck
npm run build
npx playwright install chromium --only-shell
npm run test:e2e
```

The Playwright suite starts the production build on port 3194. Use a seeded test database with matching local passwords. To isolate the tests, export `DATABASE_URL` and `DIRECT_URL` for a separate database in your test shell and run `npm run db:deploy` and `npm run db:seed` there before testing. Tests create temporary patients and remove only rows tagged with their unique test marker. PostgreSQL sequences may contain gaps. Coverage includes authentication, mobile registration, edits after refresh, four simultaneous registrations, search, pagination, stale edits and HTTP permissions.

| Available endpoint | Access |
| --- | --- |
| GET /api/health | Public database readiness |
| GET /api/me | Signed-in account, selected fields only |
| GET /api/staff | Admin, active staff directory |
| GET and POST /api/auth/* | Auth.js session, credentials and logout handlers |
| GET /api/patients | Scoped search with q, gender, page and pageSize |
| POST /api/patients | Admin and Reception registration |
| GET /api/patients/{id} | Scoped demographic profile |
| PATCH /api/patients/{id} | Admin and Reception edit, with optional If-Match for stale changes |

## Architecture and deployment plan

Next.js App Router and TypeScript serve the interface and REST API from one origin. Shared Zod schemas validate form inputs. Auth.js credentials use bcrypt. Every protected request resolves active staff permissions from PostgreSQL using Prisma. React Hook Form manages form fields. TanStack Query is scoped to the signed-in workspace. The UI uses Tailwind CSS and shadcn/ui conventions.

For deployment, create a separate Neon demo database. Apply the checked-in migrations with its direct URL and seed once from a trusted shell. Import the GitHub repository in Vercel, use Node 24, set the runtime database URL and Auth.js variables, and run `npm run build`. Keep seed passwords and migration credentials out of the browser and the repository. Check readiness and the role flows on the deployed HTTPS origin before sharing it. No hosted environment has been verified yet.

## Credits and limitations

Codex contributed to the specifications, original hospital illustration, implementation and tests. The design adapts the supplied miro.com reference from [Open Design MD](https://opendesignmd.com/licenses/). The app uses Lucide icons and a locally served Noto Sans fallback through Fontsource. Roobert PRO is used if installed. The component setup uses Radix Slot and class-variance-authority. Auth.js uses its v5 beta release. This MVP currently has no self-service account creation, password reset or production access management.
