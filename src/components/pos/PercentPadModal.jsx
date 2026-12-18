import React from "react";
import NumericKeypadModal from "@/components/pos/NumericKeypadModal";

// Custom discount percent (1 to 99). It is the same keypad as every other one, in percent mode.
export default function PercentPadModal({ title = "Custom percent", initial = "", onConfirm, onClose }) {
  return <NumericKeypadModal title={title} mode="percent" initial={initial} onConfirm={onConfirm} onClose={onClose} />;
}
