import { format } from "date-fns";
import business, { receiptHeaderHtml } from "@/config/business";
import { printHtml } from "@/lib/printHtml";
import { computeCheck, NON_CASH_FEE } from "@/lib/payment";
import { base44 } from "@/api/base44Client";

// Printed on every receipt as "Terminal#". Change it if you want a different number.
const TERMINAL_NUMBER = business.terminalNumber;
// "Total (Non-cash)" = the cash total plus NON_CASH_FEE (set in lib/payment.js) of the cash total.

const money = (n) => (n || 0).toFixed(2);
const esc = (s) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Receipt in the style of the old Thai Place register: "*** ORDER n ***" banner, then
// Server / Printed lines, QTY ITEM ... SUB, and Subtotal / Tax / Total / Paid / Due.
// Text size follows "fontScale" in Documents\\ThaiPlacePrintSettings.json.
export function buildCheckHtml(order) {
  const items = order.items || [];
  const when = order.created_date ? new Date(order.created_date) : new Date();
  const isTakeout = order.order_type === "takeout";
  const up = (v) => esc(v).toUpperCase();

  const itemsHtml = items
    .map((item) => {
      const mods = [item.protein, item.option, item.spice_level, ...(item.extras || [])].filter(Boolean);
      return `
        <div class="item">
          <div class="ln"><span class="q">${esc(item.quantity)}</span><span class="nm">${esc(item.name)}</span><span class="pr">${money(item.total_price)}</span></div>
          ${mods.map((m) => `<div class="mod">** ${up(m)}*</div>`).join("")}
        </div>`;
    })
    .join("");

  const isPaid = order.status === "completed";
  // Discount chosen on the order screen but not paid yet: show it on the check
  const pd = !isPaid && !order.discount_amount && order.pending_discount ? computeCheck(order, { discount: order.pending_discount, gratuity: order.gratuity }) : null;
  const total = pd ? pd.total : order.total || 0;
  // Gratuity: the saved amount once paid, or the one picked on the order screen
  const grat = isPaid
    ? order.gratuity_amount || 0
    : pd ? pd.gratuityAmount : order.gratuity ? computeCheck(order, { gratuity: order.gratuity }).gratuityAmount : 0;
  // Cash total: after the gift card (taken off the subtotal before tax), after tax, plus any tip.
  // Non-cash total: the cash total plus NON_CASH_FEE (3%).
  const itemCount = items.reduce((n, i) => n + (Number(i.quantity) || 0), 0);
  const cashTotal = Math.max(0, total - (order.gift_card_amount || 0) + grat);
  const paid = isPaid ? total + grat : 0;
  const due = Math.max(0, total + grat - paid);
  const tl = (l, v, cls = "") => `<div class="tl ${cls}"><span class="l">${l}</span><span class="v">${v}</span></div>`;


  return `<!DOCTYPE html><html><head><style>
    body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:0;line-height:1.25;font-weight:400;font-size:calc(15px * var(--s,1));}
    .c{text-align:center;}
    .brand{font-size:calc(15px * var(--s,1));font-weight:700;letter-spacing:.3px;white-space:nowrap;}
    .small{font-size:calc(11.7px * var(--s,1));font-weight:400;line-height:1.55;margin-top:4px;}
    .banner{font-size:calc(13px * var(--s,1));font-weight:700;margin-top:10px;}
    hr{border:0;border-top:1px solid #000;margin:7px 0;}
    .info{margin-bottom:18px;}
    .info div{margin:0;line-height:1.12;font-size:calc(14.9px * var(--s,1));font-weight:400;}
    .hdr{display:flex;justify-content:space-between;font-size:calc(12px * var(--s,1));font-weight:400;}
    .items{margin-top:10px;margin-bottom:0;}
    .ln{display:flex;gap:8px;align-items:flex-start;font-weight:400;font-size:calc(15.7px * var(--s,1));line-height:1.32;}
    .q{width:5mm;flex-shrink:0;}
    .nm{flex:1;}
    .pr{white-space:nowrap;text-align:right;}
    .mod{padding-left:calc(5mm + 8px);font-weight:400;font-size:calc(15.7px * var(--s,1));line-height:1.32;}
    .tl{display:flex;justify-content:flex-end;margin-top:1px;font-size:calc(12px * var(--s,1));line-height:1.45;}
    .tl .l{flex:1;text-align:right;}
    .tl .cnt{font-weight:700;white-space:nowrap;}
    .tl .v{width:11.5mm;text-align:right;white-space:nowrap;margin-left:3.5mm;}
    .tl.b{font-weight:700;}
    .rule{border-top:1px solid #000;margin:8px 0 2px;}
    .due{font-weight:700;font-size:calc(15.5px * var(--s,1));margin-top:3px;}
    .thanks{font-size:calc(11.4px * var(--s,1));font-weight:700;margin-top:10px;}
  </style></head><body class="rcpt">
    ${receiptHeaderHtml()}
    <div class="c banner">${isPaid ? "*** PAYMENT RECEIPT ***" : `*** ORDER ${esc(order.order_number)} ***`}</div>
    <hr />
    <div class="info">
      <div>*${isTakeout ? "TAKE OUT" : "DINE IN"}*${order.is_addon ? " ADD-ON" : ""}</div>
      <div>CHK#: ${esc(order.order_number)}</div>
      ${!isTakeout && order.table_number ? `<div>Table#: [${esc(order.check_label || order.table_number)}]</div>` : ""}
      ${order.guests ? `<div>Guests: ${esc(order.guests)}</div>` : ""}
      <div>Server: ${esc(order.server_name)}</div>
      <div>Printed: ${format(when, "M/d/yy, h:mm a")}</div>
    </div>
    <hr />
    <div class="hdr"><span>QTY ITEM</span><span>SUB</span></div>
    <hr style="margin-top:4px" />
    <div class="items">${itemsHtml}</div>
    <hr style="margin-bottom:2px" />
    <div class="tl"><span class="cnt">${itemCount} ${itemCount === 1 ? "ITEM" : "ITEMS"}</span><span class="l">Subtotal $</span><span class="v">${money(order.subtotal)}</span></div>
    ${order.discount_amount ? tl("Discount $", "-" + money(order.discount_amount)) : ""}
    ${pd && pd.discountAmount > 0 ? tl("Discount $", "-" + money(pd.discountAmount)) : ""}
    ${order.gift_card_amount ? tl("Gift card $", "-" + money(order.gift_card_amount)) : ""}
    ${tl("Tax $", money(pd ? pd.tax : order.tax))}
    ${grat > 0 ? tl("Tip (Gratuity) $", money(grat)) : ""}
    <div class="rule"></div>
    ${tl("Total (cash) $", money(cashTotal), "b")}
    ${tl("Total (Non-cash) $", money(cashTotal + Math.round(cashTotal * NON_CASH_FEE * 100) / 100), "b")}
    <div class="c thanks">Many Thanks For Your Support! Please Come Back Soon!</div>
    <div style="height:18mm"></div>
    <script>window.onload=function(){window.print();setTimeout(function(){window.close()},1000)}</script>
  </body></html>`;
}

// Prints each check on its own receipt, one after the other.
export async function printChecks(orders) {
  for (const order of orders) {
    await printHtml(buildCheckHtml(order));
  }
  markCheckPrinted(orders);
}

// ---- "was the check already printed?" (dine-in) ----
// When a dine-in check is printed for the guest, the order remembers the subtotal that was printed.
// Mark Paid then only prints a check if nothing was printed yet, or items changed since it was printed.
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export async function markCheckPrinted(orders) {
  for (const o of orders || []) {
    if (!o || !o.id || o.status !== "active") continue;
    try { await base44.entities.Order.update(o.id, { check_printed_subtotal: r2(o.subtotal) }); } catch (e) { /* ignore */ }
  }
}

export function checkAlreadyPrinted(o) {
  return !!o && o.order_type === "dine_in" && typeof o.check_printed_subtotal === "number" && Math.abs(o.check_printed_subtotal - r2(o.subtotal)) < 0.005;
}

// Used after a check is paid: always prints one copy.
export async function printAfterPaying(o) {
  await printHtml(buildCheckHtml(o));
  return true;
}
