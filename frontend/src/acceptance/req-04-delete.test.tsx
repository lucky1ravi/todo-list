import { within } from "@testing-library/react";
import { expect, test } from "vitest";
import { browser, openPage, task } from "./support/page";

test("[REQ-4.a] a confirmed delete removes the task from every view, also after a reload", async () => {
  browser.seed([task(1, "Pay rent", "", true), task(2, "Buy stamps")]);
  const page = await openPage();
  await page.askDelete("Pay rent");
  expect(within(page.root).queryByRole("dialog") ?? within(page.root).queryByRole("alertdialog")).not.toBeNull();
  expect(browser.saved()).toHaveLength(2);
  await page.click(page.button("Delete task"));
  for (const view of ["All", "Open", "Done"] as const) {
    await page.show(view);
    expect(page.listed("Pay rent")).toBe(false);
  }
  page.close();
  const again = await openPage();
  expect(again.listed("Pay rent")).toBe(false);
  expect(again.listed("Buy stamps")).toBe(true);
});

test("[REQ-4.b] a cancelled delete leaves the task unchanged", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  await page.askDelete("Pay rent");
  await page.click(page.button("Cancel"));
  expect(page.queryButton("Delete task")).toBeNull();
  expect(page.listed("Pay rent")).toBe(true);
  expect(browser.saved()).toEqual([task(1, "Pay rent")]);
});
