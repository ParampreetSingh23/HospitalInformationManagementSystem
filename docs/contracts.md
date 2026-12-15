# API and persistence contracts

**Status** — Implemented through M8. See the [delivery tickets](tickets.md) and [live walkthrough](walkthrough.md). The [product specification](spec.md) defines role permissions, defaults and the acceptance scenario.

## Boundaries

Next.js route handlers authenticate the session, check the active database user, parse input with shared Zod schemas and call an operation with the authenticated actor. The operation checks role and record scope before reading or writing through Prisma. Server-rendered pages use the same operations. TanStack Query refreshes affected lists, details and dashboard totals after mutations. Never trust a role, total, status or patient relationship supplied by the browser.

Use Auth.js credentials with bcrypt password hashes and an environment-provided signing secret. Use same-origin requests, secure cookies on HTTPS and origin validation on cookie-authenticated writes. Keep private responses out of shared caches. Seed account passwords from local or deployment environment variables. Exclude secrets, password hashes, clinical notes and session values from responses where unrelated, logs and repository files. Return explicitly selected fields.

## REST surface

Paths are relative to `/api`. Identifiers in braces are route parameters. Use ISO 8601 timestamps with offsets for instants. Date-only fields and calendar filters use `YYYY-MM-DD` in the hospital time zone. Money fields use integer paise. Lists accept a positive page and page size capped at 100.

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST | `/auth/[...nextauth]` | Auth.js sign-in, session and sign-out handlers |
| GET | `/me` | Current active staff profile, available in M1 |
| GET | `/staff` | Active staff directory for Admin, available in M1 |
| GET | `/health` | Public readiness flag only, return 503 when storage is unavailable |
| GET | `/dashboard` | Role-scoped counts and queue |
| GET, POST | `/patients` | Search with q, or register and return UHID |
| GET, PATCH | `/patients/{id}` | Profile with permitted histories, or update demographics |
| GET, POST | `/doctors` | Filter by department, or create a profile |
| GET, PATCH | `/doctors/{id}` | Read or edit availability, speciality and active state |
| GET | `/doctors/{id}/slots?date=YYYY-MM-DD` | Return bookable slot starts |
| GET, POST | `/appointments` | Filter by date, status, doctorId and q, or book a slot |
| GET, PATCH | `/appointments/{id}` | Read visit or request a permitted status change |
| GET, POST | `/appointments/{id}/consultation` | Read or complete a consultation with prescription items |
| GET, POST | `/wards` | List wards with rooms or create a ward with rooms |
| GET, POST | `/beds` | List by wardId and status, or add a bed to a room |
| PATCH | `/beds/{id}` | Change operational state of an unoccupied bed |
| GET, POST | `/admissions` | Filter by wardId, status and q, or admit with bedId |
| GET | `/admissions/{id}` | Current or historical stay with role-appropriate detail |
| GET, POST | `/rates` | List or add sample charge rates |
| PATCH | `/rates/{id}` | Change a rate for future lines or deactivate it |
| GET | `/bills` | Filter by payment status and q |
| GET | `/bills/{id}` | Itemised totals, balance and payment ledger |
| POST | `/bills/{id}/items` | Add a line from rateId and positive integer quantity |
| POST | `/bills/{id}/payments` | Record amountPaise, mode and optional reference |
| GET, PUT | `/admissions/{id}/discharge` | Read summary or save one draft |
| POST | `/admissions/{id}/discharge/finalize` | Validate, close stay and release bed atomically |

Successful reads and updates return 200 with `{ "data": … }`. Creates return 201. Add `meta` with page, pageSize and total to paginated responses. Auth.js owns its protocol. For application errors use a stable code, a readable message and optional field errors. Example for a concurrent bed claim follows.

```json
{
  "error": {
    "code": "BED_UNAVAILABLE",
    "message": "This bed is no longer available. Select another bed."
  }
}
```

