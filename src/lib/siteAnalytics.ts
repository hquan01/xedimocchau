let lastTrackedPath = "";
let lastTrackedAt = 0;

/** Records public SPA page views without sending query strings, cookies or personal form data. */
export function trackSitePageView(pathValue: string): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  // Vercel Web Analytics is active on this site. The legacy Firestore collector is opt-in.
  if ((import.meta as ImportMeta & {env?: Record<string,string|undefined>}).env?.VITE_ENABLE_SITE_ANALYTICS !== "true") return;
  if (navigator.doNotTrack === "1" || (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl === true) return;
  const path = String(pathValue || "/").split(/[?#]/, 1)[0].replace(/\/{2,}/g, "/").replace(/\/+$/, "") || "/";
  if (!path.startsWith("/") || /^\/(admin|member|api)(\/|$)/i.test(path)) return;
  const now = Date.now();
  if (path === lastTrackedPath && now - lastTrackedAt < 1500) return;
  lastTrackedPath = path;
  lastTrackedAt = now;
  let referrerHost = "";
  try { referrerHost = document.referrer ? new URL(document.referrer).hostname : ""; } catch { /* Ignore malformed referrers. */ }
  try {
    void fetch("/api/site-analytics/track", {
      method: "POST",
      credentials: "omit",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: path.slice(0, 120), referrerHost })
    }).catch(() => { /* Analytics must never block navigation or booking. */ });
  } catch { /* Browser telemetry is optional. */ }
}
