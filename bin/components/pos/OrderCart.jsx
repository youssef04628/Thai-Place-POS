import React from "react";
import { usePOS } from "@/contexts/POSContext";
import { Plus, Minus, Trash2, UtensilsCrossed, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function OrderCart({ onSubmitOrder }) {
  const {
    cart, updateQuantity, removeFromCart, clearCart,
    orderType, tableNumber,
    cartTotal, cartTax, cartGrandTotal,
    currentStaff,
  } = usePOS();

  return (
    <div className="h-full flex flex-col bg-card border-l border-border">
      {/* Header */}
      <div className="p-3 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-heading text-lg font-bold">Current Order</h2>
          {cart.length > 0 && (
            <button onClick={clearCart} className="text-xs text-destructive hover:underline">
              Clear All
            </button>
          )}
        </div>

        {/* Order type display - read only, no toggle */}
        <div className={`flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold border ${
          orderType === "dine_in"
            ? "bg-primary/10 border-primary/30 text-primary"
            : "bg-accent/10 border-accent/30 text-accent"
        }`}>
          {orderType === "dine_in" ? <UtensilsCrossed className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
          {orderType === "dine_in" ? `Dine In${tableNumber ? ` — Table ${tableNumber}` : ""}` : "Takeout"}
        </div>

        {currentStaff && (
          <p className="text-[11px] text-muted-foreground mt-2">
            Server: <span className="text-foreground font-medium">{currentStaff.name}</span>
          </p>
        )}
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-sm">
            <UtensilsCrossed className="w-10 h-10 mb-2 opacity-30" />
            <p>No items yet</p>
            <p className="text-xs mt-1">Tap a menu item to add</p>
          </div>
        ) : (
          cart.map((item) => (
            <div key={item.cartId} className="bg-secondary rounded-lg p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-tight truncate">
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
                  {item.special_notes && (
                    <p className="text-[10px] text-accent mt-1 italic">📝 {item.special_notes}</p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-sm font-semibold">${item.total_price.toFixed(2)}</span>
                  <button onClick={() => removeFromCart(item.cartId)} className="text-destructive/60 hover:text-destructive">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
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
          ))
        )}
      </div>

      {/* Footer */}
      {cart.length > 0 && (
        <div className="p-3 border-t border-border space-y-1.5">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Subtotal</span><span>${cartTotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Tax (6%)</span><span>${cartTax.toFixed(2)}</span>
          </div>
          <div className="flex justify-between font-bold text-base pt-1 border-t border-border">
            <span>Total</span><span className="text-accent">${cartGrandTotal.toFixed(2)}</span>
          </div>
          <Button onClick={onSubmitOrder} className="w-full mt-2 h-11 text-base font-semibold bg-primary hover:bg-primary/90">
            Place Order
          </Button>
        </div>
      )}
    </div>
  );
}
