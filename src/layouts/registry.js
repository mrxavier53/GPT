import { readFileSync } from "node:fs";

export const layouts = Object.freeze({classic: "Classic", golden: "Golden"});
export const validLayout = id => typeof id === "string" && Object.hasOwn(layouts, id);
export const defaultLayout = "classic";
const read = path => readFileSync(path, "utf8");

export function documents() {
  const home = {classic: read("dist/index.html"),
    golden: read("dist/golden/index.html")};
  const missing = read("dist/404.html");
  return {
    home(id, preview = false) {
      if (!validLayout(id)) throw Error("Invalid layout");
      if (!preview) return home[id];
      return home[id].replace("<html ", "<html data-preview ")
        .replace("<title>", "<title>Preview · ")
        .replace(/<body[^>]*>/, '$&<div role="status" style="position:relative;z-index:10;text-align:center">Local preview · Changes are temporary · <a href="/layout">Layout Manager</a></div>');
    },
    missing(id) {
      const page = missing.replace("<html ", `<html data-layout="${id}" `);
      return id === "golden" ? page.replace(/<style>.*?<\/style>/s,"").replace("<h1>", "<h1>Golden · ") : page;
    }
  };
}
