import { base44 } from "@/api/base44Client";
import { loadGiftCards, saveGiftCards } from "@/components/pos/GiftCardManager";
import { round2 } from "@/lib/payment";

export const VOID_REASONS = ["Customer changed mind", "Wrong order entered", "Duplicate ticket", "Food problem", "Manager comp", "Other"];

// Why a ticket can't be voided, or "" if it can.
export function voidBlocker(order) {
  if (!order) return "No ticket with that number.";
  if (order.status === "cancelled") return "This ticket was already voided.";
  if (order.status === "split") return `This check was split into other checks${order.split_into ? ` (starting at #${order.split_into})` : ""}. Void the new checks instead.`;
  if (order.status === "merged") return `This check was merged into #${order.merged_into}. Void that one instead.`;
  if ((order.refunded_total || 0) > 0) return "This ticket has refunds on it, so it can't be voided.";
  return "";
}

// Voids one ticket. The ticket stays in the records (marked voided) but no longer counts as a sale.
export async function voidTicket(order, { reason, voidedBy = "Manager" }) {
  const fresh = await base44.entities.Order.get(order.id);
  const blocker = voidBlocker(fresh);
  if (blocker) throw new Error(blocker);

  let restored = 0;
  if (fresh.status === "completed" && (fresh.gift_card_amount || 0) > 0 && fresh.gift_card_id) {
    const cards = loadGiftCards();
    if (cards.some((c) => c.id === fresh.gift_card_id)) {
      restored = round2(fresh.gift_card_amount);
      saveGiftCards(cards.map((c) => (c.id === fresh.gift_card_id ? { ...c, remainingBalance: round2(c.remainingBalance + restored) } : c)));
    }
  }

  await base44.entities.Order.update(fresh.id, {
    status: "cancelled",
    voided: true,
    voided_at: new Date().toISOString(),
    voided_by: voidedBy,
    void_reason: reason,
    void_previous_status: fresh.status,
  });
  return { restored };
}
