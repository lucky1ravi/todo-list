import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { App } from "../../App";
import { browser, openPage, task } from "../../acceptance/support/page";
import { dueText } from "./rules";
import * as store from "./store";

test("the page opens with its heading", () => {
  render(<App />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("To-do list");
});

test("a title is saved without outer spaces, and 200 characters are allowed", async () => {
  const page = await openPage();
  const title = "😀".repeat(200);
  await page.add(`  ${title}  `, "2031-03-14");
  expect(browser.saved()).toEqual([{ id: 1, title, due: "2031-03-14", done: false }]);
  expect(page.field("Title").value).toBe("");
});

test.each([
  ["   ", "A title is needed."],
  ["x".repeat(201), "This title has 201 characters. The limit is 200."],
])("a refused title stays in the form with the reason", async (typed, reason) => {
  const page = await openPage();
  await page.add(typed);
  expect(page.text()).toContain(reason);
  expect(page.field("Title").value).toBe(typed);
  expect(browser.saved()).toEqual([]);
});

test("a half-typed date is refused", async () => {
  const page = await openPage();
  vi.spyOn(page.field("Due date (optional)"), "validity", "get").mockReturnValue({ badInput: true } as ValidityState);
  await page.add("Pay rent");
  expect(page.text()).toContain("The due date is not complete.");
  expect(page.field("Title").value).toBe("Pay rent");
  expect(browser.saved()).toEqual([]);
});

test("when storage is full, nothing is listed and the typed text stays", async () => {
  const page = await openPage();
  browser.full = true;
  await page.add("Pay rent");
  expect(page.text()).toContain("The change was not saved");
  expect(page.listed("Pay rent")).toBe(false);
  expect(page.field("Title").value).toBe("Pay rent");
});

test("only the first task asks the browser to keep the data", async () => {
  const persist = vi.spyOn(navigator.storage, "persist");
  const page = await openPage();
  await page.add("First");
  await page.add("Second");
  expect(persist).toHaveBeenCalledTimes(1);
  persist.mockRestore();
});

test("with a damaged task nothing is listed or written", async () => {
  const damaged = [task(1, "")];
  browser.seed(damaged);
  await expect(store.load()).rejects.toThrow("can't be read");
  await expect(store.add({ title: "New", due: "", done: false })).rejects.toThrow("can't be read");
  expect(browser.saved()).toEqual(damaged);
});

test("due dates are written in words, also for unusual years", () => {
  expect(dueText("")).toBe("No due date");
  expect(dueText("2031-03-14")).toContain("14 Mar 2031");
  expect(dueText("0099-03-14")).not.toContain("1999");
  expect(dueText("12031-03-14")).toContain("12031");
});

test("setDone writes the wanted state, also when it is saved already", async () => {
  browser.seed([task(1, "Pay rent", "2031-03-14", true)]);
  await store.setDone(1, true);
  expect(browser.saved()).toEqual([task(1, "Pay rent", "2031-03-14", true)]);
});

test("a task deleted in another tab is not written again, and leaves the list", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  browser.seed([]);
  await page.markDone("Pay rent");
  expect(page.text()).toContain("this task was deleted in another tab");
  expect(page.listed("Pay rent")).toBe(false);
  expect(browser.saved()).toEqual([]);
});

test("when a mark can't be saved, the task stays open and the page says so", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  browser.full = true;
  await page.markDone("Pay rent");
  expect(page.text()).toContain('"Pay rent" was not marked done');
  expect(page.isOpen("Pay rent")).toBe(true);
});
