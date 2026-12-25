import { fireEvent } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { browser, openPage, settle } from "./support/page";

test("[REQ-12.b] a task added after the connection is lost is saved", async () => {
  const page = await openPage();
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
  fireEvent(window, new Event("offline"));
  await settle();
  await page.add("Written offline");
  expect(page.listed("Written offline")).toBe(true);
  expect(browser.saved().map((t) => t.title)).toEqual(["Written offline"]);
  vi.restoreAllMocks();
});
