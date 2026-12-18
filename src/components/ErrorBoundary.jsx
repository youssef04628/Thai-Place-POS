import React from "react";
import { reportError } from "@/lib/settingsStore";

// If any screen crashes, show a short message and reload the app instead of leaving a blank screen.
// Orders and settings are saved on the computer, so a reload does not lose them.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    reportError("React crash: " + (error && error.stack ? error.stack : error) + "\n" + (info && info.componentStack ? info.componentStack : ""));
    // reload automatically, but never more than 3 times in a minute (so it can't loop forever)
    try {
      const now = Date.now();
      const times = JSON.parse(sessionStorage.getItem("thaiplace_reloads") || "[]").filter((t) => now - t < 60000);
      if (times.length < 3) {
        times.push(now);
        sessionStorage.setItem("thaiplace_reloads", JSON.stringify(times));
        setTimeout(() => window.location.reload(), 1500);
      }
    } catch (e) { /* ignore */ }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f1f5f9", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>Something went wrong</h1>
          <p style={{ color: "#475569", marginBottom: 16 }}>Reloading the screen. Your saved orders are safe.</p>
          <button onClick={() => window.location.reload()} style={{ padding: "12px 24px", borderRadius: 12, background: "#0f172a", color: "white", fontWeight: 600, fontSize: 16 }}>
            Reload now
          </button>
        </div>
      </div>
    );
  }
}
