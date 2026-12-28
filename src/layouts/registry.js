import { readFileSync } from "node:fs";

export const layouts = Object.freeze({classic: "Classic", golden: "Golden"});
export const validLayout = id => typeof id === "string" && Object.hasOwn(layouts, id);
export const defaultLayout = "classic";
const read = path => readFileSync(path, "utf8");

export function documents() {
  const catalogue = JSON.parse(read("docs/catalogue.json"));
  const links = catalogue.filter(item => ["game", "utility", "collection"].includes(item.type))
    .map(({route, type, name}) => {
      if (!/^\/sites\/[\w-]+\/$/.test(route)) throw Error("Invalid destination");
      return `<li data-type="${type}"><a href="${route}">${name.replaceAll("&","&amp;").replaceAll("<","&lt;")}</a></li>`;
    }).join("\n");
  const home = {classic: read("dist/index.html"),
    golden: read("src/layouts/golden.html").replace("<!-- destinations -->", () => links)};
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
