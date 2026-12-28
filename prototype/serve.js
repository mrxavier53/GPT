// Run with node prototype/serve.js. Only the isolated study is served here.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const files = new Map([
  ["/", ["index.html","text/html"]],
  ["/study.css", ["study.css","text/css"]],
  ["/study.js", ["study.js","text/javascript"]],
  ["/satin.frag", ["satin.frag","text/plain"]],
  ["/views", ["views.html","text/html"]],
]);
for (const viewport of ["desktop","phone","landscape","tablet"]) {
  for (const mode of ["pearl","obsidian","eclipse"]) {
    const file = `${viewport}-${mode}.png`;
    files.set(`/views/${file}`,[`../.checks/golden-phase4/${file}`,"image/png"]);
  }
}
const port = 4186;
createServer(async (req,res) => {
  const entry = files.get(req.url.split("?")[0]);
  if (!entry || req.headers.host !== `127.0.0.1:${port}` || !["GET","HEAD"].includes(req.method))
    return res.writeHead(404).end();
  try {
    const bytes = await readFile(new URL(entry[0],import.meta.url));
    res.writeHead(200,{"Content-Type":entry[1]+"; charset=utf-8","Cache-Control":"no-store",
      "X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex"});
    res.end(bytes);
  } catch { res.writeHead(500).end(); }
}).listen(port,"127.0.0.1",()=>console.log(`Golden material study: http://127.0.0.1:${port}/`));