Use 400 for malformed JSON, 401 for unauthenticated requests, 403 for role denial, 404 for missing or out-of-scope records, 409 for conflicts, 422 for invalid fields and a generic 500 for unexpected failures. Key conflicts include `SLOT_TAKEN`, `ACTIVE_ADMISSION`, `BED_UNAVAILABLE`, `OVERPAYMENT`, `EMPTY_BILL`, `BALANCE_DUE` and `STAY_CLOSED`.

## PostgreSQL model

Use stable generated primary keys, foreign keys and creation timestamps. Preserve records by deactivating resources with history. Store service instants as timestamptz, birthdays as dates and weekly availability in local wall time. Validate trimmed text, dates, IDs, phone fields and integer bounds on the server and client.

| Entity | Relationships and constraints |
| --- | --- |
| User | Unique normalised email, name, passwordHash, active, role, optional unique doctorId required for Doctor |
| Patient | Unique sequence-backed UHID, fullName, dateOfBirth, gender, phone, address, emergencyName, emergencyPhone. Index name and phone. Shared phones are allowed. |
| Doctor, Availability | Department, speciality, active and weekly intervals by weekday. Validate non-overlap, start before end and half-hour alignment. |
| Appointment | Patient, doctor, department snapshot, startsAt, reason, status. Unique doctor and start for all rows except Cancelled. |
| Consultation, PrescriptionItem | Unique appointmentId. Derive patient and doctor through the appointment. Persist diagnosis, symptoms, notes, advice and ordered rows with medicine, dose, frequency and duration. |
| Ward, Room, Bed | Unique ward name, room number within ward and bed number within room. Store bed type and operational status. |
| Admission | Patient, attending doctor, department snapshot, optional unique consultationId for the same patient, bed, admittedAt, reason and status. Enforce unique active bed and active patient with partial indexes. |
| Rate, Bill, BillItem | Rate has category, description, unit price and active flag. Bill has unique admissionId and closedAt. Items snapshot description, category and unit price, plus quantity. Derive patient through admission. |
| Payment | Bill, amountPaise, mode, paidAt, optional reference and recordedBy. Allow Cash, Card, UPI and Bank transfer. |
| Discharge | Unique admissionId, dischargeAt, diagnosis, summary, advice, followUp, preparedBy, finalizedBy and finalizedAt. A null finalizedAt denotes a draft. |

## Transitions and contention

1. **Booking** — Validate active doctor, department, future slot and schedule on every booking. Use a PostgreSQL partial unique index in a checked-in migration. Allow Booked → Confirmed → Checked-in → Completed. Allow cancellation before check-in. Only consultation creation may set Completed. Lock the appointment and persist all visit data in that transaction.
2. **Bed claim** — In one transaction conditionally update the selected bed from Available to Occupied, insert the admission and create its empty bill. Exactly one row must change. Roll back every step on failure. Partial unique indexes include both Admitted and Discharge pending. Manual updates may only transition between Available, Cleaning and Maintenance.
3. **Billing** — Lock the bill before charges and payments. Require an open bill. Support Consultation, Room/bed, Procedure, Lab, Pharmacy and Other. Calculate line amounts as quantity × unit price. Sum lines and payments separately to avoid double counting. Total equals subtotal. Balance equals total minus paid. An empty bill displays “No charges”. Otherwise derive Unpaid, Partially paid or Paid. Reject zero, negative and excessive payments. Store a unique request ID per bill for each item and payment. An identical retry returns the saved result. Reject reuse with different inputs.
4. **Discharge** — Saving the draft moves Admitted to Discharge pending. Keep the bed occupied and bill open. Reject discharge times before admission or in the future. Finalisation locks the admission and bill, rechecks the draft, nonempty charges and zero balance, then marks the discharge final, closes the bill, marks the admission Discharged and releases its bed in one transaction. Repeated finalisation must never release a bed occupied by a later stay. Reject all subsequent writes to the closed encounter.

## Patient endpoints delivered in M2

