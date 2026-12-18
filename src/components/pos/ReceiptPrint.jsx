import React, { forwardRef } from "react";
import { format } from "date-fns";

const ReceiptPrint = forwardRef(({ order }, ref) => {
  if (!order) return null;

  return (
    <div ref={ref} id="print-receipt" className="font-mono text-black bg-white p-4 w-[80mm] text-xs">
      {/* Header */}
      <div className="text-center mb-3">
        <p className="text-base font-bold">THAI PLACE</p>
        <p>700 Nutt Rd, Phoenixville, PA 19460</p>
        <p>(610) 917-9943</p>
        <p className="mt-1 text-sm font-bold">
          {order.order_type === "takeout" ? "*** TAKEOUT ***" : "*** DINE IN ***"}
        </p>
      </div>

      <div className="border-t border-dashed border-black my-2" />

      {/* Order Info */}
      <div className="space-y-0.5 mb-2">
        <p>
          <span className="font-bold">Order #:</span> {order.order_number}
        </p>
        <p>
          <span className="font-bold">Date:</span>{" "}
          {format(new Date(order.created_date || new Date()), "MM/dd/yyyy")}
        </p>
        <p>
          <span className="font-bold">Time:</span>{" "}
          {format(new Date(order.created_date || new Date()), "hh:mm a")}
        </p>
        <p>
          <span className="font-bold">Server:</span> {order.server_name}
        </p>
      </div>

      <div className="border-t border-dashed border-black my-2" />

      {/* Items */}
      <div className="space-y-1.5">
        {order.items?.map((item, idx) => (
          <div key={idx}>
            <div className="flex justify-between">
              <span>
                {item.quantity}x #{item.menu_number} {item.name}
              </span>
              <span className="font-bold">${item.total_price?.toFixed(2)}</span>
            </div>
            {item.protein && <p className="pl-3 text-[10px]">▸ {item.protein}</p>}
            {item.option && <p className="pl-3 text-[10px]">▸ {item.option}</p>}
            {item.spice_level && <p className="pl-3 text-[10px]">▸ {item.spice_level}</p>}
            {item.extras?.length > 0 && (
              <p className="pl-3 text-[10px]">▸ {item.extras.join(", ")}</p>
            )}
            {item.special_notes && (
              <p className="pl-3 text-[10px] italic">▸ NOTE: {item.special_notes}</p>
            )}
          </div>
        ))}
      </div>

      <div className="border-t border-dashed border-black my-2" />

      {/* Totals */}
      <div className="space-y-0.5">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>${order.subtotal?.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>Tax</span>
          <span>${order.tax?.toFixed(2)}</span>
        </div>
        <div className="flex justify-between font-bold text-sm mt-1">
          <span>TOTAL</span>
          <span>${order.total?.toFixed(2)}</span>
        </div>
      </div>

      <div className="border-t border-dashed border-black my-2" />

      <p className="text-center">Thank you!</p>
      <p className="text-center text-[10px] mt-1">www.ilovethaiplace.com</p>
    </div>
  );
});

ReceiptPrint.displayName = "ReceiptPrint";
export default ReceiptPrint;