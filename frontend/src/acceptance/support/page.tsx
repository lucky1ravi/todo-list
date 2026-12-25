/**
 * How the tests use the page: by the names that the approved screens give the fields and
 * buttons. The date is fixed, and every test starts with an empty browser of its own.
 */
import { act, fireEvent, render, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { holdClock, pass, releaseClock, tap } from "./clock";
import { databaseIdle, FakeIndexedDB } from "./fakeIndexedDB";

export let browser = new FakeIndexedDB();

// The same object for the whole file, so it also works if the page keeps a reference to it.
const indexedDBOfThisTest = { open: (name: string, version?: number) => browser.open(name, version) };
Object.defineProperty(globalThis, "indexedDB", { value: indexedDBOfThisTest, configurable: true, writable: true });

// Parts of a real browser that jsdom leaves out.
Object.defineProperty(navigator, "storage", {
  value: { persist: async () => true, persisted: async () => true },
  configurable: true,
});
Element.prototype.scrollIntoView ??= function () {};
window.scrollBy = () => {};
window.scrollTo = () => {};
if (typeof HTMLDialogElement !== "undefined") {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
}

/** A day in March 2031, at noon by the device's clock unless said otherwise. */
export function setToday(day: number, hour = 12, minute = 0) {
  vi.setSystemTime(new Date(2031, 2, day, hour, minute));
}
export const YESTERDAY = "2031-03-13";
export const TODAY = "2031-03-14";
export const TOMORROW = "2031-03-15";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  setToday(14);
  browser = new FakeIndexedDB();
});
afterEach(() => {
  vi.useRealTimers();
});

export function useOtherBrowser() {
  browser = new FakeIndexedDB();
}

export const task = (id: number, title: string, due = "", done = false) => ({ id, title, due, done });

export async function settle() {
  await act(async () => {
    await databaseIdle();
  });
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Opens the page. Each call is one tab; `close` and another call is a reload. */
export async function openPage() {
  // Imported here, so that the database above is in place first.
  const { App } = await import("../../App");
  const view = render(<App />);
  await settle();
  const root = view.container;
  const user = userEvent.setup();

  const text = () => document.body.contains(root) ? (root.textContent ?? "") : "";

  /** A field by its label, looked up in this tab only. */
  function queryField(label: string): HTMLInputElement | null {
    for (const el of root.querySelectorAll<HTMLInputElement>("input, textarea")) {
      const own = el.closest("label") ?? (el.id ? root.querySelector(`label[for="${el.id}"]`) : null);
      const by = el.getAttribute("aria-labelledby");
      const name = el.getAttribute("aria-label") ?? (by ? root.querySelector(`[id="${by}"]`) : own)?.textContent;
      if (name?.trim() === label) return el;
    }
    return null;
  }
  function field(label: string) {
    const found = queryField(label);
    if (!found) throw new Error(`The page has no field "${label}".`);
    return found;
  }

  const button = (name: string | RegExp) => within(root).getByRole("button", { name });
  const queryButton = (name: string | RegExp) => within(root).queryByRole("button", { name });
  const exactly = (start: string, title: string) => new RegExp(`^${start}\\s*${escape(title)}$`);

  const rows = () => [...root.querySelectorAll<HTMLElement>("li")];
  const row = (title: string) => {
    const found = rows().find((li) => within(li).queryByText(title, { exact: true }));
    if (!found) throw new Error(`The list has no task "${title}".`);
    return found;
  };
  const listed = (title: string) => rows().some((li) => within(li).queryByText(title, { exact: true }));
  /** The titles of the listed tasks among those given, in the order of the list. */
  const order = (titles: string[]) =>
    rows().flatMap((li) => titles.filter((t) => within(li).queryByText(t, { exact: true })));

  const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } });

  async function click(el: Element) {
    // A new pointer each time, so that two clicks in a test never count as a double click.
    await userEvent.setup().click(el);
    await settle();
  }

  /** Presses the task's Delete, and takes two seconds to read the question. */
  async function askAndRead(title: string) {
    holdClock();
    tap(button(exactly("Delete", title)));
    await pass(2000);
    releaseClock();
  }

  return {
    askAndRead,
    root,
    user,
    text,
    field,
    queryField,
    button,
    queryButton,
    rows,
    row,
    listed,
    order,
    type,
    click,
    close: () => view.unmount(),
    async add(title: string, due = "") {
      type("Title", title);
      type("Due date (optional)", due);
      await click(button("Add task"));
    },
    markDone: (title: string) => click(button(exactly("Mark done:", title))),
    markNotDone: (title: string) => click(button(exactly("Mark not done:", title))),
    isDone: (title: string) => queryButton(exactly("Mark not done:", title)) !== null,
    isOpen: (title: string) => queryButton(exactly("Mark done:", title)) !== null,
    startChange: (title: string) => click(button(exactly("Change", title))),
    async change(title: string, newTitle: string, newDue?: string) {
      await click(button(exactly("Change", title)));
      type("New title", newTitle);
      if (newDue !== undefined) type("New due date (optional)", newDue);
      await click(button("Save"));
    },
    askDelete: (title: string) => click(button(exactly("Delete", title))),
    async remove(title: string) {
      await askAndRead(title);
      await click(button("Delete task"));
    },
    show: (name: "All" | "Open" | "Done") => click(button(name)),
    pastDue: (title: string) => /past due/i.test(row(title).textContent ?? ""),
    async says(pattern: RegExp) {
      await waitFor(() => expect(text()).toMatch(pattern));
    },
  };
}
