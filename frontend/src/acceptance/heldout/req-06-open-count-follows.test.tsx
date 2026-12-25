import { test } from "vitest";
import { browser, openPage, task } from "../support/page";

test("[REQ-6.a] the number follows adding and deleting", async () => {
  browser.seed([task(1, "One"), task(2, "Two")]);
  const page = await openPage();
  await page.add("Three");
  await page.says(/(?<!\d)3 open/);
  await page.remove("One");
  await page.says(/(?<!\d)2 open/);
});
