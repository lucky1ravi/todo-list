/**
 * The only code that touches IndexedDB. Each call gives back the saved list, or fails with the
 * reason. Nothing here deletes or re-creates the database, or repairs a task.
 */
import { followsRules, type NewTask, type Task } from "./rules";

const STORE = "tasks";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("todo-list", 1);
    // Runs only where the database doesn't exist yet, because there is one version.
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** One transaction: read and check all tasks, add the new one if given, and read again. */
function transact(db: IDBDatabase, added?: NewTask): Promise<Task[]> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, added ? "readwrite" : "readonly");
    const store = transaction.objectStore(STORE);
    let saved: Task[] = [];
    let damaged: Error | undefined;

    // The list counts only when the transaction is complete: full storage can show up that late.
    transaction.oncomplete = () => resolve(saved);
    transaction.onabort = () => reject(damaged ?? transaction.error);

    function read(then: (tasks: Task[]) => void) {
      const request = store.getAll();
      request.onsuccess = () => {
        const tasks: unknown[] = request.result;
        if (tasks.every(followsRules)) {
          then(tasks as Task[]);
        } else {
          damaged = new Error("A saved task can't be read.");
          transaction.abort();
        }
      };
    }

    read((tasks) => {
      if (!added) {
        saved = tasks;
        return;
      }
      store.add(added);
      read((after) => (saved = after));
    });
  });
}

let queue: Promise<unknown> = Promise.resolve();

/** Runs the calls one after another, so an older answer never replaces a newer list. */
function inTurn(added?: NewTask): Promise<Task[]> {
  const result = queue.then(async () => {
    const db = await open();
    try {
      return await transact(db, added);
    } finally {
      db.close();
    }
  });
  // The next call waits for this one, whether it succeeds or fails. The caller gets the failure.
  queue = Promise.allSettled([result]);
  return result;
}

export const load = () => inTurn();

export async function add(task: NewTask): Promise<Task[]> {
  if (!followsRules(task)) throw new Error("The task breaks the rules of the data model.");
  return inTurn(task);
}
