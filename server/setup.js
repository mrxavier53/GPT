import { emitKeypressEvents } from "node:readline";
import { authentication } from "./auth.js";
import { localStore, development } from "./local.js";

// No command-line passwords, echoed input, or saved plaintext.
function secret(label) {
  const input = process.stdin;
  if (!input.isTTY) throw Error("Interactive terminal required");
  process.stdout.write(label);
  emitKeypressEvents(input);
  return new Promise((resolve, reject) => {
    let value = "";
    input.setRawMode(true);
    function read(text, key) {
      if (key.name === "return" || (key.ctrl && key.name === "c")) {
        input.off("keypress", read);
        input.setRawMode(false);
        input.pause();
        process.stdout.write("\n");
        if (key.ctrl) reject(Error("Cancelled"));
        else resolve(value);
      } else if (key.name === "backspace") value = Array.from(value).slice(0,-1).join("");
      else if (text && !key.ctrl && !key.meta && !/[\x00-\x1f\x7f]/.test(text)) value += text;
    }
    input.on("keypress",read);
    input.resume();
  });
}

let store;
const online=process.argv.includes("--mongo");
try {
  store = online ? await (await import("./mongo.js")).connectMongo() : localStore();
  const auth = online ? store.auth : authentication(store,{development});
  console.log(`${online?"MongoDB":"Local"} administrator setup. Replacing the password signs out all sessions.`);
  const password = await secret(`Password (${development ? 4 : 14}–256 characters, hidden): `);
  if (password !== await secret("Confirm password: ")) throw Error("Mismatch");
  await auth.replace(password);
  console.log("Administrator credential saved.");
} catch {
  console.error("Setup failed. Check database access and use an interactive terminal with matching passwords of the required length.");
  process.exitCode = 1;
} finally { if(online) await store?.close(); else store?.db.close(); }
