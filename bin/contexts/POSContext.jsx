import React, { createContext, useContext, useState, useEffect } from "react";
import { format } from "date-fns";

const POSContext = createContext(null);

const ORDER_DATE_KEY = "thaiplace_last_order_date";

export function POSProvider({ children }) {
  const [currentStaff, setCurrentStaff] = useState(null);
  const [cart, setCart] = useState([]);
  const [orderType, setOrderType] = useState("dine_in");
  const [tableNumber, setTableNumber] = useState(null);

  // 24-hour reset: clear orders if it's a new day
  useEffect(() => {
    const today = format(new Date(), "yyyy-MM-dd");
    const lastDate = localStorage.getItem(ORDER_DATE_KEY);

    if (lastDate && lastDate !== today) {
      // It's a new day — clear yesterday's orders
      localStorage.removeItem("thaiplace_orders");
      console.log(`[POS] New day detected. Orders reset from ${lastDate} to ${today}.`);
    }

    // Always update the stored date to today
    localStorage.setItem(ORDER_DATE_KEY, today);
  }, []);

  const addToCart = (item) => {
    setCart((prev) => [...prev, { ...item, cartId: Date.now() + Math.random() }]);
  };

  const removeFromCart = (cartId) => {
    setCart((prev) => prev.filter((i) => i.cartId !== cartId));
  };

  const updateQuantity = (cartId, newQty) => {
    if (newQty <= 0) {
      removeFromCart(cartId);
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.cartId === cartId
          ? { ...i, quantity: newQty, total_price: i.unit_price * newQty }
          : i
      )
    );
  };

  const clearCart = () => setCart([]);

  const cartTotal = cart.reduce((sum, i) => sum + i.total_price, 0);
  const cartTax = cartTotal * 0.06;
  const cartGrandTotal = cartTotal + cartTax;

  return (
    <POSContext.Provider
      value={{
        currentStaff, setCurrentStaff,
        cart, addToCart, removeFromCart, updateQuantity, clearCart,
        orderType, setOrderType,
        tableNumber, setTableNumber,
        cartTotal, cartTax, cartGrandTotal,
      }}
    >
      {children}
    </POSContext.Provider>
  );
}

export const usePOS = () => useContext(POSContext);
