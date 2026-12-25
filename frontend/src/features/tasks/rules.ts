export interface Task {
  id: number;
  title: string;
  /** `YYYY-MM-DD`, or empty. The year can have more than 4 digits. */
  due: string;
  done: boolean;
}

export type NewTask = Omit<Task, "id">;

const DUE = /^(\d{4,})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Why a title, without its outer spaces, can't be used. Empty when it can. */
export function titleProblem(title: string): string {
  if (!title) return "A title is needed.";
  const length = [...title].length;
  return length > 200 ? `This title has ${length} characters. The limit is 200.` : "";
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
