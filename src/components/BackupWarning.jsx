// @ts-nocheck
import React, { useEffect, useState } from "react";

const DISMISS_KEY = "thaiplace_backup_notice_dismissed";

// Small banner at the top of the screen about backups. Only does anything inside the desktop app.
//  - Yellow notice (saving to a different folder): X hides it for good for that folder.
//  - Red warning (backups NOT saving): X hides it for an hour, then it comes back if still failing.
export default function BackupWarning() {
  const [status, setStatus] = useState(null);
  const [hiddenUntil, setHiddenUntil] = useState(0); // red warning only, resets when the app restarts
  const [dismissedDir, setDismissedDir] = useState(() => {
    try { return localStorage.getItem(DISMISS_KEY) || ""; } catch (e) { return ""; }
  });

  useEffect(() => {
    let stop = false;
    const check = async () => {
      try {
        const res = await fetch("/__backup_status");
        const data = await res.json();
        if (!stop) setStatus(data);
      } catch (e) {
        if (!stop) setStatus(null); // browser version: nothing to report
      }
    };
    check();
    const id = setInterval(check, 20000);
    return () => { stop = true; clearInterval(id); };
  }, []);

  if (!status) return null;
  const failing = status.ok === false;
  const fallback = status.ok === true && status.usingFallback;

  if (failing && Date.now() < hiddenUntil) return null;
  if (fallback && dismissedDir === status.dir) return null;
  if (!failing && !fallback) return null;

  const hide = () => {
    if (failing) {
      setHiddenUntil(Date.now() + 60 * 60 * 1000);
    } else {
      try { localStorage.setItem(DISMISS_KEY, status.dir); } catch (e) {}
      setDismissedDir(status.dir);
    }
  };

  return (
    <div
      title={failing ? status.error : status.dir}
      className={`fixed top-1 left-1/2 -translate-x-1/2 z-[100] pointer-events-none flex items-center gap-3 pl-4 pr-2 py-1.5 rounded-full text-xs font-semibold shadow-lg ${
        failing ? "bg-destructive text-white" : "bg-amber-500 text-black"
      }`}
    >
      <span>
        {failing
          ? "⚠ Backups are NOT saving — tell the manager"
          : `⚠ Backups are saving to: ${status.dir}`}
      </span>
      <button
        onClick={hide}
        className="pointer-events-auto w-5 h-5 rounded-full bg-black/20 hover:bg-black/30 flex items-center justify-center leading-none"
        aria-label="Hide this message"
      >
        ×
      </button>
    </div>
  );
}
