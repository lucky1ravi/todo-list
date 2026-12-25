/**
 * The test environment (jsdom) has no IndexedDB, so this is a small one in memory.
 * It behaves like the browser's in what matters here: transactions run one after another,
 * close by themselves, and save everything or nothing. It can also be full or blocked.
 */

type Listener = (event: any) => void;

// The real timer, kept so that the database still answers while a test holds the page's clock.
const setTimeout = globalThis.setTimeout;

let pending = 0;
function schedule(fn: () => void) {
  pending++;
  setTimeout(() => {
    pending--;
    fn();
  }, 0);
}

/** Waits until the database has had nothing to do for a few turns. */
export async function databaseIdle() {
  let quiet = 0;
  while (quiet < 5) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    quiet = pending === 0 ? quiet + 1 : 0;
  }
}

class Emitter {
  [key: string]: any;
  private listeners: Record<string, Listener[]> = {};
  addEventListener(type: string, fn: Listener) {
    (this.listeners[type] ??= []).push(fn);
  }
  removeEventListener(type: string, fn: Listener) {
    this.listeners[type] = (this.listeners[type] ?? []).filter((f) => f !== fn);
  }
  emit(type: string, extra: object = {}, path: Emitter[] = []) {
    const event: any = {
      type,
      target: this,
      currentTarget: this,
      defaultPrevented: false,
      stopped: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      stopPropagation() {
        this.stopped = true;
      },
      ...extra,
    };
    for (const node of [this as Emitter, ...path]) {
      event.currentTarget = node;
      node[`on${type}`]?.call(node, event);
      for (const fn of [...(node.listeners[type] ?? [])]) fn.call(node, event);
      if (event.stopped) break;
    }
    return event;
  }
}

interface StoreData {
  keyPath: string | null;
  autoIncrement: boolean;
  next: number;
  records: Map<any, any>;
}

interface DbData {
  version: number;
  stores: Map<string, StoreData>;
  queue: Transaction[];
  running: Transaction | null;
}

const copyStores = (stores: Map<string, StoreData>) =>
  new Map([...stores].map(([name, s]) => [name, { ...s, records: new Map(structuredClone([...s.records])) }]));

const names = (list: string[]) => Object.assign(list, { contains: (n: string) => list.includes(n) });

class Request extends Emitter {
  result: any = undefined;
  error: any = null;
  readyState = "pending";
  constructor(
    public transaction: any = null,
    public source: any = null,
  ) {
    super();
  }
}

class Transaction extends Emitter {
  error: any = null;
  private jobs: Array<{ request: Request; run: () => any }> = [];
  private working!: Map<string, StoreData>;
  private finished = false;
  private wrote = false;
  constructor(
    private fake: FakeIndexedDB,
    private data: DbData,
    public db: Database,
    public mode: string,
    private whenDone: () => void = () => {},
  ) {
    super();
  }
  get objectStoreNames() {
    return names([...this.data.stores.keys()]);
  }
  objectStore(name: string): ObjectStore {
    if (this.finished) throw new DOMException("finished", "InvalidStateError");
    if (!(this.working ?? this.data.stores).has(name)) throw new DOMException(`no store ${name}`, "NotFoundError");
    return new ObjectStore(this, name);
  }
  request(source: any, run: () => any, write = false, request = new Request(this, source)) {
    if (this.finished) throw new DOMException("the transaction has finished", "TransactionInactiveError");
    if (write && this.mode === "readonly") throw new DOMException("read only", "ReadOnlyError");
    if (write) this.wrote = true;
    request.readyState = "pending";
    this.jobs.push({ request, run });
    return request;
  }
  store(name: string) {
    return this.working.get(name)!;
  }
  start() {
    this.working = copyStores(this.data.stores);
    schedule(() => this.step());
  }
  private step() {
    if (this.finished) return;
    const job = this.jobs.shift();
    if (!job) return this.complete();
    const { request, run } = job;
    schedule(() => this.step());
    let result: any;
    try {
      result = run();
    } catch (error) {
      request.readyState = "done";
      request.error = error;
      const event = request.emit("error", {}, [this, this.db]);
      if (!event.defaultPrevented) this.fail(error);
      return;
    }
    request.readyState = "done";
    request.result = result;
    request.error = null;
    request.emit("success");
  }
  private complete() {
    if (this.wrote && this.fake.full) {
      return this.fail(new DOMException("The storage is full.", "QuotaExceededError"));
    }
    this.finished = true;
    if (this.mode !== "versionchange") this.data.stores = this.working;
    this.emit("complete", {}, [this.db]);
    this.whenDone();
  }
  commit() {}
  abort() {
    if (this.finished) throw new DOMException("finished", "InvalidStateError");
    this.fail(null);
  }
  private fail(error: any) {
    this.finished = true;
    this.error = error;
    const waiting = this.jobs.splice(0);
    schedule(() => {
      for (const { request } of waiting) {
        request.error = new DOMException("aborted", "AbortError");
        request.emit("error");
      }
      if (error) this.emit("error", {}, [this.db]);
      this.emit("abort", {}, [this.db]);
      this.whenDone();
    });
  }
  /** For the upgrade only, where the stores are changed directly. */
  startUpgrade() {
    this.working = this.data.stores;
    schedule(() => this.step());
  }
}

