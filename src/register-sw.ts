import { Workbox } from "workbox-window";

export function registerServiceWorker(onUpdate: () => void) {
  if (import.meta.env.DEV) return;
  if (!("serviceWorker" in navigator)) return;

  const wb = new Workbox("/sw.js");

  // Fired when a new SW is waiting to activate
  wb.addEventListener("waiting", () => {
    onUpdate();
  });

  // The SW served a cached app shell but found the session has expired.
  // Reloading hits the network and lets the server redirect to /welcome.
  wb.addEventListener("message", (event) => {
    if (event.data?.type === "SESSION_EXPIRED") window.location.reload();
  });

  wb.register();
}
