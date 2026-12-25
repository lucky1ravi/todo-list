export interface Task {
  id: number;
  title: string;
  /** `YYYY-MM-DD`, or empty. The year can have more than 4 digits. */
  due: string;
  done: boolean;
}

export type NewTask = Omit<Task, "id">;

export const VIEWS = ["All", "Open", "Done"] as const;
export type View = (typeof VIEWS)[number];

export function inView({ done }: Task, view: View): boolean {
  return view === "All" || done === (view === "Done");
}

const DUE = /^(\d{4,})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Why a title, without its outer spaces, can't be used. Empty when it can. */
export function titleProblem(title: string): string {
  if (!title) return "A title is needed.";
  const length = [...title].length;
  return length > 200 ? `This title has ${length} characters. The limit is 200.` : "";
}

export interface Problem {
  field: "title" | "due";
  text: string;
}

/** Why a form can't be saved, or null. The title comes without its outer spaces. */
export function formProblem(title: string, halfTypedDue: boolean): Problem | null {
  const wrongTitle = titleProblem(title);
  if (wrongTitle) return { field: "title", text: wrongTitle };
  // The browser reports a half-typed date as empty, so it would vanish silently.
  if (halfTypedDue) return { field: "due", text: "The due date is not complete. Fill it in or clear it." };
  return null;
}

/**
 * The order of the list: earliest due date first, tasks without a date last, then the newest.
 * A year can have more than 4 digits, also with leading zeros, so years are compared as numbers.
 */
export function inListOrder(a: Task, b: Task): number {
  if (a.due === b.due) return b.id - a.id;
  if (!a.due) return 1;
  if (!b.due) return -1;
  // Two ways of writing one date are a tie, so the newer task comes first.
  return compareDates(a.due, b.due) || b.id - a.id;
}

function compareDates(a: string, b: string): number {
  const year = (date: string) => Number(date.slice(0, -6));
  return year(a) - year(b) || a.slice(-6).localeCompare(b.slice(-6));
}

/** The date by the device's clock, as `YYYY-MM-DD`. Not `toISOString`, which gives the date in UTC. */
export function todayText(now: Date): string {
  const two = (part: number) => String(part).padStart(2, "0");
  return `${String(now.getFullYear()).padStart(4, "0")}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** Whether an open task's due date is before today. */
export function isPastDue({ due, done }: Task, today: string): boolean {
  return !done && due !== "" && compareDates(due, today) < 0;
}

/** Whether a saved value keeps the rules of the data model (the id aside). */
export function followsRules(value: unknown): value is NewTask {
  if (typeof value !== "object" || value === null) return false;
  const { title, due, done } = value as Record<string, unknown>;
  return (
    typeof title === "string" &&
    title === title.trim() &&
    !titleProblem(title) &&
    typeof due === "string" &&
    (due === "" || DUE.test(due)) &&
    typeof done === "boolean"
  );
}

/** A due date in words, such as "Due Fri, 14 Mar 2031". */
export function dueText(due: string): string {
  const parts = DUE.exec(due);
  if (!parts) return "No due date";
  const date = new Date(2000, 0, 1, 12);
  // Not `new Date(year, …)`, which reads the years 0 to 99 as 1900 to 1999.
  date.setFullYear(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
  const words = date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  return `Due ${words}`;
}
