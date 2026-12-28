import { mkdirSync } from "node:fs";
import { openStore } from "./store.js";

export function localStore() {
  if (process.env.NODE_ENV === "production") throw Error("Local use only");
  mkdirSync(".labs-local",{recursive:true,mode:0o700});
  return openStore(".labs-local/layout.sqlite");
}
export const development = process.env.NODE_ENV !== "production" && process.argv.includes("--isolated-development");
