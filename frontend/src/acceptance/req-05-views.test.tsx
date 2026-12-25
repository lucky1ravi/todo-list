import { expect, test } from "vitest";
import { browser, openPage, task } from "./support/page";

test("[REQ-5.a] Open and Done show only their own tasks, and All shows both", async () => {
  browser.seed([task(1, "Open one"), task(2, "Done one", "", true)]);
  const page = await openPage();
  await page.show("Open");
  expect([page.listed("Open one"), page.listed("Done one")]).toEqual([true, false]);
  await page.show("Done");
  expect([page.listed("Open one"), page.listed("Done one")]).toEqual([false, true]);
  await page.show("All");
  expect([page.listed("Open one"), page.listed("Done one")]).toEqual([true, true]);
});

test("[REQ-5.b] an empty Done view says there are no tasks to show", async () => {
  browser.seed([task(1, "Open one")]);
  const page = await openPage();
  await page.show("Done");
  await page.says(/no tasks/i);
  expect(page.listed("Open one")).toBe(false);
});

test("[REQ-5.c] a task marked done in the Open view leaves it and appears under Done", async () => {
  browser.seed([task(1, "Pay rent"), task(2, "Buy stamps")]);
  const page = await openPage();
  await page.show("Open");
  await page.markDone("Pay rent");
  expect(page.listed("Pay rent")).toBe(false);
  expect(page.listed("Buy stamps")).toBe(true);
  await page.show("Done");
  expect(page.listed("Pay rent")).toBe(true);
});
