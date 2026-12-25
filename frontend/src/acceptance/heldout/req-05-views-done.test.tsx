import { expect, test } from "vitest";
import { browser, openPage, task } from "../support/page";

test("[REQ-5.c] a task marked not done in the Done view leaves it and appears under Open", async () => {
  browser.seed([task(1, "Pay rent", "", true), task(2, "Buy stamps", "", true)]);
  const page = await openPage();
  await page.show("Done");
  await page.markNotDone("Pay rent");
  expect(page.listed("Pay rent")).toBe(false);
  expect(page.listed("Buy stamps")).toBe(true);
  await page.show("Open");
  expect(page.listed("Pay rent")).toBe(true);
});
