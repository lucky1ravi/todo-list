import { expect, test } from "vitest";
import { holdClock, pass, tap } from "./support/clock";
import { browser, openPage, settle, task } from "./support/page";

/** The first press on Delete opens the question, and the second lands on "Delete task". */
async function doublePress(secondCount: number) {
  browser.seed([task(1, "Pay rent"), task(2, "Buy stamps")]);
  const page = await openPage();
  holdClock();
  tap(page.button("Delete Pay rent"));
  await pass(150);
  tap(page.button("Delete task"), secondCount);
  await pass(5000);
  await settle();
  return page;
}

function expectStillAsking(page: Awaited<ReturnType<typeof openPage>>) {
  expect(browser.saved()).toEqual([task(1, "Pay rent"), task(2, "Buy stamps")]);
  expect(page.listed("Pay rent")).toBe(true);
  expect(page.queryButton("Delete task")).not.toBeNull();
}

test("[REQ-1.a] the second click of a double click does not delete the task", async () => {
  expectStillAsking(await doublePress(2));
});

test("[REQ-1.b] a second tap that the phone counts as a single one does not delete the task", async () => {
  expectStillAsking(await doublePress(1));
});
