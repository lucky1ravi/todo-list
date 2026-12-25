import { expect, test } from "vitest";
import { browser, openPage } from "./support/page";

test("[REQ-13.c] add, change, mark, filter and delete all work with a mouse", async () => {
  const page = await openPage();
  await page.user.click(page.field("Title"));
  await page.user.keyboard("Buy stamps");
  await page.click(page.button("Add task"));
  await page.change("Buy stamps", "Buy ten stamps");
  await page.markDone("Buy ten stamps");
  await page.show("Done");
  expect(page.listed("Buy ten stamps")).toBe(true);
  await page.remove("Buy ten stamps");
  expect(page.listed("Buy ten stamps")).toBe(false);
  expect(browser.saved()).toEqual([]);
});
