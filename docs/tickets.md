# Delivery tickets

Each module groups related tickets into one handoff. The developer runs the checks, reports the result and pauses. The repository owner reviews and commits. Check a ticket only when its acceptance condition passes. See the [product spec](spec.md), [data and API contracts](contracts.md) and [design system](../design.md).

## M1 • Foundation and authentication

- [x] H01 — Record the design, access matrix, data rules, API contract and reviewer scenario.
- [x] H02 — Bootstrap Next.js, typed configuration, PostgreSQL, migration and repeatable seed. Seed three fictional staff accounts with hashed passwords from environment variables.
- [x] H03 — Implement login, logout, a protected workspace, session permissions, a private profile endpoint and readiness check. Verify a denied role receives 403 through the API.
- [x] H04 — Test login errors, all three accounts, sign-out and mobile layout. Run lint, type check and production build. Document local startup.

## M2 • Patient records

- [x] H05 — Add Patient with sequence-backed UHID and required contact fields. Test duplicate names and concurrent registrations.
- [x] H06 — Build search, create, detail and edit flows. Confirm saved changes after reload. Show empty history sections until encounters exist.
- [x] H07 — Enforce record scope on reads and writes. Verify Doctors cannot create records and Reception cannot read notes.

## M3 • Doctors and scheduling

- [x] H08 — Add doctor directory, department, speciality, weekly availability and seeded demo slots. Validate inactive doctors and overlapping hours.
- [x] H09 — Book from the patient profile and display a date, doctor and status-filtered queue. Race two requests for one slot and verify one 409.
- [x] H10 — Add confirmation, check-in and cancellation. Test invalid transitions, cancelled slot reuse and assigned Doctor scope.

## M4 • Consultation

- [x] H11 — Open a checked-in appointment. Validate symptoms, diagnosis, notes, advice and repeatable prescription rows.
- [x] H12 — Save and complete atomically. Verify duplicate submissions, denied access and patient history. Carry patient and doctor into admission.

## M5 • Inpatients and beds

- [x] H13 — Seed wards, rooms and beds. Implement status filters and operational changes with an occupied-bed guard.
- [x] H14 — Claim a bed, create the stay and open its bill together. Test concurrent claims, duplicate stays and rollback.
- [x] H15 — Show current inpatients, bed details and profile history. Verify status updates after refresh.

## M6 • Billing and payments

- [x] H16 — Add configurable rates and itemised charges. Verify rate changes preserve prior unit prices.
- [x] H17 — Record payments with mode, reference and retry protection. Test exact amounts, duplicate submissions and concurrent overpayment.
- [x] H18 — Display searchable bills, status, ledger and outstanding totals. Verify the ₹3,000 example from the spec.

## M7 • Discharge

- [ ] H19 — Save a discharge draft with the final bill visible. Preserve it through payment and enforce scope on clinical fields.
- [ ] H20 — Block empty and unpaid bills on the server. Finalise once, close the bill, release the bed and show history. Verify stale retries cannot release a reassigned bed.

## M8 • Dashboard and submission

- [ ] H21 — Connect the five dashboard summaries, filtered report and role-specific landing pages. Verify IST day boundaries and totals against stored records.
- [ ] H22 — Run the full scenario and negative tests on desktop and mobile. Check keyboard, focus, contrast, validation, loading and empty states.
- [ ] H23 — Prepare Neon migrations, demo-only seed, Vercel configuration and deployment. Verify public sign-in, protected APIs, persistence and the full scenario from a clean browser.
- [ ] H24 — Finish README, tested endpoint list, screenshots and submission draft. Disclose AI and external components. Supply role credentials privately. Leave recruiter delivery to the candidate.
