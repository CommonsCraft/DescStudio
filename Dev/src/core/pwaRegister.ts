// @module: descstudio.core.pwaRegister
// @purpose: Registers the local offline service worker cleanly when served over HTTP(S).
// @depends-on: none
// @exports: registerOfflineSw

export function registerOfflineSw(): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return;
  }
  const proto = window.location.protocol;
  if (proto !== "http:" && proto !== "https:") {
    return;
  }
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("./sw.js").catch(() => undefined);
  });
}
