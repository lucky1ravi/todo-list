import { afterEach, expect, test } from "vitest";
import { browser, openPage, setToday, task, TODAY } from "../support/page";

// The tests run in Node, whose types the app does not load.
const { env } = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process;
const zone = env.TZ;
afterEach(() => {
  if (zone === undefined) delete env.TZ;
  else env.TZ = zone;
});

test("[REQ-7.a] just after midnight in India, yesterday's task is marked and today's is not", async () => {
  env.TZ = "Asia/Kolkata";
  setToday(15, 0, 30);
  browser.seed([task(1, "Yesterday", TODAY), task(2, "Today", "2031-03-15")]);
  const page = await openPage();
  expect(page.pastDue("Yesterday")).toBe(true);
  expect(page.pastDue("Today")).toBe(false);
});

test("[REQ-7.d] after the date changes, choosing a view marks the task", async () => {
  browser.seed([task(1, "Pay rent", TODAY)]);
  const page = await openPage();
  expect(page.pastDue("Pay rent")).toBe(false);
  setToday(15);
  await page.show("Open");
  expect(page.pastDue("Pay rent")).toBe(true);
});
