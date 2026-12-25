import { within } from "@testing-library/react";
import { expect, test } from "vitest";
import indexHtml from "../../index.html?raw";
import { browser, openPage } from "./support/page";

test('[REQ-15.a] the heading and the browser tab read "To-do list"', async () => {
  document.title = new DOMParser().parseFromString(indexHtml, "text/html").title;
  const page = await openPage();
  const heading = within(page.root).getByRole("heading", { level: 1 });
  expect(heading.textContent?.trim()).toBe("To-do list");
  expect(document.title).toBe("To-do list");
});

test("[REQ-15.b] a refused title and a failed save are told in English", async () => {
  const page = await openPage();
  await page.add("");
  await page.says(/title is needed/i);
  browser.full = true;
  await page.add("Buy stamps");
  await page.says(/the change was not saved/i);
});
