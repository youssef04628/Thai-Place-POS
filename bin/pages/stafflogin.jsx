import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Plus, UtensilsCrossed, ShoppingBag } from "lucide-react";
import { usePOS } from "@/contexts/POSContext";

export default function StaffLogin() {
  const [staff, setStaff] = useState([]);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [selectedType, setSelectedType] = useState(null);
  const { setCurrentStaff, setOrderType } = usePOS();
  const navigate = useNavigate();

  useEffect(() => {
    base44.entities.Staff.filter({ active: true }).then((data) => {
      setStaff(data);
      setIsLoading(false);
    });
  }, []);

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
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 relative">

      {/* Manager Access button - top right corner */}
      <button
        onClick={() => navigate("/manager")}
        className="absolute top-4 right-4 text-xs text-muted-foreground hover:text-foreground underline transition-all"
      >
        Manager Access
      </button>

      <div className="text-center mb-10">
        <h1 className="text-4xl font-heading font-bold text-primary">Thai Place</h1>
        <p className="text-muted-foreground mt-1 text-sm italic font-heading">A Taste of Thailand</p>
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
              className="text-xs text-muted-foreground hover:text-foreground underline"
            >
              ← Change order type
            </button>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
              selectedType === "dine_in" ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"
            }`}>
              {selectedType === "dine_in" ? "Dine In" : "Takeout"}
            </span>
          </div>

          <p className="text-center text-sm text-muted-foreground mb-6">Enter your PIN to sign in</p>

          <div className="flex justify-center gap-3 mb-6">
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

          <div className="grid grid-cols-3 gap-2 max-w-[240px] mx-auto">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, null, 0, "del"].map((digit, idx) => (
              <React.Fragment key={idx}>
                {digit === null ? (
                  <div />
                ) : digit === "del" ? (
                  <button
                    onClick={() => { setPin(pin.slice(0, -1)); setError(""); }}
                    className="aspect-square rounded-xl bg-secondary hover:bg-secondary/80 flex items-center justify-center text-sm font-medium transition-all active:scale-95"
                  >
                    ⌫
                  </button>
                ) : (
                  <button
                    onClick={() => handlePinDigit(String(digit))}
                    className="aspect-square rounded-xl bg-card border border-border hover:border-primary/40 flex items-center justify-center text-xl font-semibold transition-all active:scale-[0.97]"
                  >
                    {digit}
                  </button>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
