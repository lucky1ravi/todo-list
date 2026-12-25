import { expect, test } from "vitest";
import { browser, openPage, task } from "../support/page";

test("[REQ-3.b] a change to 201 characters is not saved either, and the page names the limit", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  await page.change("Pay rent", "b".repeat(201));
  await page.says(/(?<!\d)200(?!\d)/);
  expect(browser.saved()).toEqual([task(1, "Pay rent")]);
});
