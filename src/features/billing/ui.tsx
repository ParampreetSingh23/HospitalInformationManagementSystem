import { money, statusNames, type Totals, type PaymentStatus } from "./model";
const styles = {
  NO_CHARGES: "bg-surface text-slate",
  UNPAID: "bg-[#ffc6c6] text-coral",
  PARTIALLY_PAID: "bg-cream text-[#746019]",
  PAID: "bg-teal text-[#187574]",
};
export function PaymentBadge({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={
        "inline-flex rounded-full px-3 py-1 text-[13px] font-semibold whitespace-nowrap " +
        styles[status]
      }
    >
      {statusNames[status]}
    </span>
  );
}
export function BillTotals({ bill }: { bill: Totals }) {
  return (
    <section className="grid gap-4 rounded-2xl border border-line p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-medium">Bill summary</h2>
        <PaymentBadge status={bill.status} />
      </div>
      <dl className="grid gap-3 text-sm tabular-nums">
        {Object.entries({
          Subtotal: bill.subtotalPaise,
          "Grand total": bill.totalPaise,
          Paid: bill.paidPaise,
        }).map(([label, amount]) => (
          <div key={label} className="flex flex-wrap justify-between gap-2">
            <dt className="text-slate">{label}</dt>
            <dd className="font-medium">{money(amount)}</dd>
          </div>
        ))}
        <div
          className={
            "rounded-xl p-4 " +
            (bill.balancePaise
              ? "bg-cream"
              : bill.totalPaise
                ? "bg-teal"
                : "bg-surface")
          }
        >
          <dt>Outstanding balance</dt>
          <dd className="mt-1 text-[26px] font-medium tracking-tight wrap-anywhere">
            {money(bill.balancePaise)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
