import { useEffect, useState } from "react";
import { AddForm } from "./AddForm";
import { dueText, type Task } from "./rules";
import * as store from "./store";

export function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [alert, setAlert] = useState("");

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
            {tasks.map((task) => (
              <li key={task.id}>
                <div className="name">{task.title}</div>
                <div className="meta">{dueText(task.due)}</div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
