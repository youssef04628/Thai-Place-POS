import business from "@/config/business";
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Plus, UtensilsCrossed, ShoppingBag, Settings, LayoutDashboard, History } from "lucide-react";
import { usePOS } from "@/contexts/POSContext";
import useKeyboard from "@/lib/useKeyboard";

export default function StaffLogin() {
  const [staff, setStaff] = useState([]);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [selectedType, setSelectedType] = useState(null);
  const posContext = usePOS() || {};
  const setCurrentStaff = posContext.setCurrentStaff || (() => {});
  const setOrderType = posContext.setOrderType || (() => {});
  const navigate = useNavigate();

  // Being on the login page means nobody is signed in (stops the inactivity timer from running here)
  useEffect(() => { setCurrentStaff(null); }, []);

  useEffect(() => {
    base44.entities.Staff.filter({ active: true }).then((data) => {
      setStaff(data);
      setIsLoading(false);
    });
  }, []);

  // the real keyboard works on the PIN pad too
  useKeyboard((e) => {
    if (/^[0-9]$/.test(e.key)) { handlePinDigit(e.key); e.preventDefault(); }
    else if (e.key === "Backspace") { setPin((p) => p.slice(0, -1)); setError(""); e.preventDefault(); }
    else if (e.key === "Delete") { setPin(""); setError(""); e.preventDefault(); }
  }, !!selectedType); // only once Dine In / Takeout is picked and the PIN pad shows

  const handlePinDigit = (digit) => {
    if (pin.length >= 4) return;
    const newPin = pin + digit;
    setPin(newPin);
    setError("");
    if (newPin.length === 4) {
      setTimeout(() => {
        const match = staff.find((s) => s.pin === newPin);
        if (match) {
          setCurrentStaff(match);
          if (selectedType === "orders") { navigate("/orders"); return; } // Orders: sign in, then open Order History
          setOrderType(selectedType);
          if (selectedType === "dine_in") {
            navigate("/tables");
          } else {
            navigate("/pos");
          }
        } else {
          setError("Incorrect PIN. Please try again.");
          setPin("");
        }
      }, 200);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6 relative">

      {/* Top right: Orders (needs a staff PIN) and Manager */}
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <button
          onClick={() => { setSelectedType("orders"); setPin(""); setError(""); }}
          className="h-11 px-4 inline-flex items-center gap-2 rounded-md bg-white border-2 border-slate-300 hover:border-slate-400 text-slate-800 text-base font-semibold shadow-sm touch-manipulation"
        >
          <History className="w-5 h-5" />
          Orders
        </button>
        <button
          onClick={() => navigate("/manager")}
          className="h-11 px-4 inline-flex items-center gap-2 rounded-md bg-slate-800 hover:bg-slate-900 text-white text-base font-semibold shadow-sm touch-manipulation"
        >
          <LayoutDashboard className="w-5 h-5" />
          Manager
        </button>
      </div>

      <div className="text-center mb-6">
        {business.loginLogo ? (
          <img src={business.logoUrl} alt={business.name} className="h-24 w-auto max-w-full mx-auto object-contain" />
        ) : (
          <h1 className="text-4xl font-heading font-bold text-primary">{business.shortName}</h1>
        )}
        {business.tagline && (
        <svg viewBox="0 0 360 66" className="w-80 max-w-full mx-auto mt-3" role="img" aria-label={business.tagline}>
          <polygon points="0,20 64,20 64,60 0,60 18,40" fill="#C23A24" />
          <polygon points="360,20 296,20 296,60 360,60 342,40" fill="#C23A24" />
          <polygon points="46,50 64,50 64,60" fill="#8F2A1A" />
          <polygon points="314,50 296,50 296,60" fill="#8F2A1A" />
          <rect x="46" y="6" width="268" height="44" fill="#E8452C" />
          <line x1="52" y1="12" x2="308" y2="12" stroke="#fff" strokeOpacity=".75" strokeWidth="1.5" strokeDasharray="5 4" />
          <line x1="52" y1="44" x2="308" y2="44" stroke="#fff" strokeOpacity=".75" strokeWidth="1.5" strokeDasharray="5 4" />
          <text x="180" y="35" textAnchor="middle" fill="#fff" fontSize="17" fontStyle="italic" fontWeight="600" fontFamily="Inter, Arial, sans-serif">{business.tagline}</text>
        </svg>
        )}
      </div>

      {staff.length === 0 ? (
        <div className="text-center space-y-4">
          <p className="text-muted-foreground">No staff members set up yet.</p>
          <Button onClick={() => navigate("/manager")} className="gap-2">
            <Plus className="w-4 h-4" /> Go to Manager Dashboard
          </Button>
        </div>
      ) : !selectedType ? (
        <div className="w-full max-w-xs space-y-4">
          <p className="text-center text-sm text-muted-foreground mb-6">Select order type to begin</p>
          <button
            onClick={() => setSelectedType("dine_in")}
            className="w-full bg-card border-2 border-border hover:border-primary hover:bg-primary/5 rounded-2xl p-6 flex flex-col items-center gap-3 transition-all active:scale-95"
          >
            <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center">
              <UtensilsCrossed className="w-7 h-7 text-primary" />
            </div>
            <div className="text-center">
              <p className="font-heading font-bold text-lg">Dine In</p>
              <p className="text-xs text-muted-foreground mt-0.5">Select a table from the floor map</p>
            </div>
          </button>
          <button
            onClick={() => setSelectedType("takeout")}
            className="w-full bg-card border-2 border-border hover:border-accent hover:bg-accent/5 rounded-2xl p-6 flex flex-col items-center gap-3 transition-all active:scale-95"
          >
            <div className="w-14 h-14 bg-accent/10 rounded-full flex items-center justify-center">
              <ShoppingBag className="w-7 h-7 text-accent" />
            </div>
            <div className="text-center">
              <p className="font-heading font-bold text-lg">Takeout</p>
              <p className="text-xs text-muted-foreground mt-0.5">Place a takeout order directly</p>
            </div>
          </button>
        </div>
      ) : (
        <div className="w-full max-w-xs">
          <div className="flex items-center justify-center gap-2 mb-6">
            <button
              onClick={() => { setSelectedType(null); setPin(""); setError(""); }}
              className="text-sm font-semibold text-foreground bg-card border-2 border-border hover:border-primary hover:bg-primary/5 rounded-lg px-3 py-2 shadow-sm transition-all active:scale-95"
            >
              {selectedType === "orders" ? "← Back" : "← Change order type"}
            </button>
            <span className={`text-sm font-bold px-3 py-1.5 rounded-full ${
              selectedType === "dine_in" ? "bg-primary/10 text-primary" : selectedType === "orders" ? "bg-slate-200 text-slate-800" : "bg-accent/10 text-accent"
            }`}>
              {selectedType === "dine_in" ? "Dine In" : selectedType === "orders" ? "Order History" : "Takeout"}
            </span>
          </div>

          <p className="text-center text-sm text-muted-foreground mb-4">Enter your PIN to sign in</p>

          <div className="flex justify-center gap-3 mb-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className={`w-4 h-4 rounded-full transition-all ${
                  i < pin.length ? "bg-primary scale-110" : "bg-border"
                }`}
              />
            ))}
          </div>

          {error && <p className="text-center text-sm text-destructive mb-4">{error}</p>}

          <div className="grid grid-cols-3 gap-2 max-w-[340px] mx-auto">
            {[7, 8, 9, 4, 5, 6, 1, 2, 3, 0, "clear", "clearall"].map((k) => {
              const press = (fn) => (e) => { if (e.button !== undefined && e.button !== 0) return; e.preventDefault(); fn(); };
              const base = "h-[4.5rem] rounded-md border border-border flex items-center justify-center select-none touch-manipulation active:bg-primary/25 ";
              if (k === "clear") return <button key={k} onPointerDown={press(() => { setPin((p) => p.slice(0, -1)); setError(""); })} className={base + "bg-secondary text-sm font-semibold uppercase tracking-wide text-slate-700"}>Clear</button>;
              if (k === "clearall") return <button key={k} onPointerDown={press(() => { setPin(""); setError(""); })} className={base + "bg-secondary text-sm font-semibold uppercase tracking-wide text-slate-700"}>Clear All</button>;
              return <button key={k} onPointerDown={press(() => handlePinDigit(String(k)))} className={base + "bg-card text-4xl font-medium"}>{k}</button>;
            })}
          </div>
        </div>
      )}
    </div>
  );
}
