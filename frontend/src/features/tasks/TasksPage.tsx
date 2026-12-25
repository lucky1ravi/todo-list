import { useCallback, useEffect, useRef, useState } from "react";
import { AddForm } from "./AddForm";
import { DeleteDialog } from "./DeleteDialog";
import { EditForm } from "./EditForm";
import { dueText, inListOrder, inView, isPastDue, todayText, VIEWS, type Task, type View } from "./rules";
import * as store from "./store";

const UNREADABLE = "Your saved tasks can't be read. No changes can be made, and the saved data is left as it is.";

const refused = (what: string) =>
  `Change refused: ${what}. Your saved tasks can't be read, so the saved data is left as it is.`;

export function TasksPage() {
  /** Null until the saved tasks have been read: no count or "no tasks" before that. */
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [view, setView] = useState<View>("All");
  const [alert, setAlert] = useState("");
  /** The id of the task being changed. */
  const [editing, setEditing] = useState<number | null>(null);
  /** The id of the task that the delete question is about. */
  const [asking, setAsking] = useState<number | null>(null);
  /** The id of the button to put the keyboard on. */
  const focusNext = useRef<string | null>(null);

  const [today, setToday] = useState(() => todayText(new Date()));
  const listRead = useRef(false);
  /** Why the tasks couldn't be read when the page opened. It holds until a reload. */
  const failedAtOpen = useRef<"blocked" | "unreadable" | null>(null);
  const read = useCallback(async () => {
    if (failedAtOpen.current) return;
    try {
      const saved = await store.load();
      listRead.current = true;
      setTasks(saved);
      setAlert((shown) => (shown === UNREADABLE ? "" : shown));
    } catch (error) {
      if (!listRead.current) failedAtOpen.current = store.isBlocked(error) ? "blocked" : "unreadable";
      setAlert(UNREADABLE);
    }
  }, []);

  useEffect(() => void read(), [read]);

  // The date can change while the page is open, and so can the tasks, in another tab.
  useEffect(() => {
    const renewDate = () => setToday(todayText(new Date()));
    const comeBack = () => {
      renewDate();
      void read();
    };
    const listeners = [
      [document, "visibilitychange", comeBack],
      [window, "focus", comeBack],
      [window, "pageshow", comeBack],
      [document, "click", renewDate],
      [document, "keydown", renewDate],
    ] as const;
    listeners.forEach(([target, name, listener]) => target.addEventListener(name, listener));
    return () => listeners.forEach(([target, name, listener]) => target.removeEventListener(name, listener));
  }, [read]);

  async function add(title: string, due: string) {
    const what = `"${title}" was not added`;
    // Nothing is written until a reload reads the tasks well.
    if (failedAtOpen.current === "unreadable") {
      setAlert(refused(what));
      return false;
    }
    let saved: Task[];
    try {
      saved = await store.add({ title, due, done: false });
    } catch (error) {
      await notSaved(error, what);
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
    // The messages below tell of the failure. If reading fails too, the last list stays.
    const saved = await store.load().catch(() => null);
    if (saved) setTasks(saved);
    if (error instanceof store.DeletedTask) {
      setAlert("The change was not saved: this task was deleted in another tab.");
    } else if (error instanceof store.Unreadable) {
      setAlert(refused(what));
    } else {
      const list = saved ? " The list shows what is really saved." : "";
      setAlert(`The change was not saved: ${what}. The browser's storage is full or blocked.${list}`);
    }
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
    focusNext.current = `change-${id}`;
    setEditing((open) => (open === id ? null : open));
  }, []);
  const cancel = useCallback(() => close(editing!), [close, editing]);

  /** Closes the delete question, and puts the keyboard back on the task's Delete button. */
  const keep = useCallback(() => {
    focusNext.current = `delete-${asking}`;
    setAsking(null);
  }, [asking]);

  async function remove({ id, title }: Task) {
    // The keyboard goes back to Delete, where it stays if the task can't be deleted.
    focusNext.current = `delete-${id}`;
    setAsking(null);
    try {
      setTasks(await store.remove(id));
      setAlert("");
    } catch (error) {
      await notSaved(error, `"${title}" was not deleted`);
    }
  }

  // Only after the list is drawn again is there a button to go to.
  useEffect(() => {
    if (focusNext.current === null) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = null;
  });

  // The task being changed stays in sight, so that another tab can't take away the typed text.
  const shown = tasks?.filter((task) => task.id === editing || inView(task, view)).sort(inListOrder);

  // A task deleted in another tab takes its question with it.
  const asked = tasks?.find((task) => task.id === asking);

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
        {tasks && (
          <div className="count" role="status">
            {tasks.filter((task) => !task.done).length} open
          </div>
        )}
      </header>
      {alert && (
        <p className="alert" role="alert">
          ⚠ {alert}
        </p>
      )}
      <div className="columns">
        <AddForm onAdd={add} />
        <section aria-label="Tasks">
          <div className="filters">
            {VIEWS.map((name) => (
              <button
                key={name}
                type="button"
                aria-current={name === view ? "page" : undefined}
                onClick={() => {
                  setView(name);
                  setEditing(null);
                }}
              >
                {name}
              </button>
            ))}
          </div>
          {/* No list was ever read, and there is a message: the tasks can't be read. */}
          {!tasks && alert && <p className="none">Your saved tasks can't be shown.</p>}
          {shown?.length === 0 && <p className="none">There are no tasks to show.</p>}
          <ul>
            {shown?.map((task) => {
              if (task.id === editing) {
                return (
                  <li key={task.id} className="editing">
                    <EditForm task={task} onSave={(title, due) => edit(task, title, due)} onCancel={cancel} />
                  </li>
                );
              }
              const action = task.done ? "Mark not done" : "Mark done";
              const late = isPastDue(task, today);
              return (
                <li key={task.id} className={task.done ? "done" : late ? "late" : undefined}>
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
                      {late && <span className="badge">⚠ Past due</span>}
                      <span>
                        {dueText(task.due)}
                        {task.due === today && " (today)"}
                      </span>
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
                    <button
                      type="button"
                      id={`delete-${task.id}`}
                      aria-label={`Delete ${task.title}`}
                      onClick={() => {
                        setEditing(null);
                        setAsking(task.id);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      {asked && <DeleteDialog title={asked.title} onDelete={() => remove(asked)} onCancel={keep} />}
    </main>
  );
}
