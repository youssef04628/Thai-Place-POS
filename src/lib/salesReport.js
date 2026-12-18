import { format } from "date-fns";
import { receiptHeaderHtml } from "@/config/business";
import { getBusinessDate, getBusinessDayDate } from "@/lib/businessDay";
import { payKind, nonCashFeeOf, NON_CASH_FEE } from "@/lib/payment";

const round2 = (n) => Math.round(n * 100) / 100;
const money = (n) => round2(n || 0).toFixed(2);
const esc = (s) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const sum = (arr, fn) => round2(arr.reduce((s, x) => s + (fn(x) || 0), 0));
const row = (label, value, big = false) =>
  `<div class="rw${big ? " big" : ""}"><span>${esc(label)}</span><span>${esc(value)}</span></div>`;
const heading = (title) => `<hr /><div class="head">${esc(title)}</div>`;

// Builds an end-of-day report as printable HTML.
// orders = today's orders, shift = the current shift (or null), giftCards = all saved gift cards.
export function buildSalesReport({ orders = [], shift = null, giftCards = [] }) {
  const completed = orders.filter((o) => o.status === "completed");
  const voided = orders.filter((o) => o.voided);

  // --- Sales ---
  const grossSales = sum(completed, (o) => o.subtotal);
  const taxCollected = sum(completed, (o) => o.tax);
  const totalSales = sum(completed, (o) => o.total);

  // --- How it was paid ---
  const giftUsed = sum(completed, (o) => o.gift_card_amount);
  // non-cash (card) unless a server changed the check to cash in Orders
  const cashOrders = completed.filter((o) => payKind(o) === "cash");
  const cardOrders = completed.filter((o) => payKind(o) === "noncash");
  const feeTotal = sum(cardOrders, nonCashFeeOf);
  const giftOnlyOrders = completed.filter((o) => o.payment_method === "gift_card");
  const net = (o) => (o.total || 0) - (o.gift_card_amount || 0) + (o.gratuity_amount || 0); // gratuity is collected too
  const cashCollected = sum(cashOrders, net);
  const cardCollected = sum(cardOrders, net);
  const cardWithFees = cardCollected + feeTotal;
  const giftOrders = completed.filter((o) => (o.gift_card_amount || 0) > 0);

  // --- Discounts, tips, refunds ---
  const discountOrders = completed.filter((o) => (o.discount_amount || 0) > 0);
  const discountTotal = sum(discountOrders, (o) => o.discount_amount);
  const gratOrders = completed.filter((o) => (o.gratuity_amount || 0) > 0);
  const gratTotal = sum(gratOrders, (o) => o.gratuity_amount);
  const refundOrders = completed.filter((o) => (o.refunded_total || 0) > 0);
  const allRefunds = refundOrders.flatMap((o) => o.refunds || []);
  const refundTotal = sum(allRefunds, (r) => r.amount);
  const refundTax = sum(allRefunds, (r) => r.tax_portion);
  const refundsCash = sum(allRefunds.filter((r) => r.method === "cash"), (r) => r.amount);
  const refundsCard = sum(allRefunds.filter((r) => r.method === "card"), (r) => r.amount);

  // --- Dine in / takeout ---
  const dineIn = completed.filter((o) => o.order_type === "dine_in");
  const takeout = completed.filter((o) => o.order_type === "takeout");

  // --- Gift cards ---
  const today = getBusinessDate();
  // cards sold before they were put in the system ("existing") are not a sale today
  const soldToday = giftCards.filter((c) => !c.existing && c.createdDate && getBusinessDate(new Date(c.createdDate)) === today);
  const soldAmount = sum(soldToday, (c) => c.originalAmount);

  // --- Register count (cards are paid on Square, so no expected cash total) ---
  let shiftHtml = "";
  if (shift) {
    shiftHtml += heading("REGISTER");
    shiftHtml += row("Shift started", format(new Date(shift.startTime), "h:mm a"));
    shiftHtml += row("Opening register", money(shift.registerAmount || 0));
    if (shift.endTime) {
      shiftHtml += row("Shift ended", format(new Date(shift.endTime), "h:mm a"));
      shiftHtml += row("Counted at close", money(shift.endRegisterAmount || 0), true);
    }
  }

  const now = new Date();

  return `<!DOCTYPE html><html><head><style>
    body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:0;line-height:1.25;font-weight:400;font-size:calc(15px * var(--s,1));}
    .c{text-align:center;}
    .brand{font-size:calc(15px * var(--s,1));font-weight:700;letter-spacing:.3px;white-space:nowrap;}
    .small{font-size:calc(11.7px * var(--s,1));font-weight:400;line-height:1.55;margin-top:4px;}
    .banner{font-size:calc(13px * var(--s,1));font-weight:700;margin-top:10px;}
    .foot{font-size:calc(11.4px * var(--s,1));font-weight:700;line-height:1.5;}
    hr{border:0;border-top:1px solid #000;margin:7px 0;}
    .head{font-size:calc(13px * var(--s,1));font-weight:700;margin-bottom:3px;}
    .info div{margin:0;line-height:1.12;font-size:calc(14.9px * var(--s,1));font-weight:400;}
    .rw{display:flex;justify-content:space-between;gap:6px;margin-top:2px;font-size:calc(14.5px * var(--s,1));line-height:1.34;}
    .rw span:last-child{white-space:nowrap;text-align:right;}
    .big{font-weight:700;margin-top:4px;}
  </style></head><body class="rcpt">
    ${receiptHeaderHtml()}
    <div class="c banner">*** SALES REPORT ***</div>
    <hr />
    <div class="info">
      <div>${esc(format(getBusinessDayDate(), "EEEE, MMMM d, yyyy"))}</div>
      <div>Printed: ${esc(format(now, "M/d/yy, h:mm a"))}</div>
    </div>

    ${heading("SALES")}
    ${row("Completed orders", String(completed.length))}
    ${row("Subtotal", money(grossSales))}
    ${row(`Tips from gratuity (${gratOrders.length})`, money(gratTotal))}
    ${row(`Discounts (${discountOrders.length})`, `${discountTotal > 0 ? "-" : ""}${money(discountTotal)}`)}
    ${row("Tax collected", money(taxCollected))}
    ${row("TOTAL SALES", money(totalSales), true)}
    ${row(`Refunds (${refundOrders.length})`, `${refundTotal > 0 ? "-" : ""}${money(refundTotal)}`)}
    ${row(`Voids (${voided.length})`, money(sum(voided, (o) => o.total)))}
    ${row("NET SALES", money(totalSales - refundTotal), true)}
    ${row("Net tax", money(taxCollected - refundTax))}

    ${heading("PAYMENTS")}
    ${row(`Cash (${cashOrders.length})`, money(cashCollected))}
    ${row(`Non-cash (${cardOrders.length})`, money(cardCollected))}
    ${row("Total collected from fee", money(feeTotal), true)}
    ${row("Non-cash collected w/ fees", money(cardWithFees))}

    ${heading("ORDER TYPE")}
    ${row(`Dine in (${dineIn.length})`, money(sum(dineIn, (o) => o.total)))}
    ${row(`Takeout (${takeout.length})`, money(sum(takeout, (o) => o.total)))}

    ${heading("GIFT CARDS")}
    ${row(`Sold today (${soldToday.length})`, money(soldAmount))}
    ${row(`Gift card paid (${giftOrders.length})`, money(giftUsed))}

    ${shiftHtml}

    <hr />
    <div class="c foot">End of report</div>
    <div style="height:18mm"></div>
    <script>window.onload=function(){window.print();setTimeout(function(){window.close()},1000)}</script>
  </body></html>`;
}
