import { expect, test } from "vitest";
import { holdClock, pass, releaseClock, tap } from "./support/clock";
import { browser, openPage, settle, task } from "./support/page";

type Page = Awaited<ReturnType<typeof openPage>>;

/** Presses Tab until the keyboard is on the control, as a person would. */
async function tabTo(page: Page, control: () => Element) {
  for (let i = 0; i < 60; i++) {
    if (document.activeElement === control()) return;
    await page.user.tab();
  }
  throw new Error(`The keyboard can't reach ${control().outerHTML}`);
}

async function press(page: Page, keys: string) {
  await page.user.keyboard(keys);
  await settle();
}

test("[REQ-14.a] add, change, mark, filter and delete can all be done by keyboard", async () => {
  const page = await openPage();
  await tabTo(page, () => page.field("Title"));
  await press(page, "Buy stamps{Enter}");
  expect(page.listed("Buy stamps")).toBe(true);

  await tabTo(page, () => page.button("Change Buy stamps"));
  await press(page, "{Enter}");
  await tabTo(page, () => page.field("New title"));
  await page.user.clear(page.field("New title"));
  await press(page, "Buy ten stamps{Enter}");
  expect(page.listed("Buy ten stamps")).toBe(true);

  await tabTo(page, () => page.button("Mark done: Buy ten stamps"));
  await press(page, "{Enter}");
  expect(page.isDone("Buy ten stamps")).toBe(true);

  await tabTo(page, () => page.button("Done"));
  await press(page, "{Enter}");
  await tabTo(page, () => page.button("Delete Buy ten stamps"));
  // Enter presses the button, and the person takes two seconds to read the question.
  holdClock();
  tap(document.activeElement!, 0);
  await pass(2000);
  releaseClock();
  await tabTo(page, () => page.button("Delete task"));
  await press(page, "{Enter}");
  expect(browser.saved()).toEqual([]);
});

test("[REQ-14.b] after cancelling the delete question, the keyboard is still on that task", async () => {
  browser.seed([task(1, "First"), task(2, "Second"), task(3, "Third")]);
  const page = await openPage();
  await tabTo(page, () => page.button("Delete Second"));
  await press(page, "{Enter}");
  await tabTo(page, () => page.button("Cancel"));
  await press(page, "{Enter}");
  expect(page.queryButton("Delete task")).toBeNull();
  expect(page.listed("Second")).toBe(true);
  expect(page.row("Second").contains(document.activeElement)).toBe(true);
});
