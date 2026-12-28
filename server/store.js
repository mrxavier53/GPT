import { DatabaseSync } from "node:sqlite";
import { defaultLayout, validLayout } from "../src/layouts/registry.js";

export function openStore(path) {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA busy_timeout=2000; PRAGMA synchronous=FULL;");
  function transaction(work) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      if (db.isTransaction) db.exec("ROLLBACK");
      throw error;
    }
  }
  try {
    transaction(() => {
      // Only seed a new database. A missing record later is a recovery condition.
      if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name='publication'").get()) {
        db.exec(`CREATE TABLE publication (
          id INTEGER PRIMARY KEY CHECK (id=1),
          layout TEXT NOT NULL CHECK (layout IN ('classic','golden')),
          revision INTEGER NOT NULL CHECK (revision>0), updated INTEGER NOT NULL
        ) STRICT`);
        db.prepare("INSERT INTO publication VALUES (1,?,1,?)").run(defaultLayout, Date.now());
      }
      db.exec(`CREATE TABLE IF NOT EXISTS operations (
        id TEXT PRIMARY KEY, layout TEXT NOT NULL, revision INTEGER NOT NULL
      ) STRICT`);
    });
  } catch (e) { db.close(); throw e; }
  function current() {
    const row = db.prepare("SELECT layout,revision,updated FROM publication WHERE id=1").get();
    if (!validLayout(row?.layout) || !Number.isSafeInteger(row.revision) || row.revision < 1)
      throw Error("Configuration unavailable");
    return {...row};
  }
  function publish({layout, revision, operation}) {
    return transaction(() => {
      const before = current();
      const prior = db.prepare("SELECT * FROM operations WHERE id=?").get(operation);
      if (prior) return {current:before, conflict:prior.layout !== layout ||
        prior.revision !== revision+1 || before.revision !== prior.revision};
      if (revision !== before.revision) return {current:before, conflict:true};
      if (layout === before.layout) return {current:before};
      const update = db.prepare("UPDATE publication SET layout=?,revision=revision+1,updated=? WHERE id=1 AND revision=?");
      if (update.run(layout,Date.now(),revision).changes !== 1) throw Error("Update failed");
      db.prepare("INSERT INTO operations VALUES (?,?,?)").run(operation,layout,revision+1);
      return {current:current()};
    });
  }
  return {db, current, publish, transaction};
}
