import { expect, test } from "vitest";
import { holdClock, pass, tap } from "./support/clock";
import { browser, openPage, settle, task } from "./support/page";

test("[REQ-2.a] after a double tap, a press on purpose still deletes the task", async () => {
  browser.seed([task(1, "Pay rent"), task(2, "Buy stamps")]);
  const page = await openPage();
  holdClock();
  tap(page.button("Delete Pay rent"));
  await pass(150);
  tap(page.button("Delete task"), 2);
  await pass(1500);
  tap(page.button("Delete task"));
  await settle();
  expect(browser.saved()).toEqual([task(2, "Buy stamps")]);
  expect(page.listed("Pay rent")).toBe(false);
});

test("[REQ-2.b] one press on Delete task, after reading the question, deletes the task", async () => {
  browser.seed([task(1, "Pay rent"), task(2, "Buy stamps")]);
  const page = await openPage();
  holdClock();
  tap(page.button("Delete Pay rent"));
  await pass(1500);
  tap(page.button("Delete task"));
  await settle();
  expect(browser.saved()).toEqual([task(2, "Buy stamps")]);
  expect(page.listed("Pay rent")).toBe(false);
});
