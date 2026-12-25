import { useRef, useState, type FormEvent } from "react";
import { formProblem, type Problem } from "./rules";

interface Props {
  /** Saves the task. False when it was not saved, so that the typed text stays. */
  onAdd: (title: string, due: string) => Promise<boolean>;
}

/**
 * The fields keep their own text, so typing redraws nothing, and a half-typed date is not
 * cleared by a redraw.
 */
export function AddForm({ onAdd }: Props) {
  const titleField = useRef<HTMLInputElement>(null);
  const dueField = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const saving = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    const form = event.currentTarget;
    const title = titleField.current!.value.trim();
    const due = dueField.current!;
    titleField.current!.focus();

    const found = formProblem(title, due.validity.badInput);
    setProblem(found);
    if (found) return;
    saving.current = true;
    if (await onAdd(title, due.value)) form.reset();
    saving.current = false;
  }

  const error = (field: Problem["field"]) =>
    problem?.field === field && (
      <p className="error" role="alert">
        {problem.text}
      </p>
    );

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2>New task</h2>
      <label htmlFor="title">Title</label>
      <input id="title" ref={titleField} autoComplete="off" aria-invalid={problem?.field === "title"} />
      {error("title")}
      <label htmlFor="due">Due date (optional)</label>
      <input id="due" type="date" ref={dueField} aria-invalid={problem?.field === "due"} />
      {error("due")}
      <button type="submit" className="primary wide">
        Add task
      </button>
    </form>
  );
}
