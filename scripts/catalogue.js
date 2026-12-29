import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { routes } from "../src/layouts/pages.js";

const read = path => readFileSync(path, "utf8");
const home = read("public/index.html");
const rows = [];
function record(id, name, type, category, route, search, note = "") {
  const path = route + (route.endsWith("/") ? "index.html" : "");
  const source = "public" + path, generated = "dist" + path;
  assert(read(source).length && read(generated).length, path);
  assert(name && category && !rows.some(r => r.id === id || r.route === route), id);
  rows.push({id, name, type, category, route, source, generated, search, note,
    verification: "source and generated entries present"});
}

for (const [, classes, slug, body] of home.matchAll(/<a class="project-card ([^"]+)" href="\/sites\/([\w-]+)\/">([\s\S]*?)<\/a>/g)) {
  const route = `/sites/${slug}/`, html = read(`public${route}index.html`);
  const game = html.includes("/assets/js/game-ui.js");
  assert.equal(game, classes.split(" ").includes("arcade"), slug);
  const type = game ? "game" : slug === "tools" ? "collection" : "utility";
  const links = home.split(`href="${route}"`).length - 1;
  record(slug, body.match(/<h2>([^<]+)<\/h2>/)[1], type, game ? "Games" : "Tools",
    route, type !== "collection", links > 1 ? `${links} homepage links, single collection` :
      slug === "password" ? "Standalone; distinct from tool:password-generator" : "");
}
// Evaluate the project's own catalogue with its browser global isolated from Node.
const scope = {window: {}};
runInNewContext(read("public/sites/tools/shared/catalog.js"), scope, {timeout: 1000});
for (const {id, name, cat} of scope.window.LXT_TOOLS) {
  assert.match(id, /^[a-z0-9-]+$/);
  record(`tool:${id}`, name, "tool", cat, `/sites/tools/${id}/`, true,
    id === "password-generator" ? "Tools edition; distinct from /sites/password/" : "");
}
const alias = "/sites/websites/100-useful-websites.html";
assert.equal(read("public" + alias), read("public/sites/websites/index.html"));
record("websites-alias", "100 Useful Websites", "alias", "Tools", alias, false, "Duplicate of /sites/websites/");
record("ascii-readme", "ASCII Generator README", "documentation", "Documentation", "/sites/ascii/Readme.html", false);
record("home", "Legendary Labs", "page", "Home", "/", false, "#projects and #games are fragments");
record("404", "Page not found", "error", "Error", "/404.html", false);
for (const tree of ["public","dist"]) {
  const files = readdirSync(tree,{recursive:true}).filter(p=>p.endsWith(".html")).map(p=>tree+"/"+p.replaceAll("\\","/"));
  const expected=rows.map(r=>tree==="public"?r.source:r.generated);
  if(tree==="dist") expected.push(...routes.map(id=>`dist/${id}/index.html`));
  assert.deepEqual(files.sort(), expected.sort(), "Unaccounted HTML");
}
const totals = key => Object.fromEntries(Object.entries(Object.groupBy(rows.filter(r=>key==="type"||r.type==="tool"),r=>r[key])).map(([k,v])=>[k,v.length]));
console.log(totals("type"), totals("category"), "searchable:", rows.filter(r=>r.search).length);
const file = "docs/catalogue.json";
if (process.argv.includes("--write")) writeFileSync(file, JSON.stringify(rows,null,2)+"\n");
else assert.deepEqual(JSON.parse(read(file)), rows);