Use the authenticated browser session. Mutations need a matching Origin and JSON body. The item route uses the returned internal `id`. Search by the human-readable `uhid` using `GET /api/patients?q=H-100001`. The directory also supports partial case-insensitive names, phone digits, gender and pagination. Page numbering starts at 1 and the default page size is 10. The list omits addresses and emergency contacts.

Example body for `POST /api/patients` with fictional values follows.

```json
{
  "fullName": "Ira Demo",
  "dateOfBirth": "1996-04-15",
  "gender": "FEMALE",
  "phone": "+12025550180",
  "address": "22 Sample Lane, Demo City",
  "emergencyName": "Neel Demo",
  "emergencyPhone": "+12025550181"
}
```

Allowed gender values are FEMALE, MALE, OTHER and UNDISCLOSED. Birth dates range from 1900 through today in India. Phone formatting is normalised to 7–15 digits with an optional leading plus. PostgreSQL generates a unique UHID for each new patient. The successful response contains `data` with the demographics, id, uhid, createdAt and updatedAt. Send a nonempty subset of the editable fields above to `PATCH /api/patients/{id}`. The UI sends the quoted updatedAt value in `If-Match`. A stale version returns 409 PATIENT_CHANGED. The API rejects edits to identifiers and other server-owned fields.

Admin and Reception can read and update demographics. Doctor reads require an assignment. A non-cancelled visit links a patient to the assigned doctor. A direct lookup outside the permitted scope returns 404. Doctor writes return 403. No clinical or financial information is included in M2 responses.

## Scheduling endpoints delivered in M3

Use India time for the calendar date. Database sessions use UTC. Date-time responses are ISO instants. The authenticated Doctor can read their own profile, open slots, visits and assigned patients. Reception can read all doctor profiles and manage bookings. Admin can additionally create and edit doctor profiles.

**Doctor hours.** Send name, department, speciality, optional active flag and an availability array to `POST /api/doctors`. Each interval has a weekday (Sunday 0 through Saturday 6), startMinute and endMinute (minutes from midnight, end exclusive). For example, `{"weekday":1,"startMinute":540,"endMinute":1020}` means Monday 09:00–17:00. Intervals must be aligned to 30 minutes and cannot overlap. PATCH accepts changed fields. An availability array replaces the entire weekly schedule. Existing bookings keep their department and time. Deactivation is blocked while a doctor has open visits.

**Booking.** Get a patient id from the directory and an active doctor from `GET /api/doctors?department=General%20Medicine`. Choose an instant returned by `GET /api/doctors/{id}/slots?date=YYYY-MM-DD`. Submit it as startsAt to `POST /api/appointments` alongside patientId, doctorId, department and reason. The API rechecks the working hours and availability. Two simultaneous requests for one slot produce one 201 and one 409 SLOT_TAKEN. Only cancellation releases the unique slot.

**Queue.** `GET /api/appointments` accepts date, doctorId, status, q (patient name or UHID), page and pageSize. The default date is today in India. Supplying patientId without a date returns that patient's visit history across dates. Results are paginated with 15 rows by default.

**Status.** Send `{"status":"CONFIRMED"}` to `PATCH /api/appointments/{id}` for a booked visit, then CHECKED_IN on the visit date. CANCELLED is valid from BOOKED or CONFIRMED. Invalid transitions return 409. The API rejects direct changes to COMPLETED. Doctors cannot use PATCH.

## Consultation endpoints delivered in M4

Both methods on `/api/appointments/{id}/consultation` require Admin or the Doctor assigned to that appointment. Reception receives 403. A different Doctor receives 404. The URL uses the appointment ID. The server derives the patient, doctor and recording staff account from database relationships and the authenticated session.

**POST** requires a checked-in appointment. Send the four required text fields and optionally an ordered array of up to 30 complete prescription items. The following values are fictional placeholders for testing.

```json
{
  "symptoms": "Example symptom history",
  "diagnosis": "Fictional assessment",
  "notes": "Reviewed the demo record.",
  "advice": "Follow-up noted for the sample case.",
  "prescription": [
    {
      "medicine": "Sample tablet A",
      "dose": "Demo dose",
      "frequency": "Demo schedule",
      "duration": "Sample course"
    }
  ]
}
```

