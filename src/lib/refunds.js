import { base44 } from "@/api/base44Client";
import { round2 } from "@/lib/payment";

export function refundableAmount(order) {
  return round2((order.total || 0) - (order.refunded_total || 0));
}

// Records a refund on a paid order. (The money itself is handed back by hand.)
export async function applyRefund(order, { amount, method, reason, approvedBy, refundedBy }) {
  const fresh = await base44.entities.Order.get(order.id);
  if (!fresh || fresh.status !== "completed") throw new Error("Only paid orders can be refunded.");

  const max = refundableAmount(fresh);
  const amt = round2(amount);
  if (!(amt > 0)) throw new Error("Enter a refund amount.");
  if (amt > max + 0.004) throw new Error(`The most that can be refunded is $${max.toFixed(2)}.`);

  const taxPortion = fresh.total > 0 ? round2((amt * (fresh.tax || 0)) / fresh.total) : 0;
  const refund = {
    id: Math.random().toString(36).slice(2, 10),
    amount: amt,
    tax_portion: taxPortion,
    method,
    reason: reason || "",
    approved_by: approvedBy || "",
    refunded_by: refundedBy || "",
    refunded_at: new Date().toISOString(),
  };
  return base44.entities.Order.update(fresh.id, {
    refunds: [...(fresh.refunds || []), refund],
    refunded_total: round2((fresh.refunded_total || 0) + amt),
  });
}
