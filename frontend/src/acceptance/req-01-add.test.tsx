import { expect, test } from "vitest";
import { openPage } from "./support/page";

test("[REQ-1.a] a task without a date is listed as not done, with no date", async () => {
  const page = await openPage();
  await page.add("Pay rent");
  expect(page.isOpen("Pay rent")).toBe(true);
  expect(page.row("Pay rent").textContent).toMatch(/no due date/i);
  expect(page.field("Title").value).toBe("");
});

test("[REQ-1.b] a date in the past is accepted and listed", async () => {
  const page = await openPage();
  await page.add("File the return", "2020-01-05");
  expect(page.row("File the return").textContent).toMatch(/5 Jan(uary)? 2020/);
});

test("[REQ-1.c] an empty title is refused with a message", async () => {
  const page = await openPage();
  await page.add("");
  await page.says(/title is needed/i);
  expect(page.rows()).toHaveLength(0);
});

test("[REQ-1.d] 201 characters are refused, and the typed text stays", async () => {
  const page = await openPage();
  const long = "a".repeat(201);
  await page.add(long);
  await page.says(/(?<!\d)200(?!\d)/);
  expect(page.rows()).toHaveLength(0);
  expect(page.field("Title").value).toBe(long);
});
