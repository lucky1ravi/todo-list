/**
 * A person's way through the product in a real browser, with an accessibility check of
 * every screen on the way (WCAG 2.2 AA, as far as a program can tell).
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function accessible(page: Page, screen: string) {
  const found = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const problems = found.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length} places)`);
  expect(problems, `accessibility of ${screen}`).toEqual([]);
}

test("the page opens, and everyone can use it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await accessible(page, "the first page");
});
