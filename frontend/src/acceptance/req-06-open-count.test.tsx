import { expect, test } from "vitest";
import { browser, openPage, task } from "./support/page";

test("[REQ-6.a] every view shows 3 open", async () => {
  browser.seed([task(1, "One"), task(2, "Two"), task(3, "Three"), task(4, "Four", "", true)]);
  const page = await openPage();
  for (const view of ["All", "Open", "Done"] as const) {
    await page.show(view);
    expect(page.text()).toMatch(/(?<!\d)3 open/);
  }
});

test("[REQ-6.b] marking the only open task done shows 0 open", async () => {
  browser.seed([task(1, "One")]);
  const page = await openPage();
  await page.says(/(?<!\d)1 open/);
  await page.markDone("One");
  await page.says(/(?<!\d)0 open/);
});
