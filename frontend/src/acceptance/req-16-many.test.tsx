import { expect, test } from "vitest";
import { browser, openPage, task } from "./support/page";

test("[REQ-16.a] 999 saved tasks and one added: all 1,000 are listed after a reload", { timeout: 60_000 }, async () => {
  browser.seed(Array.from({ length: 999 }, (_, i) => task(i + 1, `Task ${i + 1}`)));
  const page = await openPage();
  // Fields and the button are found without searching the 1,000 rows by role, which is slow.
  page.type("Title", "The thousandth");
  const add = [...page.root.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Add task");
  expect(add).toBeDefined();
  await page.click(add!);
  page.close();
  const again = await openPage();
  const tasks = again.rows().filter((li) => /Task \d|The thousandth/.test(li.textContent ?? ""));
  expect(tasks).toHaveLength(1000);
  expect(browser.saved()).toHaveLength(1000);
});
