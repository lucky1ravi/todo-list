import { expect, test } from "vitest";
import { holdClock, pass, tap } from "../support/clock";
import { browser, openPage, settle, task } from "../support/page";

const both = [task(1, "Pay rent"), task(2, "Buy stamps")];

test("[REQ-1.b] a double tap on another task, after Cancel, does not delete it either", async () => {
  browser.seed(both);
  const page = await openPage();
  holdClock();
  tap(page.button("Delete Pay rent"));
  await pass(2000);
  tap(page.button("Cancel"));
  await pass(2000);
  tap(page.button("Delete Buy stamps"));
  await pass(300);
  tap(page.button("Delete task"));
  await pass(5000);
  await settle();
  expect(browser.saved()).toEqual(both);
  expect(page.queryButton("Delete task")).not.toBeNull();
});

test("[REQ-1.a] neither the second nor the third click of a quick triple click deletes the task", async () => {
  browser.seed(both);
  const page = await openPage();
  holdClock();
  tap(page.button("Delete Pay rent"));
  for (const count of [2, 3]) {
    await pass(100);
    const confirm = page.queryButton("Delete task");
    expect(confirm).not.toBeNull();
    tap(confirm!, count);
  }
  await pass(5000);
  await settle();
  expect(browser.saved()).toEqual(both);
  expect(page.queryButton("Delete task")).not.toBeNull();
});
