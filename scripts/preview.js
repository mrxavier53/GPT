import http from "node:http";
import { spawn } from "node:child_process";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { pathToFileURL } from "node:url";

const types = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  ico: "image/x-icon",
  svg: "image/svg+xml",
  mp3: "audio/mpeg",
  json: "application/json",
  woff2: "font/woff2",
};
export function preview(port = 0) {
  const root = resolve("dist");
  return http
    .createServer(async (req, res) => {
      try {
        const url = new URL(req.url, "http://localhost");
        let file = resolve(root, "." + decodeURIComponent(url.pathname));
        if (file !== root && !file.startsWith(root + sep)) throw Error();
        if ((await stat(file)).isDirectory()) {
          if (!url.pathname.endsWith("/"))
            return res
              .writeHead(301, { location: url.pathname + "/" + url.search })
              .end();
          file = resolve(file, "index.html");
        }
        const data = await readFile(file);
        res
          .writeHead(200, {
            "content-type": types[extname(file).slice(1)] || "text/plain",
            "content-length": data.length,
          })
          .end(data);
      } catch {
        res
          .writeHead(404, { "content-type": "text/html" })
          .end(await readFile("dist/404.html").catch(() => "Not found"));
      }
    })
    .listen(port, "127.0.0.1");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = "http://127.0.0.1:4173/";
  preview(4173).on("error", (error) => {
    console.error(error.code === "EADDRINUSE"
      ? "Port 4173 is busy. Close the other preview first."
      : error.message);
    process.exitCode = 1;
  }).once("listening", () => {
    console.log(url);
    if (process.platform === "win32" && process.argv.includes("--open") && !process.env.LABS_NO_BROWSER) {
      spawn("explorer.exe", [url], { stdio: "ignore" })
        .on("error", () => console.log("Open the link above in your browser."));
    }
  });
}
