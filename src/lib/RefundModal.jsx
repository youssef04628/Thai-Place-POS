// @ts-nocheck
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { X, Banknote, CreditCard } from "lucide-react";
import NumericKeypadModal from "@/components/pos/NumericKeypadModal";
import ManagerPinModal from "@/components/pos/ManagerPinModal";
import { usePOS } from "@/contexts/POSContext";
import { applyRefund, refundableAmount } from "@/lib/refunds";
import { round2 } from "@/lib/payment";
import { isManager, REFUND_NEEDS_MANAGER_PIN } from "@/lib/managerPin";

const REASONS = ["Wrong order", "Food quality", "Customer complaint", "Charged twice", "Other"];

const choice = (active) =>
  `px-3 py-2 rounded-lg text-xs font-medium transition-all ${
    active ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/80"
  }`;

// Records a refund on a paid order.
export default function RefundModal({ order, onClose, onDone }) {
  const { currentStaff } = usePOS();
  const max = refundableAmount(order);

  const [amount, setAmount] = useState(max);
  const [method, setMethod] = useState("cash");
  const [reason, setReason] = useState("");
  const [showKeypad, setShowKeypad] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (approvedBy) => {
    setBusy(true);
    setError("");
    try {
      await applyRefund(order, {
        amount,
        method,
        reason,
        approvedBy,
        refundedBy: currentStaff?.name || "",
      });
      onDone();
    } catch (e) {
      setError(e.message || "Could not save the refund.");
      setBusy(false);
    }
  };

  const submit = () => {
    if (!(amount > 0)) { setError("Enter a refund amount."); return; }
    if (amount > max + 0.004) { setError(`The most that can be refunded is $${max.toFixed(2)}.`); return; }
    if (!reason) { setError("Choose a reason."); return; }
    setError("");
    if (REFUND_NEEDS_MANAGER_PIN && !isManager(currentStaff)) { setShowPin(true); return; }
    save(currentStaff?.name || "");
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-2xl w-full max-w-md max-h-[94vh] overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-heading font-bold">Refund — Order #{order.order_number}</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-muted-foreground" /></button>
        </div>

        <div className="border border-border rounded-xl p-3 mb-3 text-sm space-y-1">
          <div className="flex justify-between"><span className="text-muted-foreground">Order total</span><span>${(order.total || 0).toFixed(2)}</span></div>
          {(order.refunded_total || 0) > 0 && (
            <div className="flex justify-between"><span className="text-muted-foreground">Already refunded</span><span>-${order.refunded_total.toFixed(2)}</span></div>
          )}
          <div className="flex justify-between font-bold"><span>Can still refund</span><span className="text-accent">${max.toFixed(2)}</span></div>
        </div>

        <p className="text-xs text-muted-foreground mb-1">Refund amount</p>
        <div className="flex gap-1.5 mb-3">
          <button className={choice(amount === max)} onClick={() => setAmount(max)}>Full ${max.toFixed(2)}</button>
          <button
            onClick={() => setShowKeypad(true)}
            className={choice(amount !== max)}
          >
            {amount !== max ? `Custom $${amount.toFixed(2)}` : "Custom amount"}
          </button>
        </div>

        <p className="text-xs text-muted-foreground mb-1">Money goes back by</p>
        <div className="grid grid-cols-2 gap-1.5 mb-3">
          <button className={`${choice(method === "cash")} flex items-center justify-center gap-1.5`} onClick={() => setMethod("cash")}>
            <Banknote className="w-4 h-4" /> Cash
          </button>
          <button className={`${choice(method === "card")} flex items-center justify-center gap-1.5`} onClick={() => setMethod("card")}>
            <CreditCard className="w-4 h-4" /> Card
          </button>
        </div>

        <p className="text-xs text-muted-foreground mb-1">Reason</p>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {REASONS.map((r) => (
            <button key={r} className={choice(reason === r)} onClick={() => setReason(r)}>{r}</button>
          ))}
        </div>

        {error && <p className="text-destructive text-sm mb-2">{error}</p>}

        <Button className="w-full h-12" disabled={busy} onClick={submit}>
          Refund ${amount.toFixed(2)}{REFUND_NEEDS_MANAGER_PIN && !isManager(currentStaff) ? " (manager PIN)" : ""}
        </Button>
        <p className="text-[11px] text-muted-foreground mt-2">
          This records the refund. Hand the money back to the customer yourself.
        </p>
      </div>

      {showKeypad && (
        <NumericKeypadModal
          title="Refund amount"
          subtitle={`Up to $${max.toFixed(2)}`}
          mode="price"
          maxDigits={6}
          onConfirm={(val) => { setAmount(round2(parseFloat(val) || 0)); setShowKeypad(false); }}
          onClose={() => setShowKeypad(false)}
        />
      )}
      {showPin && (
        <ManagerPinModal
          title="Manager approval — refund"
          onApproved={() => { setShowPin(false); save("Manager PIN"); }}
          onClose={() => setShowPin(false)}
        />
      )}
    </div>
  );
}
