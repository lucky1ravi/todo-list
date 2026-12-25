/**
 * The page's clock in the tests' hands, for what depends on how soon one press follows another.
 * Nothing here waits: time passes only when a test says so.
 */
import { act, fireEvent } from "@testing-library/react";
import { vi } from "vitest";

/** Stops the page's clock and timers. Call it before the delete question opens. */
export function holdClock() {
  const now = Date.now();
  vi.useFakeTimers({
    toFake: [
      "Date",
      "performance",
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "requestAnimationFrame",
      "cancelAnimationFrame",
    ],
  });
  vi.setSystemTime(now);
}

export async function pass(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

/** Back to the usual clock of the tests: a fixed date, and real timers. */
export function releaseClock() {
  const now = Date.now();
  vi.useRealTimers();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
}

/**
 * One tap or click. `count` is what the browser reports: 1 for a single one, 2 for the second of
 * a double click, and 0 for a button pressed by keyboard.
 */
export function tap(el: Element, count = 1) {
  const what = { detail: count };
  if (count > 0) {
    fireEvent.pointerDown(el, what);
    fireEvent.mouseDown(el, what);
    fireEvent.pointerUp(el, what);
    fireEvent.mouseUp(el, what);
  }
  fireEvent.click(el, what);
}
