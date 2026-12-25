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

/** Writes one change. It gets the saved tasks, and gives back why it can't be made, if so. */
type Change = (store: IDBObjectStore, tasks: Task[]) => Error | void;

/** One transaction: read and check all tasks, make the change if given, and read again. */
function transact(db: IDBDatabase, change?: Change): Promise<Task[]> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, change ? "readwrite" : "readonly");
    const store = transaction.objectStore(STORE);
    let saved: Task[] = [];
    let refused: Error | undefined;

    // The list counts only when the transaction is complete: full storage can show up that late.
    transaction.oncomplete = () => resolve(saved);
    transaction.onabort = () => reject(refused ?? transaction.error);

    function refuse(reason: Error) {
      refused = reason;
      transaction.abort();
    }

    function read(then: (tasks: Task[]) => void) {
      const request = store.getAll();
      request.onsuccess = () => {
        const tasks: unknown[] = request.result;
        if (tasks.every(followsRules)) {
          then(tasks as Task[]);
        } else {
          refuse(new Unreadable("A saved task can't be read."));
        }
      };
    }

    read((tasks) => {
      if (!change) {
        saved = tasks;
        return;
      }
      const reason = change(store, tasks);
      if (reason) refuse(reason);
      else read((after) => (saved = after));
    });
  });
}

let queue: Promise<unknown> = Promise.resolve();

/** Runs the calls one after another, so an older answer never replaces a newer list. */
function inTurn(change?: Change): Promise<Task[]> {
  const result = queue.then(async () => {
    const db = await open();
    try {
      return await transact(db, change);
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
  return inTurn((store) => void store.add(task));
}

export class DeletedTask extends Error {}
/** A saved task breaks a rule, so the whole list counts as unreadable and nothing is written. */
export class Unreadable extends Error {}

/** Whether the browser gives the page no storage at all: IndexedDB is missing or refused. */
export const isBlocked = (error: unknown) => !globalThis.indexedDB || (error as Error | null)?.name === "SecurityError";

/** Writes title and due date only, on the task as saved now. A task that is gone is not written again. */
export const edit = (id: number, title: string, due: string) =>
  inTurn((store, tasks) => {
    const task = tasks.find((saved) => saved.id === id);
    if (!task) return new DeletedTask("This task was deleted in another tab.");
    const changed = { ...task, title, due };
    if (!followsRules(changed)) return new Error("The task breaks the rules of the data model.");
    store.put(changed);
  });

/** Writes the wanted state, whatever is saved now. A task that is gone is not written again. */
export const setDone = (id: number, done: boolean) =>
  inTurn((store, tasks) => {
    const task = tasks.find((saved) => saved.id === id);
    if (!task) return new DeletedTask("This task was deleted in another tab.");
    store.put({ ...task, done });
  });

/** Deletes this one task. One that is gone already is no failure. */
export const remove = (id: number) => inTurn((store) => void store.delete(id));
