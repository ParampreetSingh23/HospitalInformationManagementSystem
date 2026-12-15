# HIMS MVP specification

**Scope** — A single hospital, one facility time zone (Asia/Kolkata), INR, fictional records and simulated payments. The reviewer can complete the full journey with one Admin login and verify access restrictions with two additional accounts. This is an evaluation environment. No clinical use or real patient data.

[Design system](../design.md) · [API and database](contracts.md) · [Module tickets](tickets.md)

## Product decisions

The approved stack is Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, REST route handlers, PostgreSQL on Neon, Prisma, Auth.js, bcrypt, Zod, React Hook Form, TanStack Query, GitHub and Vercel. Local development can use PostgreSQL. Use one origin for the app and API.

The following are MVP defaults. Keep them documented for review.

- The Admin demo account can act across departments. Reception handles registration, booking, admissions and collection. A Doctor account is linked to one doctor profile. Nurse, Lab and separate Billing accounts are deferred.
- A doctor works in one department with weekly 30-minute slots. The demonstration permits early check-in for a visit scheduled later today. Seed at least one doctor with availability across the demo day. Support a seeded checked-in visit for after-hours testing.
- An admission requires an available bed. Create the admission, allocate its bed and open its bill in one transaction. A patient may have many historical stays and at most one current stay. A completed consultation can lead to admission. Direct admissions are also allowed.
- One itemised bill per admission. Consultation and bed fees are explicit line items. Seed editable sample rates. Staff enter bed days manually. No automatic fees, separate outpatient invoices, tax, discounts, refunds, insurance or payment processor in this version.
- No discharge override. Closing a stay requires a nonempty, fully paid bill, a completed discharge record and explicit confirmation. The bed becomes Available immediately.
- No patient deletion, bed transfers, clinical recommendations, automatic prescribing, messaging or file uploads. Keep prior encounters readable.

## Access rules

Enforce permissions in the server operation for every request. Navigation, links and dashboard data mirror the same scope. A restricted profile response must omit fields the requester cannot read.

| Capability | Admin | Reception | Doctor |
| --- | --- | --- | --- |
| Hospital metrics and financial totals | Yes | Yes | Assigned queue only, no financials |
| Register, search and edit demographics | Yes | Yes | Read assigned patients only |
| Manage doctors, availability, beds and rates | Yes | Read | Read own schedule |
| Book, confirm, check in and cancel | Yes | Yes | Read assigned visits |
| Read and complete consultation | Yes | Status only | Own visits |
| Admit and allocate a bed | Yes | Yes | Read assigned stays |
| View bill, add charges and take payments | Yes | Yes | No |
| Prepare discharge summary | Yes | Status only | Own current stays |
| Finalise discharge and release bed | Yes | No | No |

## Connected workflow

| Step | Interaction | Saved result and next action |
| --- | --- | --- |
| 1. Sign in | Enter seeded credentials. Show a generic failure on invalid login. | The role determines the landing page. Sign out ends the session and clears local query data. |
| 2. Find or register | Search by UHID, name or phone. Collect full name, date of birth, gender, phone, address, emergency contact name and phone. | Display the generated UHID. Allow profile edits and show appointments, admissions, bills and discharge history. Offer **Book appointment**. |
| 3. Book | Select department, active doctor, date and an open slot. Add a visit reason. | Show **Booked** in the queue. A stale slot returns a conflict and refreshes availability without clearing the patient. |
| 4. Consult | Confirm and check in. Open the visit, record symptoms, diagnosis, notes, advice and optional prescription rows. | Completing the visit saves the consultation and marks the appointment **Completed** together. Show **Admit patient** to authorised staff. |
| 5. Admit | Verify patient, department, doctor, admission time and reason. Select a bed by ward and room. | Show **Admitted**, the **Occupied** bed and **Open bill**. A conflict keeps the form intact and refreshes choices. |
| 6. Bill | Choose rate, category and quantity. Review line amounts, total, paid and balance. Confirm each payment with mode and optional reference. | A partial payment leaves the remainder visible. Reject overpayment. Refresh the bill and dashboard after each write. |
| 7. Prepare discharge | Enter discharge time, diagnosis, summary, advice and follow-up. Save the draft before leaving to collect payment. | Show the itemised final bill and balance. Keep the bed occupied. A positive balance prevents finalisation and links to the bill for authorised users. |
| 8. Close | At zero balance, confirm patient, admission, bed and final amount. | Mark **Discharged**, close the bill, release the bed and show the history entry. The stay leaves the current inpatient list. |

## Dashboard and lists

Calculate totals from saved records. Count today's appointments by local start date, excluding cancelled visits. Show occupied and available beds separately within one card. Include pending discharge in active admissions. Sum unpaid balances across open bills. Link to corresponding filtered lists.

The appointment report supports date, status, doctor and patient search. Inpatients support ward and admission status. Bills support payment status and patient search. Preserve active filters when returning from detail. Use sensible empty states, loading feedback and inline validation. Display dates like `15 Dec 2026, 14:30 IST` and amounts like `₹1,250.00`.

## Acceptance walkthrough

Use a newly registered fictional patient. Retain the UHID for all lookups. Refresh after each write to verify persistence. Use a second browser session for conflicts.

1. Book a slot and attempt to book the same doctor and time for a second patient. Expect one active booking. Check in and complete the first visit.
2. Admit the first patient to an available bed. Attempt a second admission to the same bed. Expect one active stay and one open bill for the successful request.
3. Add two bed days at ₹1,200 and one consultation at ₹600. Verify ₹3,000 total and ₹3,000 due. Pay ₹1,000 by cash. Verify **Partially paid** and ₹2,000 due.
4. Save a discharge draft. Verify the blocked action and a server rejection on direct finalisation. Reopen the draft and verify the bed remains occupied.
5. Pay the remaining ₹2,000 by simulated UPI. Confirm **Paid** and ₹0 due. Finalise discharge once. Verify the released bed, read-only history, updated dashboard and availability for a new patient.
6. With Reception, verify consultation completion and discharge finalisation are denied. With Doctor, verify another doctor's appointment and financial data are inaccessible. After logout, check private pages and APIs again.
