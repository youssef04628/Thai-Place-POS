// @ts-nocheck
import React, { useRef, useState, useEffect, useCallback } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";

// A scrolling area that also gets big up / down buttons on its right edge whenever there is more to see,
// so nobody has to swipe or drag a scroll bar. The buttons only appear when the content doesn't fit.
//   className      = sizing / look of the whole area (width, height, border, background)
//   innerClassName = padding and spacing for the content inside
export default function ScrollPane({ className = "", innerClassName = "", children, ...rest }) {
  const ref = useRef(null);
  const [state, setState] = useState({ over: false, up: false, down: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const over = el.scrollHeight > el.clientHeight + 4;
    const up = el.scrollTop > 4;
    const down = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
    setState((s) => (s.over === over && s.up === up && s.down === down ? s : { over, up, down }));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    const mo = new MutationObserver(update);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => { ro.disconnect(); mo.disconnect(); };
  }, [update]);

  const go = (dir) => {
    const el = ref.current;
    if (el) el.scrollBy({ top: dir * Math.max(el.clientHeight * 0.8, 120), behavior: "smooth" });
  };

  const btn = "w-11 h-11 rounded-xl flex items-center justify-center bg-slate-700 text-white shadow-md active:scale-95 transition-all";

  return (
    <div className={`flex overflow-hidden ${className}`} {...rest}>
      <div ref={ref} onScroll={update} className={`flex-1 min-w-0 overflow-y-auto ${innerClassName}`}>
        {children}
      </div>
      {state.over && (
        <div className="shrink-0 w-14 flex flex-col justify-between items-center py-2 bg-slate-100/80 border-l border-border">
          <button type="button" aria-label="Scroll up" disabled={!state.up} onClick={() => go(-1)} className={`${btn} ${state.up ? "" : "opacity-25"}`}>
            <ChevronUp className="w-6 h-6" />
          </button>
          <button type="button" aria-label="Scroll down" disabled={!state.down} onClick={() => go(1)} className={`${btn} ${state.down ? "" : "opacity-25"}`}>
            <ChevronDown className="w-6 h-6" />
          </button>
        </div>
      )}
    </div>
  );
}
