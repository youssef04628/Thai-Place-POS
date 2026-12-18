// @ts-nocheck
import React, { useState } from "react";
import NumericKeypadModal from "@/components/pos/NumericKeypadModal";
import { getManagerPin } from "@/lib/managerPin";

// Asks for the manager PIN. Calls onApproved() when it is right.
export default function ManagerPinModal({ title = "Manager approval", onApproved, onClose }) {
  const [tries, setTries] = useState(0);
  return (
    <NumericKeypadModal
      key={tries}
      title={title}
      subtitle={tries > 0 ? "Incorrect PIN — try again" : "Enter the manager PIN"}
      mode="pin"
      maxDigits={4}
      onConfirm={(val) => {
        if (String(val) === getManagerPin()) onApproved();
        else setTries((t) => t + 1);
      }}
      onClose={onClose}
    />
  );
}
