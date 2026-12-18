import { useState } from "react";
import { format } from "date-fns";
import ScrollPane from "@/components/pos/ScrollPane";
import { totalWithGratuity, gratuityOf } from "@/lib/payment";

// Tickets list like the old register: filters + ID / TBL / SERVER / CREATED / CUSTOMER / TYPE / STATUS / TOTAL / DUE.
export function statusText(o) {
  if (o.voided) return "VOID";
  if (o.status === "active") return "OPEN";
  if (o.status === "completed") {
    if (o.payment_method === "comp") return "COMP (CLOSED)";
    if (o.payment_method === "gift_card") return `GIFT CARD${o.gift_card_number ? " " + o.gift_card_number : ""} (CLOSED)`;
    const gift = (o.gift_card_amount || 0) > 0 ? ` + GIFT CARD${o.gift_card_number ? " " + o.gift_card_number : ""}` : "";
    const how = o.payment_method === "cash" ? "CASH" : "NON-CASH";
    return (o.refunded_total || 0) > 0 ? `REFUNDED ${how}${gift} (CLOSED)` : `PAID ${how}${gift} (CLOSED)`;
  }
  if (o.status === "cancelled") return "CANCELLED";
  if (o.status === "split") return "SPLIT";
  if (o.status === "merged") return "MERGED";
  return String(o.status || "").toUpperCase();
}
const money = (n) => (Number(n) || 0).toFixed(2);
export function dueOf(o) { return o.status === "active" ? totalWithGratuity(o) : 0; }

export default function TicketsTable({ orders, selectedId, onSelect, empty = "No orders found" }) {
  const [pay, setPay] = useState("all");
  const [type, setType] = useState("all");
  const [openId, setOpenId] = useState(null); // inline details when no onSelect

  const shown = orders.filter((o) => {
    if (pay === "open" && o.status !== "active") return false;
    if (pay === "paid" && o.status !== "completed") return false;
    if (pay === "void" && !(o.voided || o.status === "cancelled")) return false;
    if (pay === "gift" && !((o.gift_card_amount || 0) > 0 && o.status === "completed")) return false;
    if (type === "takeout" && o.order_type !== "takeout") return false;
    if (type === "dine_in" && o.order_type === "takeout") return false;
    return true;
  });

  const btn = (on) =>
    `h-11 px-4 rounded-lg border-2 text-sm font-bold tracking-wide ${on ? "bg-slate-700 text-white border-slate-700" : "bg-white border-slate-300 hover:bg-slate-50"}`;
  const th = "px-2 py-2 text-left text-[11px] font-semibold text-slate-600 border-r border-slate-300 last:border-r-0 whitespace-nowrap";
  const td = "px-2 py-2.5 text-sm border-r border-slate-200 last:border-r-0 whitespace-nowrap";

  return (
    <div className="flex flex-col min-h-0 h-full">
      <div className="bg-slate-200/70 border-b border-border px-3 py-2.5 flex flex-wrap gap-x-5 gap-y-2 shrink-0">
        <div>
          <p className="text-[11px] font-semibold text-slate-600 mb-1 tracking-wide">FILTER BY PAYMENT STATUS</p>
          <div className="flex gap-2">
            {[["open", "OPEN"], ["paid", "PAID"], ["gift", "GIFT CARD"], ["void", "VOID"]].map(([k, l]) => (
              <button key={k} onClick={() => setPay(pay === k ? "all" : k)} className={`${btn(pay === k)} ${k === "gift" ? "w-28" : "w-24"}`}>{l}</button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-slate-600 mb-1 tracking-wide">FILTER BY ORDER TYPE</p>
          <div className="flex gap-2">
            {[["all", "ALL"], ["dine_in", "DINE IN"], ["takeout", "TAKE OUT"]].map(([k, l]) => (
              <button key={k} onClick={() => setType(k)} className={btn(type === k)}>{l}</button>
            ))}
          </div>
        </div>
        <p className="self-end text-xs text-slate-600 ml-auto">Showing {shown.length} of {orders.length}</p>
      </div>

      <ScrollPane className="flex-1 min-h-0">
        {shown.length === 0 ? (
          <p className="text-center py-16 text-muted-foreground">{empty}</p>
        ) : (
          <table className="w-full border-collapse">
            <thead className="sticky top-0 bg-slate-200 z-10">
              <tr className="border-b border-slate-300">
                <th className={th}>ID</th><th className={th}>TBL</th><th className={th}>SERVER</th>
                <th className={th}>CREATED</th><th className={th}>CUSTOMER</th><th className={th}>TYPE</th>
                <th className={th}>STATUS</th><th className={`${th} text-right`}>TOTAL</th><th className={`${th} text-right`}>DUE</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((o) => {
                const sel = (selectedId ?? openId) === o.id;
                return [
                  <tr key={o.id}
                    onClick={() => (onSelect ? onSelect(o) : setOpenId(sel ? null : o.id))}
                    className={`border-b border-slate-200 cursor-pointer ${sel ? "bg-primary/15" : "hover:bg-slate-100"}`}>
                    <td className={`${td} font-bold`}>{o.order_number}</td>
                    <td className={td}>{o.order_type !== "takeout" && o.table_number ? `[${o.table_number}${o.check_label ? o.check_label : ""}]` : ""}</td>
                    <td className={td}>{o.server_name}</td>
                    <td className={td}>{o.created_date ? format(new Date(o.created_date), "MMM dd, h:mm a") : ""}</td>
                    <td className={td}>{o.customer_name || "Guest"}</td>
                    <td className={td}>{o.order_type === "takeout" ? "TAKE OUT" : "DINE IN"}</td>
                    <td className={`${td} font-medium`}>{statusText(o)}</td>
                    <td className={`${td} text-right tabular-nums`}>{money(totalWithGratuity(o))}</td>
                    <td className={`${td} text-right tabular-nums`}>{money(dueOf(o))}</td>
                  </tr>,
                  !onSelect && sel && (
                    <tr key={o.id + "d"} className="bg-slate-50 border-b border-slate-200">
                      <td colSpan={9} className="px-4 py-2 text-sm">
                        {(o.items || []).map((i, n) => (
                          <div key={n} className="flex justify-between">
                            <span>{i.quantity}x {i.name}{i.protein ? ` — ${i.protein}` : ""}{i.option ? ` (${i.option})` : ""}{i.spice_level ? ` · ${i.spice_level}` : ""}</span>
                            <span className="tabular-nums">${money(i.total_price)}</span>
                          </div>
                        ))}
                        <div className="text-xs text-muted-foreground mt-1">
                          Guests: {o.guests ?? "-"}{(o.discount_amount || 0) > 0 ? ` · Discount $${money(o.discount_amount)}` : ""}{gratuityOf(o) > 0 ? ` · Tip (gratuity) $${money(gratuityOf(o))}` : ""}{(o.refunded_total || 0) > 0 ? ` · Refunded $${money(o.refunded_total)}` : ""}
                        </div>
                      </td>
                    </tr>
                  ),
                ];
              })}
            </tbody>
          </table>
        )}
      </ScrollPane>
    </div>
  );
}
