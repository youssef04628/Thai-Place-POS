import React, { useState, useRef } from "react";
import ScrollPane from "@/components/pos/ScrollPane";
import { hasFeature } from "@/config/business";
import { usePOS } from "@/contexts/POSContext";
import { Plus, Minus, Trash2, UtensilsCrossed, ShoppingBag, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SPICE_LEVELS } from "@/Data/Menu";
import { computeCheck } from "@/lib/payment";

export default function OrderCart({ onSubmitOrder, cartDiscount = null, onDiscount, cartGratuity = null, onGratuity }) {
  const {
    cart, updateQuantity, updateCartItem, removeFromCart, clearCart,
    orderType, tableNumber,
    cartTotal, cartTax, cartGrandTotal,
    currentStaff,
  } = usePOS();
  const chk = computeCheck({ subtotal: cartTotal, tax: cartTax, total: cartGrandTotal }, { discount: cartDiscount, gratuity: cartGratuity });
  const lastPress = useRef(0); // stops one tap from placing the order twice

  return (
    <div className="h-full flex flex-col bg-card border-r border-border">
      {/* Header */}
      <div className="px-3 py-2 border-b border-border flex items-center justify-between">
        <h2 className="font-heading text-lg font-bold">Current Order</h2>
        {cart.length > 0 && (
          <button onClick={clearCart} className="text-xs text-destructive hover:underline">
            Clear All
          </button>
        )}
      </div>

      {/* Cart Items */}
      <ScrollPane className="flex-1 min-h-0" innerClassName="p-3 space-y-2">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-sm">
            <UtensilsCrossed className="w-10 h-10 mb-2 opacity-30" />
            <p>No items yet</p>
            <p className="text-xs mt-1">Tap a menu item to add</p>
          </div>
        ) : (
          cart.map((item) => {
            const simple = !item.protein && !item.option && !item.spice_level && !(item.extras || []).length && !item.hasSpice && !item.special_notes;
            if (simple) {
              // Plain item: everything on ONE line
              return (
                <div key={item.cartId} className="bg-secondary rounded-lg px-2.5 py-1.5 flex items-center gap-2">
                  <p className="flex-1 min-w-0 text-sm font-medium leading-tight break-words">
                    <span className="text-muted-foreground font-mono text-[10px]">#{item.menu_number}</span> {item.name}
                  </p>
                  <button onClick={() => updateQuantity(item.cartId, item.quantity - 1)} className="w-7 h-7 rounded-md bg-background flex items-center justify-center hover:bg-primary/10">
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-sm font-bold w-4 text-center">{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.cartId, item.quantity + 1)} className="w-7 h-7 rounded-md bg-background flex items-center justify-center hover:bg-primary/10">
                    <Plus className="w-3 h-3" />
                  </button>
                  <span className="text-sm font-semibold w-14 text-right">${item.total_price.toFixed(2)}</span>
                  <button onClick={() => removeFromCart(item.cartId)} className="text-destructive/60 hover:text-destructive">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            }
            return (
            <div key={item.cartId} className="bg-secondary rounded-lg p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-tight break-words">
                    <span className="text-muted-foreground font-mono text-[10px]">#{item.menu_number}</span>{" "}
                    {item.name}
                  </p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {item.protein && <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4">{item.protein}</Badge>}
                    {item.option && <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4">{item.option}</Badge>}
                    {item.spice_level && (
                      <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 border-destructive/50 text-destructive">
                        {item.spice_level}
                      </Badge>
                    )}
                    {item.extras?.map((e) => (
                      <Badge key={e} variant="outline" className="text-[9px] px-1.5 py-0 h-4 border-accent/50 text-accent">{e}</Badge>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-sm font-semibold">${item.total_price.toFixed(2)}</span>
                  <button onClick={() => removeFromCart(item.cartId)} className="text-destructive/60 hover:text-destructive">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Spice buttons for items added with one tap */}
              {item.hasSpice && (
                <div className="flex gap-1 mt-2">
                  {SPICE_LEVELS.map((sp) => (
                    <button
                      key={sp}
                      onClick={() => updateCartItem(item.cartId, { spice_level: item.spice_level === sp ? "" : sp })}
                      className={`flex-1 px-1 py-1 rounded-md text-[10px] font-medium transition-all ${
                        item.spice_level === sp ? "bg-destructive/80 text-white" : "bg-background hover:bg-background/70"
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2 mt-2">
                <button onClick={() => updateQuantity(item.cartId, item.quantity - 1)} className="w-6 h-6 rounded-md bg-background flex items-center justify-center hover:bg-primary/10">
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-sm font-bold w-4 text-center">{item.quantity}</span>
                <button onClick={() => updateQuantity(item.cartId, item.quantity + 1)} className="w-6 h-6 rounded-md bg-background flex items-center justify-center hover:bg-primary/10">
                  <Plus className="w-3 h-3" />
                </button>
                <span className="text-[10px] text-muted-foreground ml-1">${item.unit_price.toFixed(2)} each</span>
              </div>
            </div>
            );
          })
        )}
      </ScrollPane>

      {/* Footer */}
      {cart.length > 0 && (
        <div className="px-3 py-2 border-t border-border space-y-1 shrink-0">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Subtotal ${cartTotal.toFixed(2)}</span><span>Tax (6%) ${chk.tax.toFixed(2)}</span>
          </div>
          {chk.discountAmount > 0 && (
            <div className="flex justify-between text-sm text-accent">
              <span>Discount ({cartDiscount.type === "percent" ? `${cartDiscount.value}%` : `$${Number(cartDiscount.value).toFixed(2)}`})</span>
              <span>-${chk.discountAmount.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-base pt-1 border-t border-border">
            <span>Total</span><span className="text-accent">${chk.total.toFixed(2)}</span>
          </div>
          {chk.gratuityAmount > 0 && (
            <>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Gratuity ({cartGratuity.type === "percent" ? `${cartGratuity.value}%` : `$${Number(cartGratuity.value).toFixed(2)}`})</span>
                <span>${chk.gratuityAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-base">
                <span>Total with gratuity</span><span className="text-accent">${(chk.total + chk.gratuityAmount).toFixed(2)}</span>
              </div>
            </>
          )}
          {/* Paid = place the order and take payment (gift card, discount...). Done = place it and go back to the tables. Print (takeout) = place it and print. */}
          {(() => {
            const press = (mode) => ({
              // Registers the moment the finger lifts, even if it drifted a little while tapping
              onPointerUp: (e) => {
                if (e.button !== 0) return;
                lastPress.current = Date.now();
                onSubmitOrder(mode);
              },
              // Keyboard / fallback press (ignored if the tap above already went through)
              onClick: () => {
                if (Date.now() - lastPress.current < 800) return;
                lastPress.current = Date.now();
                onSubmitOrder(mode);
              },
              style: { touchAction: "manipulation" },
            });
            const showDiscount = onDiscount && hasFeature("discounts");
            const showGratuity = onGratuity && hasFeature("gratuity");
            const takeout = orderType !== "dine_in";
            const topCount = (showDiscount ? 1 : 0) + (showGratuity ? 1 : 0) + 1; // Print is there for dine-in and takeout
            return (
              <>
                {topCount > 0 && (
                  <div className={`grid gap-2 ${topCount === 3 ? "grid-cols-3" : topCount === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
                    {showDiscount && (
                      <Button variant="outline" className="h-12 text-base" onClick={onDiscount}>
                        {cartDiscount ? "Discount ✓" : "Discount"}
                      </Button>
                    )}
                    {showGratuity && (
                      <Button variant="outline" className="h-12 text-base" onClick={onGratuity}>
                        {cartGratuity ? "Gratuity ✓" : "Gratuity"}
                      </Button>
                    )}
                    {(
                      <Button {...press("print")} className="h-12 text-base font-semibold gap-1.5 bg-slate-700 hover:bg-slate-800 text-white select-none">
                        <Printer className="w-4 h-4" /> Print
                      </Button>
                    )}
                  </div>
                )}
                {/* Done is in the bottom bar, at the bottom right of the screen like the old register */}
                <div className="grid gap-2 mt-2 grid-cols-1">
                  <Button {...press("paid")} className="h-14 text-2xl font-bold bg-accent text-accent-foreground hover:bg-accent/90 select-none">
                    Paid
                  </Button>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* Order type and server, small, at the bottom */}
      <div className="px-3 py-1.5 border-t border-border text-[11px] text-muted-foreground flex items-center justify-between shrink-0">
        <span className="flex items-center gap-1 font-medium text-foreground">
          {orderType === "dine_in" ? <UtensilsCrossed className="w-3 h-3" /> : <ShoppingBag className="w-3 h-3" />}
          {orderType === "dine_in" ? `Dine In${tableNumber ? ` — Table ${tableNumber}` : ""}` : "Takeout"}
        </span>
        {currentStaff && <span>Server: <span className="text-foreground font-medium">{currentStaff.name}</span></span>}
      </div>
    </div>
  );
}
