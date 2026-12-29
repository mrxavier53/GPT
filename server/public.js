import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { defaultLayout, documents } from "../src/layouts/registry.js";

const mime = {
  ".html":"text/html; charset=utf-8", ".css":"text/css", ".js":"text/javascript",
  ".json":"application/json", ".ico":"image/x-icon", ".svg":"image/svg+xml",
  ".png":"image/png", ".jpg":"image/jpeg", ".mp3":"audio/mpeg", ".txt":"text/plain",
  ".md":"text/plain", ".webp":"image/webp"
};
export function publicRoutes(store) {
  const pages = documents();
  // Only serve known build files. Never resolve a browser path against the project root.
  const files = new Map([
    ["/local/golden.js","src/layouts/golden.js"],
    ["/local/projects.js","src/shared/projects.js"]
  ]);
  for (const entry of readdirSync("dist", {recursive:true})) {
    const path = "/" + entry.replaceAll("\\","/");
    if (mime[extname(path)] && !["/index.html","/404.html"].includes(path))
      files.set(path,"dist"+path);
  }
  async function selected() {
    try { return (await store.current()).layout; } catch { return defaultLayout; }
  }
  async function serve(path, res) {
    if (files.has(path+"/index.html")) {
      res.writeHead(308,{Location:path+"/"}).end();
      return;
    }
    const file = files.get(path.endsWith("/") ? path+"index.html" : path);
    if (file) {
      const bytes = await readFile(file);
      res.writeHead(200,{"Content-Type":mime[extname(file)],"Content-Length":bytes.length}).end(bytes);
      return;
    }
    const home = path === "/" || path === "/index.html";
    const layout = await selected();
    res.writeHead(home ? 200 : 404,{"Content-Type":mime[".html"],"Cache-Control":"no-store"})
      .end(home ? pages.home(layout) : pages.missing(layout));
  }
  return {serve, selected, preview:id => pages.home(id,true)};
}
