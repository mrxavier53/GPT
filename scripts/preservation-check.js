import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";

const original = JSON.parse(readFileSync(".local-cache/batch1-original/sha256.json","utf8"));
const allowed = new Set([".gitignore","package.json","scripts/build.js","src/lab.js",
  "scripts/check.js","public/index.html","dist/index.html","dist/assets/lab.js"]);
let checked = 0;
for (const [path,hash] of Object.entries(original)) {
  if (allowed.has(path)) continue;
  assert.equal(createHash("sha256").update(readFileSync(path)).digest("hex"),hash,path);
  checked++;
}
for (const root of ["public/sites","dist/sites","public/assets","src/graphics","portfolio","../Ready to Upload",".recovery"]) {
  for (const file of readdirSync(root,{recursive:true,withFileTypes:true})) {
    if (file.isDirectory()) continue;
    const path = `${file.parentPath}/${file.name}`.replaceAll("\\","/");
    assert(Object.hasOwn(original,path),`Unexpected protected file: ${path}`);
  }
}
console.log(`${checked} unchanged hashes; ${allowed.size} explicitly allowed original paths.`);
