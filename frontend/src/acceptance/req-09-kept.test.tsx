import { expect, test } from "vitest";
import { browser, openPage, task, TOMORROW, useOtherBrowser } from "./support/page";

test("[REQ-9.a] titles, dates and done state are there after the page is closed and opened", async () => {
  const page = await openPage();
  await page.add("Pay rent", TOMORROW);
  await page.add("Buy stamps");
  await page.markDone("Buy stamps");
  page.close();
  const again = await openPage();
  expect(again.isOpen("Pay rent")).toBe(true);
  expect(again.row("Pay rent").textContent).toMatch(/15 Mar(ch)? 2031/);
  expect(again.isDone("Buy stamps")).toBe(true);
});

test("[REQ-9.b] a task added in each of two tabs: both are listed after a reload", async () => {
  const one = await openPage();
  const two = await openPage();
  await one.add("From tab one");
  await two.add("From tab two");
  one.close();
  two.close();
  const again = await openPage();
  expect(again.listed("From tab one")).toBe(true);
  expect(again.listed("From tab two")).toBe(true);
});

test("[REQ-9.c] another browser does not show this browser's tasks", async () => {
  const page = await openPage();
  await page.add("Only here");
  expect(page.listed("Only here")).toBe(true);
  page.close();
  useOtherBrowser();
  const other = await openPage();
  expect(other.listed("Only here")).toBe(false);
});

test("[REQ-9.e] deleted in one tab, then changed in the other: it stays deleted", async () => {
  browser.seed([task(1, "Doomed"), task(2, "Stays")]);
  const one = await openPage();
  const two = await openPage();
  await two.startChange("Doomed");
  await one.remove("Doomed");
  // The other tab may already have closed its form; if not, it saves.
  if (two.queryField("New title")) {
    two.type("New title", "Back again");
    await two.click(two.button("Save"));
  }
  expect(browser.saved()).toEqual([task(2, "Stays")]);
});

test("[REQ-9.d] renamed in one tab and then in the other: the later title wins", async () => {
  browser.seed([task(1, "Original")]);
  const one = await openPage();
  const two = await openPage();
  await two.startChange("Original");
  await one.change("Original", "Earlier title");
  two.type("New title", "Later title");
  await two.click(two.button("Save"));
  one.close();
  two.close();
  const again = await openPage();
  expect(again.listed("Later title")).toBe(true);
  expect(again.rows()).toHaveLength(1);
});