A successful POST returns 201 with the persisted consultation. A conditional update changes CHECKED_IN to COMPLETED in the same transaction as the consultation and prescription inserts. PostgreSQL also enforces a unique consultation per appointment and an ordered position per prescription item. Duplicate submissions return 409 VISIT_COMPLETED. Other ineligible states return 409 NOT_CHECKED_IN. Invalid payloads return 422.

**GET** returns 200 and the saved clinical fields, ordered prescription, record ID, appointmentId, completedAt and recordedBy.name. Missing or inaccessible consultations return 404. There is no edit or delete operation for completed records.

The separate appointment detail endpoint returns a limited `admissionSource` object for Admin and Reception on a completed visit. It contains consultationId, patientId, doctorId and department. The admission module can use those identifiers without exposing clinical notes or prescriptions.

## M5 · Inpatients and bed inventory

Admin and Reception read wards and beds. Only Admin can create a ward with rooms, add a bed or update a bed’s operational state. Room numbers are unique within a ward, bed numbers within a room. Both are trimmed and stored in uppercase. The bed list includes the current admission ID and number for occupied beds.

| Request | Fields |
| --- | --- |
| POST /api/wards | name and rooms, an array of 1–50 unique room numbers |
| POST /api/beds | roomId, number and type |
| PATCH /api/beds/{id} | status of AVAILABLE, CLEANING or MAINTENANCE |
| GET /api/admissions | q for patient name or UHID, patientId, wardId, status, page and pageSize. Default status is CURRENT, or ALL with patientId. Also accepts ADMITTED, DISCHARGE_PENDING and DISCHARGED |
| POST /api/admissions | patientId, doctorId, department, bedId, admittedAt with time zone offset, reason and optional consultationId |

Admin and Reception can admit a patient. The selected doctor must be active in the submitted department. A linked consultation must belong to this patient, be complete and unused, and precede admission at minute precision. Direct admission omits consultationId. The form uses India time. The server rejects future times and dates before birth.

A successful request returns 201, the stay, occupied bed and empty bill in data, and the resource path in Location. A current admission for this patient, an unavailable bed or a concurrent allocation returns 409. A successful bed claim followed by a failed insert rolls back. The SQL migration includes partial unique indexes for current stays. Use the migrations when setting up a fresh database.

Doctor access is scoped to assigned stays. The stay detail endpoint omits the bill for Doctor and returns 404 outside that scope. A current assignment also grants access to that patient’s demographic profile. Admission never grants Reception access to clinical notes.

## M6 · Charges, payments and rate management

Admin and Reception have access to bills and active rates. Only Admin can see inactive rates, create rates or update them. Doctor receives 403 from billing APIs. All amounts use integer paise. The per-bill limit is 2,000,000,000 paise (₹2,00,00,000). Unit prices and payments must be positive and within this limit.

| Request | Input and behavior |
| --- | --- |
| GET /api/rates | Returns id, category, description, unitPaise and active |
| POST /api/rates | category, description (1–120 characters) and unitPaise. Categories are CONSULTATION, ROOM_BED, PROCEDURE, LAB, PHARMACY and OTHER |
| PATCH /api/rates/{id} | unitPaise and/or active. Existing charges retain their snapshot of category, description and price |
| GET /api/bills | Optional q (name, UHID or exact bill number), patientId, page, pageSize and status. Status accepts NO_CHARGES, UNPAID, PARTIALLY_PAID, PAID or OUTSTANDING for any positive balance |
| GET /api/bills/{id} | Bill, admission and patient identifiers, items, payments, status, subtotalPaise, totalPaise, paidPaise, balancePaise and closedAt |
| POST /api/bills/{id}/items | requestId (UUID), rateId, quantity (1–1,000) and optional expectedUnitPaise. The server reads the active price and rejects a stale quote with 409 RATE_CHANGED |
| POST /api/bills/{id}/payments | requestId (UUID), amountPaise, mode and optional reference (1–100 characters). Modes are CASH, CARD, UPI and BANK_TRANSFER |

