/** What a page of the documentation does in the browser. */
import { EXAMPLE_HOST } from "./host";

const all = <T extends Element = HTMLElement>(selector: string) => [
  ...document.querySelectorAll<T>(selector),
];

// The menu covers the page on a phone
const toggle = document.querySelector<HTMLButtonElement>("#open-menu");
const menu = document.querySelector<HTMLElement>("#menu");
const show = (open: boolean) => {
  menu?.toggleAttribute("data-open", open);
  toggle?.setAttribute("aria-expanded", String(open));
  document.documentElement.classList.toggle("overflow-hidden", open);
};
toggle?.addEventListener("click", () => show(menu?.dataset.open === undefined));
addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu?.dataset.open !== undefined) {
    show(false);
    toggle?.focus();
  }
});
matchMedia("(min-width: 64rem)").addEventListener("change", () => show(false));

// Copying: a block of code, or the whole page
const copied = async (button: HTMLElement, text: string) => {
  await navigator.clipboard.writeText(text);
  button.toggleAttribute("data-done", true);
  setTimeout(() => button.toggleAttribute("data-done", false), 1600);
};
for (const button of all(".code .copy")) {
  button.addEventListener("click", () =>
    copied(
      button,
      button.parentElement?.querySelector("pre")?.textContent.trimEnd() ?? ""
    )
  );
}
for (const button of all("[data-copy-page]")) {
  button.addEventListener("click", async () => {
    const answer = await fetch(button.dataset.copyPage ?? "");
    if (answer.ok) {
      const host = localStorage.getItem("docs-host") ?? EXAMPLE_HOST;
      const text = await answer.text();
      await copied(
        button,
        text.replaceAll(EXAMPLE_HOST, () => host)
      );
      button.textContent = "Copied";
      setTimeout(() => (button.textContent = "Copy page"), 1600);
    }
  });
}

// One choice for every set of tabs that offers it
const choose = (name: string, from: HTMLElement) => {
  const { top } = from.getBoundingClientRect();
  for (const tabs of all(".tabs")) {
    const known = [...tabs.querySelectorAll<HTMLElement>("[role=tab]")];
    if (!known.some((tab) => tab.dataset.tab === name)) {
      continue;
    }
    for (const tab of known) {
      const chosen = tab.dataset.tab === name;
      tab.setAttribute("aria-selected", String(chosen));
      tab.tabIndex = chosen ? 0 : -1;
    }
    for (const panel of tabs.querySelectorAll<HTMLElement>("[role=tabpanel]")) {
      panel.hidden = panel.dataset.tab !== name;
    }
  }
  localStorage.setItem("docs-setup", name);
  // The tabs above may have changed height: what was pressed stays put
  scrollBy({
    behavior: "instant",
    top: from.getBoundingClientRect().top - top,
  });
};
for (const tab of all("[role=tab]")) {
  tab.addEventListener("click", () => choose(tab.dataset.tab ?? "", tab));
  tab.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step) {
      const row = [...(tab.parentElement?.children ?? [])] as HTMLElement[];
      const next = row.at((row.indexOf(tab) + step) % row.length);
      next?.focus();
      choose(next?.dataset.tab ?? "", next ?? tab);
    }
  });
}

// The reader's own address, in every example
const field = document.querySelector<HTMLInputElement>("#host");
field?.addEventListener("input", () => {
  const host = field.value
    .trim()
    .replace(/^https?:\/\//u, "")
    .replace(/[/?#\s].*$/u, "");
  if (host) {
    localStorage.setItem("docs-host", host);
  } else {
    localStorage.removeItem("docs-host");
  }
  for (const place of all(".host")) {
    place.textContent = host || EXAMPLE_HOST;
  }
});
