import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { authentication, lifetime } from "./auth.js";
import { localStore, development } from "./local.js";
import { firstRun } from "./bootstrap.js";
import { publicRoutes } from "./public.js";
import { validLayout } from "../src/layouts/registry.js";

const cookieName = "__Host-labs-layout";
const cookie = token => `${cookieName}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${token ? lifetime/1000 : 0}`;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const html = "text/html; charset=utf-8";
const adminCsp = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'";
const send = (res,status,body,type=html) => res.writeHead(status,{"Content-Type":type}).end(body);
const json = (res,status,data={}) => send(res,status,JSON.stringify(data),"application/json");
const reject = (res,status) => json(res,status,{error:"Request unsuccessful"});
const exact = (object,keys) => object && Object.keys(object).length === keys.length &&
  keys.every(key=>Object.hasOwn(object,key));

async function body(req) {
  if (req.headers["content-type"] !== "application/json") return null;
  let raw = "";
  for await (const chunk of req) {
    raw += chunk.toString("latin1");
    if (raw.length > 2048) return null;
  }
  try {
    const data = JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.from(raw,"latin1")));
    return data && Object.getPrototypeOf(data) === Object.prototype ? data : null;
  } catch { return null; }
}

export function createApp(store, options = {}) {
  const pages = publicRoutes(store);
  let auth;
  try { if (store) auth = store.auth ?? authentication(store, options); }
  catch { console.error("Local authentication unavailable."); }
  const setup = !options.origin && !store?.auth && options.setup;
  const asset = name => readFileSync("src/admin/"+name,"utf8");
  const script = asset("manager.js"), css = asset("manager.css");
  const shell = asset("shell.html").replace("{{mode}}",store?.auth?"MongoDB":"Local only");
  const views = {login:asset("login.html"), setup:asset("setup.html"), dashboard:asset("dashboard.html"),
    unavailable:`<h1>Layout Manager unavailable</h1><p>Check database access and administrator setup on the server. Saving is disabled.</p><a href="/">Return home</a>`};
  async function view(res, name) {
    const selected=await pages.selected();
    send(res,name === "unavailable" ? 503 : 200,
      shell.replace("{{layout}}",selected).replace("{{content}}",views[name]));
  }
  return createServer(async (req,res) => {
    const origin = options.origin ?? `http://127.0.0.1:${req.socket.localPort}`;
    const path = req.url.split("?")[0];
    const manager = path === "/layout" || path === "/layout/";
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Referrer-Policy","same-origin");
    try {
      if (req.headers.host !== new URL(origin).host || !req.url.startsWith("/") || req.url.startsWith("//"))
        return reject(res,403);
      const read = req.method === "GET" || req.method === "HEAD";
      if (!manager && !path.startsWith("/layout/") && !path.startsWith("/api/")) {
        if (!read) return reject(res,405);
        await pages.serve(path,res);
        return;
      }
      res.setHeader("Cache-Control","no-store");
      res.setHeader("X-Robots-Tag","noindex, nofollow");
      res.setHeader("X-Frame-Options","DENY");
      res.setHeader("Referrer-Policy","no-referrer");
      res.setHeader("Content-Security-Policy",adminCsp);
      res.setHeader("Cross-Origin-Resource-Policy","same-origin");
      if (read && path === "/api/layout") return json(res,200,await store.current());
      if (read && path === "/layout/manager.css") return send(res,200,css,"text/css");
      if (read && path === "/layout/manager.js") return send(res,200,script,"text/javascript");
      if (req.headers["sec-fetch-site"] === "cross-site") return reject(res,403);
      if (req.url !== path) return reject(res,400);
      const token = (req.headers.cookie || "").split(/;\s*/).find(v=>v.startsWith(cookieName+"="))?.slice(cookieName.length+1);
      if (!read && (req.headers.origin !== origin || req.headers["x-layout-request"] !== "local"))
        return reject(res,403);
      if (setup && auth?.unconfigured()){
        if (manager && read) {
          setup.prepare();
          return view(res,"setup");
        }
        if (path==="/api/layout/setup" && req.method==="POST"){
          const data=await body(req);
          if(!exact(data,["code","password"]) || !setup.accepts(data.code)) return reject(res,403);
          if(typeof data.password!=="string" || !data.password.trim() || data.password.length<14 || data.password.length>256)
            return reject(res,400);
          await auth.replace(data.password,true);
          setup.finish();
          return json(res,200);
        }
      }
      if (!(await auth?.available())) return manager ? view(res,"unavailable") : reject(res,503);
      if (path === "/api/layout/login" && req.method === "POST") {
        const data = await body(req);
        if (!exact(data,["password"]) || typeof data.password !== "string" ||
          !data.password || data.password.length > 256) return reject(res,400);
        const login = await auth.login(data.password,token);
        if (login.status === 429) res.setHeader("Retry-After","60");
        if (!login.token) return reject(res,login.status);
        res.setHeader("Set-Cookie",cookie(login.token));
        return json(res,200);
      }
      // Consume the body before checking authorization so expiry/revocation during
      // a slow upload cannot authorize a later write.
      const data = read ? null : await body(req);
      const session = await auth.session(token);
      if (manager && read) return view(res,session ? "dashboard" : "login");
      if (!session) return reject(res,401);
      const preview = /^\/layout\/preview\/(classic|golden)\/?$/.exec(path);
      if (preview && read) {
        res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'");
        return send(res,200,pages.preview(preview[1]));
      }
      if (read && path === "/api/layout/session") return json(res,200,session);
      if (read) return reject(res,404);
      if (!data || req.headers["x-csrf-token"] !== session.csrf) return reject(res,403);
      if (path === "/api/layout/logout" && req.method === "POST" && exact(data,[])) {
        await auth.revoke(token);
        res.setHeader("Set-Cookie",cookie(""));
        return json(res,200);
      }
      if (path === "/api/layout/publish" && req.method === "PUT") {
        if (!exact(data,["layout","revision","operation","confirmed"]) ||
            !validLayout(data.layout) || !Number.isSafeInteger(data.revision) || data.revision < 1 ||
            typeof data.operation !== "string" || !uuid.test(data.operation) || data.confirmed !== true)
          return reject(res,400);
        const result = await store.publish(data);
        return json(res,result.conflict ? 409 : 200,result.current);
      }
      return reject(res,405);
    } catch {
      if (res.headersSent) return res.destroy();
      if (manager) return view(res,"unavailable");
      return reject(res,503);
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.NODE_ENV === "production") throw Error("Local use only");
  let store;
  try { store = localStore(); } catch { console.error("Local database unavailable. Using Classic."); }
  const server = createApp(store,{development,setup:firstRun(".labs-local/setup-code.txt")});
  server.on("error",error=>{
    console.error(error.code==="EADDRINUSE"?"Port 4174 is busy. Close the existing server first.":error.message);
    process.exitCode=1;
  });
  server.listen(4174,"127.0.0.1",()=>{
    const url="http://127.0.0.1:4174/";
    console.log(`Local only: ${url} · Golden: ${url}golden/ · Manager: ${url}layout`);
    if(process.platform==="win32" && process.argv.includes("--open") && !process.env.LABS_NO_BROWSER)
      spawn("explorer.exe",[url],{stdio:"ignore"}).on("error",()=>console.log(`Open ${url} in your browser.`));
  });
}
