// Tap checker (for finding touch problems). Turn on/off with the F9 key.
// While on: every tap shows a red dot where the screen says the finger touched, and a label naming
// what received the tap. Turn it off again when done (it also turns off when the app restarts).
let on = false;
let label = null;

function describe(el) {
  if (!el) return "nothing";
  const btn = el.closest("button");
  const text = (btn ? btn.innerText : el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 40);
  const tag = el.tagName.toLowerCase();
  const cls = (el.className && typeof el.className === "string" ? el.className : "").split(" ").slice(0, 4).join(" ");
  return `${btn ? "BUTTON \"" + text + "\"" : tag + (text ? " \"" + text + "\"" : "")}  [${tag} ${cls}]`;
}

function onDown(e) {
  if (!on) return;
  const dot = document.createElement("div");
  dot.style.cssText = `position:fixed;left:${e.clientX - 6}px;top:${e.clientY - 6}px;width:12px;height:12px;border-radius:50%;background:red;z-index:2147483647;pointer-events:none`;
  document.body.appendChild(dot);
  setTimeout(() => dot.remove(), 2500);
  const hit = document.elementFromPoint(e.clientX, e.clientY);
  if (!label) {
    label = document.createElement("div");
    label.style.cssText = "position:fixed;left:8px;bottom:8px;max-width:90vw;padding:6px 10px;background:#111;color:#fff;font:13px monospace;z-index:2147483647;pointer-events:none;border-radius:6px";
    document.body.appendChild(label);
  }
  label.textContent = `TAP x=${Math.round(e.clientX)} y=${Math.round(e.clientY)} (screen ${window.innerWidth}x${window.innerHeight}) type=${e.pointerType} -> ${describe(hit)}`;
}

window.addEventListener("pointerdown", onDown, true);
window.addEventListener("keydown", (e) => {
  if (e.key === "F9") {
    e.preventDefault();
    on = !on;
    if (!on && label) { label.remove(); label = null; }
    if (on) {
      label = document.createElement("div");
      label.style.cssText = "position:fixed;left:8px;bottom:8px;padding:6px 10px;background:#111;color:#fff;font:13px monospace;z-index:2147483647;pointer-events:none;border-radius:6px";
      label.textContent = "Tap checker ON - tap anywhere (F9 to turn off)";
      document.body.appendChild(label);
    }
  }
}, true);
