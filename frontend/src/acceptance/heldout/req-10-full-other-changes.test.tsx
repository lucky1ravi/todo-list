import { expect, test } from "vitest";
import { browser, openPage, task, TOMORROW } from "../support/page";

test("[REQ-10.a] with full storage, a change, a mark and a delete are not shown as done", async () => {
  browser.seed([task(1, "Pay rent", TOMORROW)]);
  const page = await openPage();
  browser.full = true;

  await page.markDone("Pay rent");
  await page.says(/not saved/i);
  expect(page.isOpen("Pay rent")).toBe(true);

  await page.change("Pay rent", "Changed");
  await page.says(/not saved/i);
  expect(page.field("New title").value).toBe("Changed");
  await page.click(page.button("Cancel"));
  expect(page.listed("Pay rent")).toBe(true);
  expect(page.listed("Changed")).toBe(false);

  await page.remove("Pay rent");
  await page.says(/not saved/i);
  expect(page.listed("Pay rent")).toBe(true);
  expect(browser.saved()).toEqual([task(1, "Pay rent", TOMORROW)]);
});
