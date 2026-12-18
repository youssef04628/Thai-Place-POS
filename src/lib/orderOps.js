import { base44 } from "@/api/base44Client";
import { TAX_RATE, round2 } from "@/lib/payment";
import { takeCheckNumber } from "@/lib/checkNumbers";

export function totalsFromItems(items) {
  const subtotal = round2(items.reduce((sum, i) => sum + (i.total_price || 0), 0));
  const tax = round2(subtotal * TAX_RATE);
  return { subtotal, tax, total: round2(subtotal + tax) };
}

async function nextOrderNumber(orderDate) {
  const todays = await base44.entities.Order.filter({ order_date: orderDate });
  return takeCheckNumber(todays.map((o) => o.order_number));
}

// Combine several open orders into the lowest-numbered one. Returns the combined order.
export async function mergeOrders(orders) {
  if (orders.length <= 1) return orders[0];
  const sorted = [...orders].sort((a, b) => a.order_number - b.order_number);
  const [target, ...rest] = sorted;
  const items = [...(target.items || []), ...rest.flatMap((o) => o.items || [])];
  const merged = await base44.entities.Order.update(target.id, {
    items,
    ...totalsFromItems(items),
    merged_orders: [...(target.merged_orders || []), ...rest.map((o) => o.order_number)],
    edited_at: new Date().toISOString(),
  });
  for (const o of rest) {
    await base44.entities.Order.update(o.id, { status: "merged", merged_into: target.order_number });
  }
  return merged;
}

// Move all of a table's orders to a free table.
export async function moveOrdersToTable(orders, toTable) {
  for (const o of orders) {
    const suffix = o.check_label ? o.check_label.split(".").pop() : "";
    await base44.entities.Order.update(o.id, {
      table_number: toTable,
      moved_from: o.table_number,
      check_label: suffix ? `${toTable}.${suffix}` : "",
    });
  }
}

// Merge a table into another table that already has an order.
export async function mergeTables(fromOrders, toOrders, toTable) {
  const merged = await mergeOrders([...toOrders, ...fromOrders]);
  return base44.entities.Order.update(merged.id, { table_number: toTable });
}

// Split items off an order into a NEW open order.
//   picks = [{ index, qty }]  (index into order.items, qty = how many of that line to take)
// Returns the new order. The original keeps whatever was not picked.
export async function splitOrder(order, picks) {
  const items = (order.items || []).map((i) => ({ ...i }));
  const taken = [];

  picks.forEach(({ index, qty }) => {
    const line = items[index];
    if (!line) return;
    const take = Math.min(qty, line.quantity);
    if (take <= 0) return;
    taken.push({ ...line, quantity: take, total_price: round2(line.unit_price * take) });
    line.quantity -= take;
    line.total_price = round2(line.unit_price * line.quantity);
  });

  if (taken.length === 0) throw new Error("Choose at least one item.");
  const remaining = items.filter((i) => i.quantity > 0);

  const created = await base44.entities.Order.create({
    order_number: await nextOrderNumber(order.order_date),
    server_name: order.server_name,
    order_type: order.order_type,
    table_number: order.table_number,
    guests: order.guests || null,
    items: taken,
    ...totalsFromItems(taken),
    status: "active",
    order_date: order.order_date,
    split_from: order.order_number,
  });

  if (remaining.length === 0) {
    await base44.entities.Order.update(order.id, { status: "split", items: [], split_into: created.order_number });
  } else {
    await base44.entities.Order.update(order.id, {
      items: remaining,
      ...totalsFromItems(remaining),
      edited_at: new Date().toISOString(),
    });
  }
  return created;
}

const emptyTotals = { subtotal: 0, tax: 0, total: 0 };

// Saves a table's checks (2.1, 2.2, ... up to 8) after items were moved between them.
//   slots  = the table's existing orders, position 0 = check 1, position 1 = check 2, ... (gaps allowed)
//   checks = the items each check should now contain (same positions)
// Returns the checks that are still open (with items).
export async function saveCheckSplit({ table, slots, checks }) {
  const nonEmpty = checks.filter((c) => c.length > 0).length;
  if (nonEmpty === 0) throw new Error("A check needs at least one item.");
  const base = slots.find(Boolean);
  if (!base) throw new Error("Could not find the table's order.");

  const now = new Date().toISOString();
  const open = [];

  for (let i = 0; i < checks.length; i++) {
    const items = checks[i];
    const existing = slots[i];
    const label = nonEmpty > 1 ? `${table}.${i + 1}` : ""; // no label if only one check is left

    if (items.length > 0) {
      if (existing) {
        open.push(
          await base44.entities.Order.update(existing.id, {
            items,
            ...totalsFromItems(items),
            check_label: label,
            edited_at: now,
          })
        );
      } else {
        open.push(
          await base44.entities.Order.create({
            order_number: await nextOrderNumber(base.order_date),
            server_name: base.server_name,
            order_type: base.order_type,
            table_number: base.table_number,
            guests: base.guests || null,
            items,
            ...totalsFromItems(items),
            status: "active",
            order_date: base.order_date,
            check_label: label,
            split_from: base.order_number,
          })
        );
      }
    } else if (existing) {
      await base44.entities.Order.update(existing.id, { status: "split", items: [], ...emptyTotals, check_label: "" });
    }
  }
  return open.sort((a, b) => a.order_number - b.order_number);
}
