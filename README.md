# HIMS

A hospital information management demo built for a single fictional facility. Use demo records only. This application is for evaluation and has no clinical use.

**Current milestone · M7** — The local workflow covers authentication, registration, doctor profiles, booking, check-in, completed consultations, admissions, bed allocation, itemised billing, payments and discharge. Dashboard reporting and deployment are tracked in the [module tickets](docs/tickets.md).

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

Use at least 12 characters and at most 72 bytes per demo password. Share the seeded passwords privately with reviewers. The seed creates three fictional staff accounts, four doctor profiles, eight sample patients, a sample queue for the seed date, three wards, 15 beds, eight rates and two example stays with bills. Rerunning it updates the demo password hashes and preserves existing patient edits, visits, stays, bed status changes, edited rates and ledger entries.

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
4. Sign in as Doctor. The list shows patients with a non-cancelled appointment or a current admission assigned to Dr. Meera Rao. Other patients are inaccessible. The Visits and Admissions tabs show the assigned history.

![Patient directory with fictional records](docs/screenshots/patients.png)

## Book and check in a patient

1. As Admin, open [Doctors](http://127.0.0.1:3180/doctors) to manage profiles and weekly hours. Adding a profile does not provision login credentials. The seeded Doctor account belongs to Dr. Meera Rao.
2. As Admin or Reception, select **Book appointment** on the patient profile. Select a department, doctor, future time and reason for the visit. Dr. Rao has all-day availability for demonstration. Each slot lasts 30 minutes.
3. In [Appointments](http://127.0.0.1:3180/appointments), choose **Confirm**, then **Check in**. Check-in is available on the appointment date in India. The seeded queue includes a checked-in visit on the seed date for after-hours review.
4. Try cancelling a different booked or confirmed visit. Its history remains in the patient profile, and a future slot becomes bookable again.

[Booking screenshot](docs/screenshots/booking.png) · [Queue screenshot](docs/screenshots/appointments.png)

## Complete a consultation

1. Sign in as Admin or the assigned Doctor. Open a checked-in appointment from the queue or the patient's **Visits** tab. The seed includes a [checked-in visit](http://127.0.0.1:3180/appointments/demo-visit-2/consultation) and a separate [completed example](http://127.0.0.1:3180/appointments/demo-completed-visit/consultation).
2. Choose **Start consultation** from the list. Enter fictional symptoms, diagnosis, visit notes and advice. Add prescription rows if needed. Each row needs medicine, dose, frequency and duration.
3. Choose **Complete visit**. Verify the patient and UHID before selecting **Save and complete**. The summary is read-only. Unsaved drafts are held only in the current form.
4. Reload and open **Patient history** to verify the completed record. Reception sees the visit status and scheduling data. Only Admin and the assigned Doctor can open the clinical summary.

[Consultation form](docs/screenshots/consultation.png) · [Completed summary](docs/screenshots/consultation-summary.png)

## Admit a patient and allocate a bed

1. As Admin, select **Admit patient** on a completed consultation. Reception can start from a completed appointment. The form carries over the patient and attending doctor. For direct admission, start from [Inpatients](http://127.0.0.1:3180/admissions) or a patient’s **Admissions** tab.
2. Verify the attending doctor, department and admission time in India. Enter a fictional reason. Select a ward and available bed, then confirm. If another user claimed it first, choose another bed without retyping the reason.
3. Reload the stay. Verify its IP number, occupied bed and open bill number. Find the same record in **Patient history**. Each admission opens an empty bill. Select **View bill** to add charges.
4. Open the [bed board](http://127.0.0.1:3180/admissions/beds). Filter by ward or bed status. Admin can create a ward with rooms, add beds and mark unoccupied beds as Available, Cleaning or Maintenance. An occupied bed stays reserved until discharge.
5. Sign in as Doctor to see assigned stays. The bed board, admission form and billing details are restricted to Admin and Reception.

[Inpatient list](docs/screenshots/inpatients.png) · [Bed selection](docs/screenshots/bed-selection.png) · [Mobile stay details](docs/screenshots/stay-mobile.png)

## Bill and collect a simulated payment

1. Sign in as Reception or Admin. From a new admission, choose **View bill**. A fresh bill has no charges. Bed days and consultations are added explicitly.
2. Choose **Standard bed · per day**, set **Days** to 2 and confirm the charge. Add one **Doctor consultation**. With the seeded rates, the two lines total ₹2,400.00 + ₹600.00 = ₹3,000.00.
3. Enter 1000, choose Cash and confirm **Record payment**. Verify **Partially paid** and ₹2,000.00 outstanding. Reload to check persistence. The [partially paid example](http://127.0.0.1:3180/bills?status=PARTIALLY_PAID) starts at this step on a fresh seed.
4. Choose **Use full balance**, select UPI and confirm. Verify **Paid**, ₹0.00 outstanding and both entries in the payment history. Return to the admission or open the patient’s **Billing** tab.
5. Search [Billing](http://127.0.0.1:3180/bills) by name, UHID or bill number. Filter by payment status. Admin can [manage rates](http://127.0.0.1:3180/bills/rates) without changing saved charges. Doctor accounts have no billing access.

All amounts are INR, stored in integer paise. The demo supports Cash, Card, UPI and Bank transfer as labels only. Never enter real account or card data. This version has no automatic charges, taxes, discounts, refunds or edits to posted entries.

[Bill and payment history](docs/screenshots/bill.png) · [Mobile bill list](docs/screenshots/billing-mobile.png) · [Rate management](docs/screenshots/rates.png)

## Discharge and release the bed

1. As Admin, open an [inpatient stay](http://127.0.0.1:3180/admissions) with a partial payment. Choose **Prepare discharge**. Enter a time between admission and now (IST), a fictional diagnosis, summary, advice and follow-up. Choose **Save discharge draft**.
2. Check that the stay is **Discharge pending**, the bed is still occupied and **Finalise discharge** is disabled. Empty bills require a charge. Unpaid bills show the remaining balance. There is no override.
3. Choose **Record payment** and settle the balance. Choose **Return to discharge** to review the saved draft and itemised final bill. When another staff member takes the payment, use **Refresh** on the bill panel.
4. Choose **Finalise discharge** and verify the patient, UHID, stay, bed and total. Confirm once. Open **Bed board** to verify the bed is available, then check **Discharges** on the patient profile. The summary and bill are read-only.
5. The assigned Doctor can draft or review the clinical summary without access to billing. Reception can see the admission status and collect payment. Only Admin can finalise.

[Blocked discharge](docs/screenshots/discharge-blocked.png) · [Completed discharge](docs/screenshots/discharge-complete.png)

## Verification

```sh
npm run lint
npm run typecheck
npm run build
npx playwright install chromium --only-shell
npm run test:e2e
```

The Playwright suite starts the production build on port 3194. Use a seeded test database with matching local passwords. To isolate the tests, export `DATABASE_URL` and `DIRECT_URL` for a separate database in your test shell and run `npm run db:deploy` and `npm run db:seed` there before testing. Tests create temporary patients and remove only rows tagged with their unique test marker. PostgreSQL sequences may contain gaps. Coverage includes authentication, mobile registration, edits after refresh, four simultaneous registrations, search, pagination, stale edits, HTTP permissions, appointment collisions, consultation completion, concurrent bed allocation rollback after a failed admission, exact payment totals, duplicate request handling, concurrent payments, rate changes, discharge permissions, balance checks, finalisation races and bed reuse.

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
| GET and POST /api/doctors | Scoped directory, Admin creation |
| GET and PATCH /api/doctors/{id} | Scoped profile, Admin updates |
| GET /api/doctors/{id}/slots?date=YYYY-MM-DD | Open slots on the specified IST date |
| GET and POST /api/appointments | Scoped queue, Admin and Reception booking |
| GET and PATCH /api/appointments/{id} | Scoped visit, Admin and Reception status changes |
| GET and POST /api/appointments/{id}/consultation | Read a completed summary or complete a checked-in visit as Admin or assigned Doctor |
| GET and POST /api/wards | Admin and Reception list wards with rooms. Admin creates wards |
| GET and POST /api/beds | Admin and Reception filter by wardId and status. Admin adds beds |
| PATCH /api/beds/{id} | Admin updates availability, cleaning or maintenance for an unoccupied bed |
| GET and POST /api/admissions | Scoped inpatient search. Admin and Reception admit and reserve a bed |
| GET /api/admissions/{id} | Scoped stay. Doctor responses omit the bill |
| GET and POST /api/rates | Admin and Reception read rates. Admin creates rates |
| PATCH /api/rates/{id} | Admin updates price or active status |
| GET /api/bills | Admin and Reception search by q, patientId, status, page and pageSize |
| GET /api/bills/{id} | Admin and Reception read charges, payments and totals |
| POST /api/bills/{id}/items | Admin and Reception add a charge |
| POST /api/bills/{id}/payments | Admin and Reception record a simulated payment |
| GET and PUT /api/admissions/{id}/discharge | Admin or assigned Doctor reads the summary or saves a draft |
| POST /api/admissions/{id}/discharge/finalize | Admin confirms a paid stay and releases its bed |

## Architecture and deployment plan

Next.js App Router and TypeScript serve the interface and REST API from one origin. Shared Zod schemas validate form inputs. Auth.js credentials use bcrypt. Every protected request resolves active staff permissions from PostgreSQL using Prisma. React Hook Form manages form fields. TanStack Query is scoped to the signed-in workspace. The UI uses Tailwind CSS and shadcn/ui conventions.

For deployment, create a separate Neon demo database. Apply the checked-in migrations with its direct URL and seed once from a trusted shell. Import the GitHub repository in Vercel, use Node 24, set the runtime database URL and Auth.js variables, and run `npm run build`. Keep seed passwords and migration credentials out of the browser and the repository. Check readiness and the role flows on the deployed HTTPS origin before sharing it. No hosted environment has been verified yet.

## Credits and limitations

Codex contributed to the specifications, original hospital illustration, implementation and tests. The design adapts the supplied miro.com reference from [Open Design MD](https://opendesignmd.com/licenses/). The app uses Lucide icons and a locally served Noto Sans fallback through Fontsource. Roobert PRO is used if installed. The component setup uses Radix Slot and class-variance-authority. Auth.js uses its v5 beta release. This MVP currently has no self-service account creation, password reset or production access management.
