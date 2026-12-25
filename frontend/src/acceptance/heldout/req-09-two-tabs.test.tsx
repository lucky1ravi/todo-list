import { expect, test } from "vitest";
import { browser, openPage, task } from "../support/page";

test("[REQ-9.b] different tasks changed in two tabs without a reload: both changes stay", async () => {
  browser.seed([task(1, "First"), task(2, "Second")]);
  const one = await openPage();
  const two = await openPage();
  await one.markDone("First");
  await two.change("Second", "Second, renamed");
  expect(browser.saved()).toEqual([task(1, "First", "", true), task(2, "Second, renamed")]);
});