Use a fresh UUID for each intended entry. Reuse the same UUID for a retry of the same entry. On an open bill, the first write returns 201. A matching retry by the same staff account returns the original entry with 200. A changed amount, quantity, rate, mode, reference or staff account for the same key returns 409 REQUEST_CONFLICT. Keys are scoped to the bill and entry type.

The PostgreSQL BillSummary view aggregates item and payment rows separately. Total equals subtotal and outstanding equals total less payments. Transactions lock the bill row before checking the balance and inserting a line. Invalid input returns 422. Empty bills, overpayments and closed bills return 409 with EMPTY_BILL, OVERPAYMENT or STAY_CLOSED. Use the SQL migrations to provision the view and database constraints.

## M7 · Discharge

`GET /api/admissions/{id}/discharge` returns the stay and a nullable discharge record for Admin and the assigned Doctor. Only Admin receives the bill ID here. Reception uses the admission status and billing endpoints without access to the clinical narrative. Out-of-scope stays return 404. A forbidden role receives 403.

`PUT /api/admissions/{id}/discharge` saves a draft and changes the admission to DISCHARGE_PENDING. Send version 0 for a new draft, then use the version returned by the last read or save when editing. The server checks the admission timestamp and current time. Required text is trimmed and limited to 500 characters for diagnosis, 3,000 for summary, 1,500 for advice and 500 for followUp.

```json
{
  "version": 0,
  "dischargeAt": "2026-12-15T12:30:00+05:30",
  "diagnosis": "Fictional observation visit",
  "summary": "Demo stay completed.",
  "advice": "Demo instructions recorded.",
  "followUp": "Demo review next week."
}
```

Replace the sample timestamp with one within the stay. A successful save returns the draft with the incremented version, staff name and update time. A draft retains its occupied bed and open bill.

`POST /api/admissions/{id}/discharge/finalize` requires Admin and the reviewed version and total, for example `{"version":1,"totalPaise":300000}`. The server locks the stay and bill and checks the stored draft and current ledger. The submitted total only detects stale confirmation. A successful request returns the final record with the timestamp and author. Closing the bill, marking the admission discharged, finalising the summary and returning the bed to AVAILABLE commit together.

Invalid fields and times return 422. Conflicts return 409 with DRAFT_REQUIRED, DRAFT_CHANGED, EMPTY_BILL, BALANCE_DUE, BILL_CHANGED, BILL_UNAVAILABLE, BED_CONFLICT or STAY_CLOSED. A stale retry stops at the locked discharged stay before attempting any bed change.

## M8 · Dashboard and reports

`GET /api/dashboard` requires an active session. The server reads counts and lists in a single PostgreSQL repeatable-read transaction. The result is wrapped in `data`. Anonymous requests return 401.

- `date` uses Asia/Kolkata. The day starts at 00:00 IST inclusive and ends at the next midnight exclusive. For example, 15 December starts at 18:30 UTC on 14 December.
- `appointments` excludes cancelled bookings. `checkedIn` and `completed` count their respective statuses. `queue` returns up to six booked, confirmed or checked-in visits for the day in ascending start order.
- `admissions` includes all current stays, including the `pendingDischarge` subset.
- Admin and Reception get `scope: "hospital"`, `patients`, `occupied`, `available`, `wards` and `pendingPaise`. The latter sums outstanding balances on open bills. Each ward includes its total inventory. Beds undergoing cleaning or maintenance contribute only to that total.
- Doctor gets `scope: "assigned"`. All encounter counts and lists use the assigned doctor ID. The response includes up to five current `stays` ordered by descending admission number. Hospital patient totals, financial fields and ward inventory are omitted.

To reproduce the appointment total, query `GET /api/appointments?date=YYYY-MM-DD&status=NON_CANCELLED` with the returned date. To inspect open balances, use `GET /api/bills?status=OUTSTANDING` as Admin or Reception. Add `q` to search by patient name, UHID or bill number.
