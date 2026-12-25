import { useCallback, useEffect, useRef, useState } from "react";
import { AddForm } from "./AddForm";
import { EditForm } from "./EditForm";
import { dueText, inListOrder, type Task } from "./rules";
import * as store from "./store";

export function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [alert, setAlert] = useState("");
  /** The id of the task being changed. */
  const [editing, setEditing] = useState<number | null>(null);
  const focusNext = useRef<number | null>(null);

  useEffect(() => {
    store.load().then(setTasks, () =>
      setAlert("Your saved tasks can't be read. No changes can be made, and the saved data is left as it is."),
    );
  }, []);

  async function add(title: string, due: string) {
    let saved: Task[];
    try {
      saved = await store.add({ title, due, done: false });
    } catch {
      setAlert(`The change was not saved: "${title}" was not added. The browser's storage is full or blocked.`);
      return false;
    }
    setTasks(saved);
    setAlert("");
    // After the first task, ask the browser to keep the data even when space is short.
    // A "no" changes nothing.
    if (saved.length === 1) void navigator.storage?.persist?.();
    return true;
  }

  /** Shows what is saved after a change to a task failed, and says why. */
  async function notSaved(error: unknown, what: string) {
    // The message below tells of the failure. If reading fails too, the last list stays.
    const saved = await store.load().catch(() => null);
    if (saved) setTasks(saved);
    const reason =
      error instanceof store.DeletedTask
        ? "this task was deleted in another tab."
        : `${what}. The browser's storage is full or blocked.`;
    setAlert(`The change was not saved: ${reason}${saved ? " The list shows what is really saved." : ""}`);
  }

  async function setDone({ id, title }: Task, done: boolean) {
    try {
      setTasks(await store.setDone(id, done));
      setAlert("");
    } catch (error) {
      await notSaved(error, `"${title}" was not marked ${done ? "done" : "not done"}`);
    }
  }

  async function edit({ id, title }: Task, newTitle: string, due: string) {
    try {
      setTasks(await store.edit(id, newTitle, due));
      setAlert("");
      close(id);
    } catch (error) {
      await notSaved(error, `"${title}" was not changed`);
    }
  }

  /** Closes the form of this task, and puts the keyboard back on its Change button. */
  const close = useCallback((id: number) => {
    focusNext.current = id;
    setEditing((open) => (open === id ? null : open));
  }, []);
  const cancel = useCallback(() => close(editing!), [close, editing]);

  // Only after the list is drawn again is there a button to go to.
  useEffect(() => {
    if (focusNext.current === null) return;
    document.getElementById(`change-${focusNext.current}`)?.focus();
    focusNext.current = null;
  });

  return (
    <main>
      <header>
        <h1>
          <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
            <rect x="2" y="2" width="26" height="26" rx="7" fill="#1d4e89" />
            <path
              d="M8 15.5l5 5 9-10"
              fill="none"
              stroke="#fff"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          To-do list
        </h1>
      </header>
      {alert && (
        <p className="alert" role="alert">
          ⚠ {alert}
        </p>
      )}
      <div className="columns">
        <AddForm onAdd={add} />
        <section aria-label="Tasks">
          <ul>
            {[...tasks].sort(inListOrder).map((task) => {
              if (task.id === editing) {
                return (
                  <li key={task.id} className="editing">
                    <EditForm task={task} onSave={(title, due) => edit(task, title, due)} onCancel={cancel} />
                  </li>
                );
              }
              const action = task.done ? "Mark not done" : "Mark done";
              return (
                <li key={task.id} className={task.done ? "done" : undefined}>
                  <button
                    type="button"
                    className="tick"
                    aria-label={`${action}: ${task.title}`}
                    title={action}
                    onClick={() => setDone(task, !task.done)}
                  >
                    {task.done ? "✓" : ""}
                  </button>
                  <div>
                    <div className="name">{task.title}</div>
                    <div className="meta">
                      <span>{dueText(task.due)}</span>
                      {task.done && <span>Done</span>}
                    </div>
                  </div>
                  <div className="acts">
                    <button
                      type="button"
                      id={`change-${task.id}`}
                      aria-label={`Change ${task.title}`}
                      onClick={() => setEditing(task.id)}
                    >
                      Change
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </main>
  );
}
