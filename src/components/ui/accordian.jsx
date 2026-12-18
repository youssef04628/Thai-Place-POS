import React, { useState, useRef } from "react";
import { Mic, MicOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { MENU_ITEMS, PROTEIN_OPTIONS } from "@/data/menu";
import { usePOS } from "@/contexts/POSContext";
import { useToast } from "@/components/ui/use-toast";

const PROTEIN_PRICES = Object.fromEntries(PROTEIN_OPTIONS.map((p) => [p.label, p.price]));

// Build a rich menu reference string for the LLM
const MENU_REFERENCE = MENU_ITEMS.map((i) => {
  const parts = [`#${i.num} | ${i.name} | $${i.price || "protein-based"}`];
  if (i.hasProtein) parts.push("(choose protein: Tofu/Mock Chicken/Mock Duck/Chicken/Pork/Beef/Duck/Shrimp/Seafood)");
  if (i.options) parts.push(`options: ${i.options.map((o) => o.label).join(" / ")}`);
  if (i.hasSpice) parts.push("(spice: Mild/Medium/Spicy/Thai Spicy)");
  return parts.join(" ");
}).join("\n");

export default function VoiceOrder() {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const { addToCart } = usePOS();
  const { toast } = useToast();

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    // Prefer wav-compatible format for best Whisper accuracy
    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : "audio/webm";
    const mediaRecorder = new MediaRecorder(stream, { mimeType });
    mediaRecorderRef.current = mediaRecorder;
    chunksRef.current = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    mediaRecorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunksRef.current, { type: mimeType });
      await processAudio(blob);
    };

    mediaRecorder.start(250); // collect chunks every 250ms for completeness
    setIsRecording(true);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const processAudio = async (blob) => {
    setIsProcessing(true);

    const file = new File([blob], "order.webm", { type: blob.type });
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    const transcript = await base44.integrations.Core.TranscribeAudio({ audio_url: file_url });

    if (!transcript || transcript.trim().length < 2) {
      toast({ title: "Couldn't hear order", description: "No speech detected. Please try again.", variant: "destructive" });
      setIsProcessing(false);
      return;
    }

    const result = await base44.integrations.Core.InvokeLLM({
      model: "claude_sonnet_4_6",
      prompt: `You are a POS assistant for Thai Place restaurant. A server just spoke an order. Parse it into structured menu items.

SERVER SAID: "${transcript}"

FULL MENU (format: #num | name | price | notes):
${MENU_REFERENCE}

INSTRUCTIONS:
- Match items by name similarity — be flexible (e.g. "pad see ew", "pad say ew", "pad se ew" all = Pad Se Ew; "drunken noodle" = Drunken Noodles; "basil" alone in context of stir fry = Basil (Pad Kra Prao))
- If a number is said (e.g. "number 40", "#40"), match by menu number
- For protein-based dishes, identify protein from: Tofu, Mock Chicken, Mock Duck, Chicken, Pork, Beef, Duck, Shrimp, Seafood
- For spice: Mild, Medium, Spicy, Thai Spicy (default empty if not mentioned)
- quantity defaults to 1 unless a number is stated before the item
- Only return items you are confident about. Do not guess wildly.
- menu_number must exactly match the #num from the menu above`,
      response_json_schema: {
        type: "object",
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                menu_number: { type: "string" },
                name: { type: "string" },
                protein: { type: "string" },
                spice_level: { type: "string" },
                option: { type: "string" },
                special_notes: { type: "string" },
                quantity: { type: "number" },
              },
            },
          },
        },
      },
    });

    if (result?.items?.length > 0) {
      let addedCount = 0;
      for (const parsed of result.items) {
        const menuItem = MENU_ITEMS.find(
          (m) =>
            m.num.toLowerCase() === (parsed.menu_number || "").toLowerCase() ||
            m.name.toLowerCase() === (parsed.name || "").toLowerCase()
        );
        if (!menuItem) continue;

        let unitPrice = menuItem.price || 17.50;
        if (menuItem.hasProtein && parsed.protein) {
          unitPrice = PROTEIN_PRICES[parsed.protein] || 17.50;
        } else if (menuItem.options && parsed.option) {
          const opt = menuItem.options.find((o) => o.label.toLowerCase() === parsed.option.toLowerCase());
          if (opt && opt.price > 0) unitPrice = opt.price;
        }

        const qty = Math.max(1, parsed.quantity || 1);
        addToCart({
          menu_number: menuItem.num,
          name: menuItem.name,
          protein: parsed.protein || "",
          option: parsed.option || "",
          spice_level: parsed.spice_level || "",
          extras: [],
          special_notes: parsed.special_notes || "",
          quantity: qty,
          unit_price: unitPrice,
          total_price: unitPrice * qty,
        });
        addedCount += qty;
      }

      if (addedCount > 0) {
        toast({ title: `Voice: ${addedCount} item(s) added`, description: "Please review the cart." });
      } else {
        toast({ title: "No items matched", description: `Heard: "${transcript}"`, variant: "destructive" });
      }
    } else {
      toast({ title: "Couldn't parse order", description: `Heard: "${transcript}"`, variant: "destructive" });
    }

    setIsProcessing(false);
  };

  return (
    <Button
      onClick={isRecording ? stopRecording : startRecording}
      disabled={isProcessing}
      variant={isRecording ? "destructive" : "outline"}
      size="sm"
      className={`gap-2 ${isRecording ? "animate-pulse" : ""}`}
    >
      {isProcessing ? (
        <><Loader2 className="w-4 h-4 animate-spin" />Processing...</>
      ) : isRecording ? (
        <><MicOff className="w-4 h-4" />Stop</>
      ) : (
        <><Mic className="w-4 h-4" />Voice Order</>
      )}
    </Button>
  );
}