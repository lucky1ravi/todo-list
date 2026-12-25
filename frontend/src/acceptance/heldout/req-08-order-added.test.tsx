import { expect, test } from "vitest";
import { openPage, TOMORROW } from "../support/page";

test("[REQ-8.a] added tasks are ordered by date, newest first among equals, also in the Open view", async () => {
  const page = await openPage();
  await page.add("No date, first");
  await page.add("Next year", "2032-01-01");
  await page.add("Tomorrow, first", TOMORROW);
  await page.add("No date, second");
  await page.add("Tomorrow, second", TOMORROW);
  const all = ["No date, first", "Next year", "Tomorrow, first", "No date, second", "Tomorrow, second"];
  const expected = ["Tomorrow, second", "Tomorrow, first", "Next year", "No date, second", "No date, first"];
  expect(page.order(all)).toEqual(expected);
  await page.show("Open");
  expect(page.order(all)).toEqual(expected);
});
