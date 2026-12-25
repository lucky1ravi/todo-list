import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { App } from "../../App";
import { browser, openPage, setToday, settle, task, TODAY } from "../../acceptance/support/page";
import { dueText, inListOrder, isPastDue, todayText } from "./rules";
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

test("a longer year is later, and tasks without a date come last, newest first", () => {
  const list = [task(1, "None"), task(2, "Far", "12031-01-01"), task(3, "Near", "9999-12-31"), task(4, "None, newer")];
  expect(list.sort(inListOrder).map(({ title }) => title)).toEqual(["Near", "Far", "None, newer", "None"]);
});

test("a year with a leading zero sorts by its value", () => {
  const list = [task(1, "Next year", "2032-01-01"), task(2, "Padded", "02031-03-14"), task(3, "Same day", "2031-03-14")];
  expect(list.sort(inListOrder).map(({ title }) => title)).toEqual(["Same day", "Padded", "Next year"]);
});

test("Escape closes the change form without saving, and goes back to Change", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  await page.startChange("Pay rent");
  expect(document.activeElement).toBe(page.field("New title"));
  page.type("New title", "Something else");
  await page.user.keyboard("{Escape}");
  expect(page.queryField("New title")).toBeNull();
  expect(document.activeElement).toBe(page.button("Change Pay rent"));
  expect(browser.saved()).toEqual([task(1, "Pay rent")]);
});

test("a half-typed date is refused in a change too", async () => {
  browser.seed([task(1, "Pay rent", "2031-03-14")]);
  const page = await openPage();
  await page.startChange("Pay rent");
  vi.spyOn(page.field("New due date (optional)"), "validity", "get").mockReturnValue({ badInput: true } as ValidityState);
  await page.click(page.button("Save"));
  expect(page.text()).toContain("The due date is not complete.");
  expect(browser.saved()).toEqual([task(1, "Pay rent", "2031-03-14")]);
});

test("when a change can't be saved, the form keeps the typed text", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  browser.full = true;
  await page.change("Pay rent", "Pay the rent");
  expect(page.text()).toContain('"Pay rent" was not changed');
  expect(page.field("New title").value).toBe("Pay the rent");
  expect(browser.saved()).toEqual([task(1, "Pay rent")]);
});

test("edit keeps the done state as saved at that moment", async () => {
  browser.seed([task(1, "Pay rent", "", true)]);
  await store.edit(1, "Pay the rent", "2031-03-14");
  expect(browser.saved()).toEqual([task(1, "Pay the rent", "2031-03-14", true)]);
});

test("a task deleted in another tab is not written again by a change", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  await page.startChange("Pay rent");
  browser.seed([]);
  page.type("New title", "Pay the rent");
  await page.click(page.button("Save"));
  expect(page.text()).toContain("this task was deleted in another tab");
  expect(page.queryField("New title")).toBeNull();
  expect(browser.saved()).toEqual([]);
});

test("today is the device's local date, also just after midnight", () => {
  expect(todayText(new Date(2031, 2, 4, 0, 5))).toBe("2031-03-04");
  expect(todayText(new Date(2031, 2, 4, 23, 55))).toBe("2031-03-04");
});

test("past due compares years by their value", () => {
  expect(isPastDue(task(1, "Far", "12031-01-01"), TODAY)).toBe(false);
  expect(isPastDue(task(2, "Old", "0099-12-31"), TODAY)).toBe(true);
  expect(isPastDue(task(3, "Padded today", "02031-03-14"), TODAY)).toBe(false);
});

test("a click after the date changed marks the task", async () => {
  browser.seed([task(1, "Pay rent", TODAY)]);
  const page = await openPage();
  expect(page.text()).toContain("(today)");
  setToday(15, 0, 1);
  await page.click(page.field("Title"));
  expect(page.pastDue("Pay rent")).toBe(true);
});

test("returning reads the tasks again, and keeps typed text and the keyboard's place", async () => {
  browser.seed([task(1, "First", "2031-03-20"), task(2, "Second", "2031-03-21")]);
  const page = await openPage();
  page.type("Title", "Half typed");
  const button = page.button("Change First");
  button.focus();
  browser.seed([task(1, "First", "2031-03-22"), task(2, "Second", "2031-03-21")]);
  window.dispatchEvent(new Event("focus"));
  await settle();
  expect(page.order(["First", "Second"])).toEqual(["Second", "First"]);
  expect(document.activeElement).toBe(button);
  expect(page.field("Title").value).toBe("Half typed");
});

test("the page starts on All, and shows which view is chosen", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  expect(page.button("All").getAttribute("aria-current")).toBe("page");
  await page.show("Done");
  expect(page.button("Done").getAttribute("aria-current")).toBe("page");
  expect(page.button("All").getAttribute("aria-current")).toBeNull();
  page.close();
  expect((await openPage()).button("All").getAttribute("aria-current")).toBe("page");
});

test("tasks that can't be read give no count, and are not called none", async () => {
  browser.seed([task(1, "")]);
  const page = await openPage();
  expect(page.text()).toContain("can't be read");
  expect(page.text()).not.toMatch(/\d open|no tasks/);
});

test("a task being changed stays in sight when another tab marks it done", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  await page.show("Open");
  await page.startChange("Pay rent");
  page.type("New title", "Half typed");
  browser.seed([task(1, "Pay rent", "", true)]);
  window.dispatchEvent(new Event("focus"));
  await settle();
  expect(page.field("New title").value).toBe("Half typed");
  expect(page.text()).toContain("0 open");
});

