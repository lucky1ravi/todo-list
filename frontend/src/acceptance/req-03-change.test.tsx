import { expect, test } from "vitest";
import { browser, openPage, task, TOMORROW } from "./support/page";

test("[REQ-3.a] a new title and date are listed, and a done task stays done", async () => {
  browser.seed([task(1, "Pay rent", TOMORROW, true)]);
  const page = await openPage();
  await page.change("Pay rent", "Pay rent for April", "2031-04-02");
  expect(page.row("Pay rent for April").textContent).toMatch(/2 Apr(il)? 2031/);
  expect(page.isDone("Pay rent for April")).toBe(true);
  expect(page.listed("Pay rent")).toBe(false);
});

test("[REQ-3.b] an emptied title is not saved, and the page says a title is needed", async () => {
  browser.seed([task(1, "Pay rent", TOMORROW)]);
  const page = await openPage();
  await page.change("Pay rent", "   ");
  await page.says(/title is needed/i);
  expect(browser.saved()).toEqual([task(1, "Pay rent", TOMORROW)]);
});

test("[REQ-3.c] a cancelled change leaves the task as it was", async () => {
  browser.seed([task(1, "Pay rent", TOMORROW)]);
  const page = await openPage();
  await page.startChange("Pay rent");
  page.type("New title", "Something else");
  page.type("New due date (optional)", "");
  await page.click(page.button("Cancel"));
  expect(page.listed("Pay rent")).toBe(true);
  expect(page.queryField("New title")).toBeNull();
  expect(browser.saved()).toEqual([task(1, "Pay rent", TOMORROW)]);
});
