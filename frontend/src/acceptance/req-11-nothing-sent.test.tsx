import { expect, test, vi } from "vitest";
import indexHtml from "../../index.html?raw";
import { openPage } from "./support/page";

test("[REQ-11.a] adding, changing, marking, filtering and deleting make no network request", async () => {
  const sent = vi.fn();
  const Spy = class {
    constructor() {
      sent();
    }
  };
  vi.stubGlobal("fetch", sent);
  vi.stubGlobal("XMLHttpRequest", Spy);
  vi.stubGlobal("WebSocket", Spy);
  vi.stubGlobal("EventSource", Spy);
  Object.defineProperty(navigator, "sendBeacon", { value: sent, configurable: true });

  const page = await openPage();
  await page.add("Pay rent");
  await page.change("Pay rent", "Pay the rent");
  await page.markDone("Pay the rent");
  await page.show("Done");
  await page.remove("Pay the rent");
  expect(page.listed("Pay the rent")).toBe(false);
  expect(sent).not.toHaveBeenCalled();
});

test("[REQ-11.a] the page's HTML loads nothing from another address", () => {
  const html = new DOMParser().parseFromString(indexHtml, "text/html");
  const addresses = [...html.querySelectorAll("[src], link[href]")].map(
    (el) => el.getAttribute("src") ?? el.getAttribute("href") ?? "",
  );
  expect(addresses.filter((a) => /^(https?:)?\/\//i.test(a))).toEqual([]);
});

test("[REQ-11.b] a new browser can use the list at once, without signing in", async () => {
  const page = await openPage();
  await page.add("First task");
  expect(page.listed("First task")).toBe(true);
  expect(page.root.querySelector('input[type="password"]')).toBeNull();
});
