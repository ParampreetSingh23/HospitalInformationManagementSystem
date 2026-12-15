import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { failure, type Actor } from "@/lib/access";
import {
  filters,
  maxPaise,
  type Totals,
  type Rate,
  type BillRow,
  type ItemInput,
  type PaymentInput,
} from "./model";

export const billingStaff = ["ADMIN", "RECEPTION"] as const;
export const rateFields = {
  id: true,
  category: true,
  description: true,
  unitPaise: true,
  active: true,
} as const;
export function getRates(admin: boolean) {
  return db.rate.findMany({
    where: admin ? {} : { active: true },
    select: rateFields,
    orderBy: [{ category: "asc" }, { description: "asc" }],
  });
}
type Tx = Prisma.TransactionClient;
const source = Prisma.sql`FROM "Bill" b JOIN "BillSummary" s ON s."billId"=b.id
 JOIN "Admission" a ON a.id=b."admissionId" JOIN "Patient" p ON p.id=a."patientId"`;
const select = Prisma.sql`SELECT b.id,b.number,b."admissionId",b."createdAt",b."closedAt",a.number AS "admissionNumber",
 p.id AS "patientId",p."fullName",p.uhid,s."subtotalPaise",s."totalPaise",s."paidPaise",s."balancePaise",s.status ${source}`;
type Row = Omit<BillRow, "createdAt" | "closedAt"> & {
  createdAt: Date;
  closedAt: Date | null;
};
export async function listBills(params: URLSearchParams) {
  const { q, patientId, status, page, pageSize } = filters.parse(
    Object.fromEntries(params),
  );
  const where: Prisma.Sql[] = [Prisma.sql`TRUE`];
  if (patientId) where.push(Prisma.sql`p.id=${patientId}`);
  if (status)
    where.push(
      status === "OUTSTANDING"
        ? Prisma.sql`s."balancePaise">0`
        : Prisma.sql`s.status=${status}`,
    );
  if (q) {
    const term = "%" + q.replace(/[\\%_]/g, "\\$&") + "%";
    const number = q.replace(/^#/, "");
    where.push(
      Prisma.sql`(p."fullName" ILIKE ${term} OR p.uhid ILIKE ${term} OR b.number::text=${number})`,
    );
  }
  const clause = Prisma.join(where, " AND ");
  const [[{ total }], data] = await db.$transaction(
    [
      db.$queryRaw<
        { total: number }[]
      >`SELECT COUNT(*)::int AS total ${source} WHERE ${clause}`,
      db.$queryRaw<
        Row[]
      >`${select} WHERE ${clause} ORDER BY b.number DESC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    ],
    { isolationLevel: "RepeatableRead" },
  );
  return { data, meta: { total, page, pageSize } };
}
const staff = { select: { name: true } } as const;
const itemFields = {
  id: true,
  category: true,
  description: true,
  unitPaise: true,
  quantity: true,
  createdAt: true,
  recordedBy: staff,
} as const;
const paymentFields = {
  id: true,
  mode: true,
  reference: true,
  amountPaise: true,
  paidAt: true,
  recordedBy: staff,
} as const;

export async function getBill(id: string) {
  return db.$transaction(
    async (tx) => {
      const [row] = await tx.$queryRaw<Row[]>`${select} WHERE b.id=${id}`;
      if (!row) return null;
      const items = await tx.billItem.findMany({
        where: { billId: id },
        select: itemFields,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      });
      const payments = await tx.payment.findMany({
        where: { billId: id },
        select: paymentFields,
        orderBy: [{ paidAt: "asc" }, { id: "asc" }],
      });
      return { ...row, items, payments };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
export function missingBill() {
  return failure(404, "BILL_NOT_FOUND", "Bill not found.");
}
export async function billTotals(tx: Tx, id: string) {
  const [totals] = await tx.$queryRaw<
    Totals[]
  >`SELECT "subtotalPaise","totalPaise","paidPaise","balancePaise",status FROM "BillSummary" WHERE "billId"=${id}`;
  return totals;
}
const duplicate = () =>
  failure(
    409,
    "REQUEST_CONFLICT",
    "That request ID was already used with different details.",
  );
function created(data: unknown) {
  return Response.json(
    { data },
    { status: 201, headers: { "Cache-Control": "private, no-store" } },
  );
}
// Serialize writes on the same bill. Read committed gives each waiting request
// a fresh view of the balance once the previous writer commits.
export async function postEntry(
  actor: Actor,
  billId: string,
  input: ItemInput | PaymentInput,
) {
  return db.$transaction(
    async (tx) => {
      const [bill] = await tx.$queryRaw<
        { closedAt: Date | null }[]
      >`SELECT "closedAt" FROM "Bill" WHERE id=${billId} FOR UPDATE`;
      if (!bill) return missingBill();
      if (bill.closedAt)
        return failure(
          409,
          "STAY_CLOSED",
          "The stay is closed. This bill is read-only.",
        );
      const { requestId } = input;
      const where = { billId_requestId: { billId, requestId } };
      const recordedById = actor.id;
      if ("rateId" in input) {
        const { rateId, quantity, expectedUnitPaise } = input;
        const prior = await tx.billItem.findUnique({
          where,
          select: { ...itemFields, rateId: true, recordedById: true },
        });
        if (prior) {
          const { rateId: priorRate, recordedById: author, ...data } = prior;
          return priorRate === rateId &&
            author === recordedById &&
            quantity === prior.quantity &&
            (expectedUnitPaise === undefined ||
              prior.unitPaise === expectedUnitPaise)
            ? data
            : duplicate();
        }
        const [rate] = await tx.$queryRaw<
          Pick<Rate, "unitPaise" | "description" | "category">[]
        >`SELECT "unitPaise",description,category::text FROM "Rate" WHERE id=${rateId} AND active FOR SHARE`;
        if (
          !rate ||
          (expectedUnitPaise !== undefined &&
            rate.unitPaise !== expectedUnitPaise)
        )
          return failure(
            409,
            "RATE_CHANGED",
            "This rate has changed. Review the current price and try again.",
          );
        const totals = await billTotals(tx, billId);
        if (totals.totalPaise + quantity * rate.unitPaise > maxPaise)
          return failure(
            422,
            "BILL_LIMIT",
            "This charge exceeds the maximum bill amount.",
          );
        return created(
          await tx.billItem.create({
            data: {
              billId,
              rateId,
              quantity,
              requestId,
              recordedById,
              ...rate,
            },
            select: itemFields,
          }),
        );
      }
      const { amountPaise, mode, reference } = input;
      const prior = await tx.payment.findUnique({
        where,
        select: { ...paymentFields, recordedById: true },
      });
      if (prior) {
        const { recordedById: author, ...data } = prior;
        return author === recordedById &&
          amountPaise === prior.amountPaise &&
          mode === prior.mode &&
          (reference ?? null) === prior.reference
          ? data
          : duplicate();
      }
      const totals = await billTotals(tx, billId);
      if (!totals.totalPaise)
        return failure(
          409,
          "EMPTY_BILL",
          "Add a charge before recording a payment.",
        );
      if (amountPaise > totals.balancePaise)
        return failure(
          409,
          "OVERPAYMENT",
          "Payment exceeds the current balance. Review the amount due.",
        );
      return created(
        await tx.payment.create({
          data: {
            billId,
            requestId,
            amountPaise,
            mode,
            reference,
            recordedById,
          },
          select: paymentFields,
        }),
      );
    },
    { isolationLevel: "ReadCommitted" },
  );
}
