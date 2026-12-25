import { expect, test } from "vitest";
import { browser, openPage } from "../support/page";

test("[REQ-1.c] a title of only spaces is refused", async () => {
  const page = await openPage();
  await page.add("    ");
  await page.says(/title is needed/i);
  expect(page.rows()).toHaveLength(0);
  expect(browser.saved()).toHaveLength(0);
});

test("[REQ-1.d] 200 characters with spaces around them are accepted and saved without the spaces", async () => {
  const page = await openPage();
  const title = "😀".repeat(200);
  await page.add(`  ${title}  `);
  expect(page.listed(title)).toBe(true);
  expect(browser.saved().map((t) => t.title)).toEqual([title]);
});
