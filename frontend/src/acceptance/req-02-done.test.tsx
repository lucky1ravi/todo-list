import { expect, test } from "vitest";
import { browser, openPage, task, TOMORROW } from "./support/page";

test("[REQ-2.a] an open task marked done shows as done", async () => {
  browser.seed([task(1, "Pay rent"), task(2, "Buy stamps")]);
  const page = await openPage();
  await page.markDone("Pay rent");
  expect(page.isDone("Pay rent")).toBe(true);
  expect(page.isOpen("Buy stamps")).toBe(true);
});

test("[REQ-2.b] a done task marked not done is open again with the same title and date", async () => {
  browser.seed([task(1, "Renew the pass", TOMORROW, true)]);
  const page = await openPage();
  await page.markNotDone("Renew the pass");
  expect(page.isOpen("Renew the pass")).toBe(true);
  expect(browser.saved()).toEqual([task(1, "Renew the pass", TOMORROW, false)]);
});
