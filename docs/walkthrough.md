# Patient journey on the live demo

[Open the app](https://hims-parampreet-demo.vercel.app) · [Download the screenshot walkthrough](https://hims-parampreet-demo.vercel.app/walkthrough.pdf)

These screenshots follow one fictional patient through the deployed app on 15 December 2026. Admin can complete the entire journey. All payments are simulated. Use fresh demo data to repeat the exercise.

## 1. Start on the hospital dashboard

Before registration, the hospital has eight patients, two occupied beds and ₹5,100 in outstanding bills. Select Register patient.

![Start on the hospital dashboard](walkthrough/00-dashboard.png)

## 2. Register a fictional patient

Saving Ananya Sen’s profile generates UHID H-100009. Book appointment carries that identifier into the scheduling form.

![Register a fictional patient](walkthrough/01-registered.png)

## 3. Book, confirm and check in

The 15:30 slot with Dr. Meera Rao appears in the queue. Filtering by UHID shows the checked-in visit and the action to start a consultation.

![Book, confirm and check in](walkthrough/02-checked-in.png)

## 4. Complete the consultation

Saving the notes, diagnosis, advice and sample prescription completes the appointment. The summary links directly to admission.

![Complete the consultation](walkthrough/03-consultation.png)

## 5. Select an available bed

In General ward, bed 101-A is occupied and 101-C is being cleaned. Select 101-B for this patient and confirm admission.

![Select an available bed](walkthrough/04-bed-selection.png)

## 6. Verify the admission

Admission IP-10003 now occupies bed 101-B. The same transaction opened bill #10003 and linked the stay to the completed consultation.

![Verify the admission](walkthrough/05-admitted.png)

## 7. Add charges and collect part payment

Two bed days at ₹1,200 plus a ₹600 consultation total ₹3,000. Recording ₹1,000 in simulated cash leaves ₹2,000 outstanding.

![Add charges and collect part payment](walkthrough/06-partial-payment.png)

## 8. Check that discharge is blocked

The saved draft survives a reload. Finalise discharge stays disabled with ₹2,000 due, and bed 101-B remains occupied.

![Check that discharge is blocked](walkthrough/07-blocked.png)

## 9. Settle the balance and discharge

Record the remaining ₹2,000 as a simulated UPI payment. After confirmation, the bill closes at ₹0 due and the stay is marked Discharged.

![Settle the balance and discharge](walkthrough/08-discharged.png)

## 10. Verify bed release

Bed 101-B is available again in room 101. The hospital’s occupied bed count, active admissions and outstanding dues return to their starting values.

![Verify bed release](walkthrough/09-bed-board.png)

## 11. Reopen the patient’s history

After signing out and back in, the Discharges tab for H-100009 still shows IP-10003, its attending doctor, bed and finalisation time.

![Reopen the patient’s history](walkthrough/10-history.png)
