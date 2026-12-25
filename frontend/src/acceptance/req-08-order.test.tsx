import { expect, test } from "vitest";
import { browser, openPage, task, TOMORROW, YESTERDAY } from "./support/page";

test("[REQ-8.a] the order is yesterday, tomorrow, no date", async () => {
  browser.seed([task(1, "Someday"), task(2, "Soon", TOMORROW), task(3, "Late", YESTERDAY)]);
  const page = await openPage();
  expect(page.order(["Someday", "Soon", "Late"])).toEqual(["Late", "Soon", "Someday"]);
});

test("[REQ-8.b] changing the older of two tasks with one date does not move it up", async () => {
  browser.seed([task(1, "Older", TOMORROW), task(2, "Newer", TOMORROW)]);
  const page = await openPage();
  await page.change("Older", "Older, changed");
  expect(page.order(["Older, changed", "Newer"])).toEqual(["Newer", "Older, changed"]);
});
