import { argon2, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(argon2);
const minute = 60_000;
export const lifetime = 8 * 60 * minute;
export const digest = text => createHash("sha256").update(text).digest("hex");
export const verifier = (message, nonce) => derive("argon2id", {
  message, nonce, parallelism:1, tagLength:32, memory:65536, passes:3
});

export function authentication({db, transaction}, {now = Date.now, development = false} = {}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS credential (
      id INTEGER PRIMARY KEY CHECK(id=1), salt BLOB NOT NULL, verifier BLOB NOT NULL,
      temporary INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      digest TEXT PRIMARY KEY, created INTEGER NOT NULL, touched INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS attempts (stamp INTEGER NOT NULL) STRICT;
  `);
  const credential = () => db.prepare("SELECT * FROM credential WHERE id=1").get();
  const available = () => {
    const c = credential();
    return !!c && (!c.temporary || development);
  };
  async function replace(password, initial=false) {
    const temporary = password.length < 14;
    if (!password.trim() || password.length > 256 || (temporary && (!development || password.length < 4)))
      throw Error("Invalid credential length");
    const salt = randomBytes(32);
    const hash = await verifier(password,salt);
    transaction(() => {
      if (initial && credential()) throw Error("Already configured");
      db.prepare("INSERT OR REPLACE INTO credential VALUES (1,?,?,?)").run(salt,hash,Number(temporary));
      db.exec("DELETE FROM sessions; DELETE FROM attempts;");
    });
  }
  const purge = time => db.prepare("DELETE FROM sessions WHERE touched<=? OR created<=?")
    .run(time-30*minute,time-lifetime);
  const revoke = token => db.prepare("DELETE FROM sessions WHERE digest=?").run(digest(token));
  async function login(password, previous) {
    const c = credential();
    if (!c || (c.temporary && !development)) return {status:503};
    // Loopback-only, single administrator. Reserve an attempt before expensive work.
    const allowed = transaction(() => {
      const time = now();
      db.prepare("DELETE FROM attempts WHERE stamp<=?").run(time-minute);
      if (db.prepare("SELECT count(*) AS n FROM attempts").get().n >= 5) return false;
      db.prepare("INSERT INTO attempts VALUES (?)").run(time);
      return true;
    });
    if (!allowed) return {status:429};
    if (!timingSafeEqual(await verifier(password,c.salt),c.verifier)) return {status:401};
    return transaction(() => {
      // A concurrent password replacement also invalidates an in-flight login.
      const latest = credential();
      if (!latest || !timingSafeEqual(c.salt,latest.salt)) return {status:401};
      const token = randomBytes(32).toString("base64url"), time = now();
      purge(time);
      if (previous) revoke(previous);
      db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(digest(token),time,time);
      db.exec("DELETE FROM attempts");
      return {status:200, token};
    });
  }
  function session(token) {
    if (!token || !available()) return null;
    const time = now();
    purge(time);
    const found = db.prepare("UPDATE sessions SET touched=? WHERE digest=? RETURNING created")
      .get(time,digest(token));
    if (!found) return null;
    return {csrf:digest("layout-csrf:"+token), expires:Math.min(found.created+lifetime,time+30*minute)};
  }
  return {available, unconfigured:()=>!credential(), replace, login, session, revoke};
}
