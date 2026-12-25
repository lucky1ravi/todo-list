import { expect, test } from "vitest";
import { browser, openPage, task, TOMORROW } from "./support/page";

const damaged = [task(1, "Fine"), { id: 2, due: "", done: false }];

test("[REQ-10.a] with full storage, adding says it was not saved and keeps the typed text", async () => {
  browser.seed([task(1, "Saved before")]);
  const page = await openPage();
  browser.full = true;
  await page.add("Buy stamps");
  await page.says(/not saved/i);
  expect(page.listed("Buy stamps")).toBe(false);
  expect(page.listed("Saved before")).toBe(true);
  expect(page.field("Title").value).toBe("Buy stamps");
});

test("[REQ-10.b] with blocked storage, the message shows and title and date stay in the form", async () => {
  browser.blocked = true;
  const page = await openPage();
  await page.add("Buy stamps", TOMORROW);
  await page.says(/not saved/i);
  expect(page.listed("Buy stamps")).toBe(false);
  expect(page.field("Title").value).toBe("Buy stamps");
  expect(page.field("Due date (optional)").value).toBe(TOMORROW);
});

test("[REQ-10.c] tasks that can't be read: the page says so and leaves the data", async () => {
  browser.seed(damaged);
  const page = await openPage();
  await page.says(/can[’']t be (read|shown)/i);
  expect(browser.saved()).toEqual(damaged);
});

test("[REQ-10.d] tasks that can't be read: adding is refused and the data stays", async () => {
  browser.seed(damaged);
  const page = await openPage();
  await page.add("Buy stamps");
  await page.says(/refused|not saved/i);
  expect(page.listed("Buy stamps")).toBe(false);
  expect(browser.saved()).toEqual(damaged);
});
