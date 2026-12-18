// Prints receipt HTML.
// Desktop app: sends it to the built-in server, which prints from a hidden window (no pop-up).
// Browser (npm run dev): falls back to the old pop-up window.

// Fits every receipt to a 3 1/8" (80mm) roll: about 72mm is actually printable.
const RECEIPT_CSS = `<style>
  @page { margin: 0; }
  html, body { margin: 0 !important; }
  *, *::before, *::after { box-sizing: border-box; }
  body { width: 72mm !important; padding: 2mm !important; font-size: 11px !important; line-height: 1.25; }
  div[style*="justify-content:space-between"], .row { gap: 6px; }
  div[style*="justify-content:space-between"] > span:last-child, .row > span:last-child { white-space: nowrap; }
  span, div { overflow-wrap: anywhere; }
</style>`;

function fitToReceipt(html) {
  return html.includes("</head>") ? html.replace("</head>", RECEIPT_CSS + "</head>") : RECEIPT_CSS + html;
}

export async function printHtml(html) {
  const fitted = fitToReceipt(html);
  try {
    const withoutScripts = fitted.replace(/<script>[\s\S]*?<\/script>/g, "");
    const res = await fetch("/__print", { method: "POST", body: withoutScripts });
    const text = await res.text();
    if (res.ok && text === "printed") return;
  } catch (e) {
    // fall through to the pop-up
  }

  const popup = window.open("", "_blank", "width=350,height=600");
  if (!popup) return;
  popup.document.write(fitted);
  popup.document.close();
}

// Prints a ruler test receipt (desktop app only), to check where the printing starts and stops.
export async function printTest() {
  try {
    const res = await fetch("/__print_test", { method: "POST" });
    const text = await res.text();
    if (!(res.ok && text === "printed")) alert("The test print did not go through: " + text);
  } catch (e) {
    alert("Test print only works in the desktop app.");
  }
}