class ObjectStore {
  keyPath: string | null;
  autoIncrement: boolean;
  constructor(
    public transaction: Transaction,
    public name: string,
  ) {
    const data = (transaction as any).working?.get(name) ?? (transaction as any).data.stores.get(name);
    this.keyPath = data.keyPath;
    this.autoIncrement = data.autoIncrement;
  }
  private write(value: any, key: any, onlyNew: boolean) {
    const copy = structuredClone(value);
    return this.transaction.request(
      this,
      () => {
        const store = this.transaction.store(this.name);
        let id = store.keyPath ? copy[store.keyPath] : key;
        if (id === undefined) {
          if (!store.autoIncrement) throw new DOMException("no key", "DataError");
          id = store.next++;
          if (store.keyPath) copy[store.keyPath] = id;
        } else if (typeof id === "number") {
          store.next = Math.max(store.next, Math.floor(id) + 1);
        }
        if (onlyNew && store.records.has(id)) throw new DOMException("the key exists", "ConstraintError");
        store.records.set(id, structuredClone(copy));
        return id;
      },
      true,
    );
  }
  add(value: any, key?: any) {
    return this.write(value, key, true);
  }
  put(value: any, key?: any) {
    return this.write(value, key, false);
  }
  private sorted() {
    return [...this.transaction.store(this.name).records].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  }
  private find(query: any) {
    return this.sorted().filter(([k]) => query === undefined || query === null || k === query);
  }
  get(key: any) {
    return this.transaction.request(this, () => structuredClone(this.find(key)[0]?.[1]));
  }
  getKey(key: any) {
    return this.transaction.request(this, () => this.find(key)[0]?.[0]);
  }
  getAll(query?: any) {
    return this.transaction.request(this, () => structuredClone(this.find(query).map(([, v]) => v)));
  }
  getAllKeys(query?: any) {
    return this.transaction.request(this, () => this.find(query).map(([k]) => k));
  }
  count(query?: any) {
    return this.transaction.request(this, () => this.find(query).length);
  }
  delete(key: any) {
    return this.transaction.request(this, () => void this.transaction.store(this.name).records.delete(key), true);
  }
  clear() {
    return this.transaction.request(this, () => this.transaction.store(this.name).records.clear(), true);
  }
  openCursor(query?: any, direction = "next") {
    const request = new Request(this.transaction, this);
    let keys: any[] | null = null;
    let at = 0;
    const next = () => {
      keys ??= this.find(query).map(([k]) => k);
      if (direction.startsWith("prev") && at === 0) keys.reverse();
      if (at >= keys.length) return null;
      const key = keys[at];
      return {
        key,
        primaryKey: key,
        value: structuredClone(this.transaction.store(this.name).records.get(key)),
        continue: () => {
          at++;
          this.transaction.request(this, next, false, request);
        },
        update: (value: any) => this.write(value, key, false),
        delete: () => this.delete(key),
      };
    };
    return this.transaction.request(this, next, false, request);
  }
  createIndex() {
    return {};
  }
}

class Database extends Emitter {
  closed = false;
  constructor(
    private fake: FakeIndexedDB,
    private data: DbData,
    public name: string,
    public version: number,
  ) {
    super();
  }
  get objectStoreNames() {
    return names([...this.data.stores.keys()]);
  }
  createObjectStore(name: string, options: { keyPath?: string; autoIncrement?: boolean } = {}) {
    const upgrade = this.upgrade as Transaction;
    this.data.stores.set(name, {
      keyPath: options.keyPath ?? null,
      autoIncrement: options.autoIncrement ?? false,
      next: 1,
      records: new Map(),
    });
    return upgrade.objectStore(name);
  }
  transaction(_stores: string | string[], mode = "readonly") {
    if (this.closed) throw new DOMException("closed", "InvalidStateError");
    for (const name of [_stores].flat()) {
      if (!this.data.stores.has(name)) throw new DOMException(`no store ${name}`, "NotFoundError");
    }
    const data = this.data;
    const next = () => {
      data.running = data.queue.shift() ?? null;
      data.running?.start();
    };
    const tx = new Transaction(this.fake, data, this, mode, next);
    data.queue.push(tx);
    if (!data.running) next();
    return tx;
  }
  close() {
    this.closed = true;
  }
}

/** One of these is one browser: what it saves is there again after the page is opened anew. */
export class FakeIndexedDB {
  full = false;
  blocked = false;
  private dbs = new Map<string, DbData>();

  private data(name: string) {
    let data = this.dbs.get(name);
    if (!data) this.dbs.set(name, (data = { version: 0, stores: new Map(), queue: [], running: null }));
    return data;
  }

  open(name: string, version?: number) {
    if (this.blocked) throw new DOMException("The storage is blocked.", "SecurityError");
    const request = new Request();
    schedule(() => {
      const data = this.data(name);
      const wanted = version ?? (data.version || 1);
      const db = new Database(this, data, name, wanted);
      const succeed = () => {
        request.readyState = "done";
        request.result = db;
        request.transaction = null;
        request.emit("success");
      };
      if (wanted < data.version) {
        request.error = new DOMException("old version", "VersionError");
        request.emit("error");
      } else if (wanted > data.version) {
        const oldVersion = data.version;
        data.version = wanted;
        const tx = new Transaction(this, data, db, "versionchange", () => {
          db.upgrade = null;
          succeed();
        });
        db.upgrade = tx;
        request.result = db;
        request.transaction = tx;
        tx.startUpgrade();
        request.emit("upgradeneeded", { oldVersion, newVersion: wanted });
      } else succeed();
    });
    return request;
  }

  /** Saves tasks as the data model describes them, before the page is opened. */
  seed(tasks: object[]) {
    const data = this.data("todo-list");
    data.version = 1;
    const records = new Map<any, any>(tasks.map((t: any) => [t.id, structuredClone(t)]));
    const next = Math.max(0, ...tasks.map((t: any) => t.id)) + 1;
    data.stores.set("tasks", { keyPath: "id", autoIncrement: true, next, records });
  }

  /** What is saved now. */
  saved(): any[] {
    return structuredClone([...(this.dbs.get("todo-list")?.stores.get("tasks")?.records.values() ?? [])]);
  }
}
