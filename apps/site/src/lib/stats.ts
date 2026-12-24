/** What is counted beyond the pages: see `/privacy`, which has to match. */
declare global {
  interface Window {
    umami?: { track: (name: string, data?: Record<string, unknown>) => void };
  }
}

export function count(name: string, data?: Record<string, unknown>) {
  window.umami?.track(name, data);
}

function leave(event: MouseEvent) {
  const link =
    event.target instanceof Element ? event.target.closest("a") : null;
  if (link?.href.startsWith("http") && link.host !== location.host) {
    count(link.host === "demo.okran.app" ? "demo" : "leave", {
      to: link.host + link.pathname,
    });
  }
}

/** Counts the links that leave the site: the demo, the source, the releases. */
export function countDepartures() {
  document.addEventListener("click", leave);
  document.addEventListener("auxclick", leave);
}
