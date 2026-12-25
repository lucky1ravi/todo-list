import { useEffect, useRef, useState, type FormEvent } from "react";
import { formProblem, type Problem, type Task } from "./rules";

interface Props {
  task: Task;
  /** Saves the change. When it is not saved, the form stays open with the typed text. */
  onSave: (title: string, due: string) => Promise<void>;
  onCancel: () => void;
}

/** Takes the place of a task's row. Like the add form, its fields keep their own text. */
export function EditForm({ task, onSave, onCancel }: Props) {
  const titleField = useRef<HTMLInputElement>(null);
  const dueField = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const saving = useRef(false);

  useEffect(() => titleField.current!.focus(), []);

  // Escape cancels, wherever on the page the keyboard is.
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [onCancel]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    const title = titleField.current!.value.trim();
    const due = dueField.current!;
    titleField.current!.focus();

    const found = formProblem(title, due.validity.badInput);
    setProblem(found);
    if (found) return;
    saving.current = true;
    await onSave(title, due.value);
    saving.current = false;
  }

  const error = (field: Problem["field"]) =>
    problem?.field === field && (
      <p className="error" role="alert">
        {problem.text}
      </p>
    );

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="new-title">New title</label>
      <input
        id="new-title"
        ref={titleField}
        defaultValue={task.title}
        autoComplete="off"
        aria-invalid={problem?.field === "title"}
      />
      {error("title")}
      <label htmlFor="new-due">New due date (optional)</label>
      <input id="new-due" type="date" ref={dueField} defaultValue={task.due} aria-invalid={problem?.field === "due"} />
      {error("due")}
      <div className="row">
        <button type="submit" className="primary">
          Save
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
