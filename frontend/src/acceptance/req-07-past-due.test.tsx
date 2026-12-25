import { fireEvent } from "@testing-library/react";
import { expect, test } from "vitest";
import { browser, openPage, setToday, settle, task, TODAY, YESTERDAY } from "./support/page";

test("[REQ-7.a] an open task due yesterday is marked as past due", async () => {
  browser.seed([task(1, "Pay rent", YESTERDAY)]);
  const page = await openPage();
  expect(page.pastDue("Pay rent")).toBe(true);
});

test("[REQ-7.b] a task due today, one without a date and a done old one are not marked", async () => {
  browser.seed([task(1, "Due today", TODAY), task(2, "No date"), task(3, "Done late", YESTERDAY, true)]);
  const page = await openPage();
  expect(page.pastDue("Due today")).toBe(false);
  expect(page.pastDue("No date")).toBe(false);
  expect(page.pastDue("Done late")).toBe(false);
});

test("[REQ-7.c] the mark goes when the task is done or its date moves to today", async () => {
  browser.seed([task(1, "Finish me", YESTERDAY), task(2, "Move me", YESTERDAY)]);
  const page = await openPage();
  expect(page.pastDue("Finish me")).toBe(true);
  await page.markDone("Finish me");
  expect(page.pastDue("Finish me")).toBe(false);
  await page.change("Move me", "Move me", TODAY);
  expect(page.pastDue("Move me")).toBe(false);
});

test("[REQ-7.d] after the date changes, returning to the page marks the task", async () => {
  browser.seed([task(1, "Pay rent", TODAY)]);
  const page = await openPage();
  expect(page.pastDue("Pay rent")).toBe(false);
  setToday(15);
  fireEvent(document, new Event("visibilitychange"));
  fireEvent(window, new Event("focus"));
  fireEvent(window, new Event("pageshow"));
  await settle();
  expect(page.pastDue("Pay rent")).toBe(true);
});