test("the delete question starts on Cancel, keeps the keyboard, and Escape keeps the task", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  await page.askDelete("Pay rent");
  const cancel = page.button("Cancel");
  expect(document.activeElement).toBe(cancel);
  await page.user.tab();
  expect(document.activeElement).toBe(page.button("Delete task"));
  await page.user.tab();
  expect(document.activeElement).toBe(cancel);
  await page.user.keyboard("{Escape}");
  expect(page.queryButton("Delete task")).toBeNull();
  expect(document.activeElement).toBe(page.button("Delete Pay rent"));
  expect(browser.saved()).toEqual([task(1, "Pay rent")]);
});

test("deleting a task already deleted in another tab gives no message", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  await page.askAndRead("Pay rent");
  browser.seed([]);
  await page.click(page.button("Delete task"));
  expect(page.listed("Pay rent")).toBe(false);
  expect(page.text()).not.toContain("not saved");
});

test("a slow double click does not delete, also after the wait", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  await page.askAndRead("Pay rent");
  fireEvent.click(page.button("Delete task"), { detail: 2 });
  await settle();
  expect(browser.saved()).toEqual([task(1, "Pay rent")]);
  expect(page.queryButton("Delete task")).not.toBeNull();
});

test("when a delete can't be saved, the task stays and the page says so", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  browser.full = true;
  await page.remove("Pay rent");
  expect(page.text()).toContain('"Pay rent" was not deleted');
  expect(page.listed("Pay rent")).toBe(true);
  expect(browser.saved()).toEqual([task(1, "Pay rent")]);
});

test("with blocked storage the page says the tasks can't be shown, and a try is not saved", async () => {
  browser.blocked = true;
  const page = await openPage();
  expect(page.text()).toContain("Your saved tasks can't be shown.");
  await page.add("Pay rent");
  expect(page.text()).toContain('The change was not saved: "Pay rent" was not added.');
  expect(page.text()).not.toContain("The list shows what is really saved.");
});

test("tasks unreadable at opening refuse changes until a reload, even if they read well again", async () => {
  browser.seed([task(1, "")]);
  const page = await openPage();
  browser.seed([]);
  window.dispatchEvent(new Event("focus"));
  await settle();
  await page.add("Pay rent");
  expect(page.text()).toContain('Change refused: "Pay rent" was not added.');
  expect(page.field("Title").value).toBe("Pay rent");
  expect(browser.saved()).toEqual([]);
});

test("a task damaged while the page is open refuses the change and keeps the last list", async () => {
  browser.seed([task(1, "Pay rent")]);
  const page = await openPage();
  const damaged = [task(1, "Pay rent"), task(2, "")];
  browser.seed(damaged);
  await page.markDone("Pay rent");
  expect(page.text()).toContain('Change refused: "Pay rent" was not marked done.');
  expect(page.isOpen("Pay rent")).toBe(true);
  expect(browser.saved()).toEqual(damaged);
});

test("a failed add shows the list as it is saved now", async () => {
  const page = await openPage();
  browser.seed([task(1, "From another tab")]);
  browser.full = true;
  await page.add("Pay rent");
  expect(page.listed("From another tab")).toBe(true);
  expect(page.text()).toContain("The list shows what is really saved.");
});

const three = () => [task(1, "First", "2031-03-20"), task(2, "Second", "2031-03-21"), task(3, "Third", "2031-03-22")];

test("a task that leaves the view hands the keyboard to the next one, or the one before", async () => {
  browser.seed(three());
  const page = await openPage();
  await page.show("Open");
  await page.markDone("Second");
  expect(document.activeElement).toBe(page.button("Mark done: Third"));
  await page.markDone("Third");
  expect(document.activeElement).toBe(page.button("Mark done: First"));
  await page.markDone("First");
  expect(document.activeElement).toBe(page.button("Open"));
});

test("after a delete the keyboard is on the next task, also when it was deleted elsewhere", async () => {
  browser.seed(three());
  const page = await openPage();
  await page.remove("First");
  expect(document.activeElement).toBe(page.button("Mark done: Second"));
  await page.startChange("Second");
  browser.seed([task(3, "Third", "2031-03-22")]);
  await page.click(page.button("Save"));
  expect(document.activeElement).toBe(page.button("Mark done: Third"));
});

test("a double click on the round button changes one task only", async () => {
  browser.seed(three());
  const page = await openPage();
  await page.show("Open");
  await page.user.click(page.button("Mark done: First"));
  await settle();
  // In a real browser the next task has moved up under the pointer by now.
  fireEvent.click(page.button("Mark done: Second"), { detail: 2 });
  await settle();
  expect(browser.saved().map(({ done }) => done)).toEqual([true, false, false]);
});

test("a held Enter does nothing more on a button or in a field", async () => {
  browser.seed(three());
  const page = await openPage();
  await page.show("Open");
  page.button("Mark done: First").focus();
  await page.user.keyboard("{Enter>}");
  await settle();
  expect(fireEvent.keyDown(document.activeElement!, { key: "Enter", repeat: true })).toBe(false);
  expect(fireEvent.keyDown(page.field("Title"), { key: "Enter", repeat: true })).toBe(false);
  expect(fireEvent.keyDown(page.field("Title"), { key: "Enter" })).toBe(true);
});

test("a second Add task or Save is ignored while the first is running", async () => {
  const page = await openPage();
  page.type("Title", "Pay rent");
  const form = page.field("Title").closest("form")!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  await settle();
  expect(browser.saved()).toEqual([task(1, "Pay rent")]);

  await page.startChange("Pay rent");
  page.type("New title", "Pay the rent");
  const edit = vi.spyOn(store, "edit");
  const change = page.field("New title").closest("form")!;
  fireEvent.submit(change);
  fireEvent.submit(change);
  await settle();
  expect(edit).toHaveBeenCalledTimes(1);
  edit.mockRestore();
});
