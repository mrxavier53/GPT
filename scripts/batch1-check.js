import assert from "node:assert/strict";
import { once } from "node:events";
import { createHash, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openStore } from "../server/store.js";
import { authentication, lifetime } from "../server/auth.js";
import { createApp } from "../server/app.js";
import { layouts } from "../src/layouts/registry.js";

const temp = mkdtempSync(join(tmpdir(),"labs-batch1-"));
const path = join(temp,"test.sqlite");
const password = randomUUID();
const catalogue = JSON.parse(readFileSync("docs/catalogue.json","utf8"));
let store, server, base, browser, time = Date.now();
const now = () => time;
async function start() {
  store = openStore(path);
  server = createApp(store,{now}).listen(0,"127.0.0.1");
  await once(server,"listening");
  base = `http://127.0.0.1:${server.address().port}`;
  return authentication(store,{now});
}
async function stop() {
  if (server?.listening) {
    server.close();
    server.closeAllConnections();
    await once(server,"close");
  }
  store?.db.close();
  server = store = null;
}
function api(route, data, cookie="", csrf="", origin=base) {
  const headers = {Cookie:cookie,Origin:origin,"Content-Type":"application/json",
    "X-Layout-Request":"local","X-CSRF-Token":csrf};
  return fetch(base+"/api/layout"+route,{headers,method:data ? route==="/publish"?"PUT":"POST":"GET",
    body:JSON.stringify(data)});
}
async function login() {
  const response = await api("/login",{password});
  assert.equal(response.status,200);
  const raw = response.headers.get("set-cookie");
  for (const flag of ["HttpOnly","Secure","SameSite=Strict","Path=/"]) assert(raw.includes(flag));
  const cookie = raw.split(";")[0];
  const {csrf} = await (await api("/session",undefined,cookie)).json();
  assert(csrf);
  return {cookie,csrf};
}
const change = (layout,revision)=>({layout,revision,operation:randomUUID(),confirmed:true});
try {
  let auth = await start();
  assert.deepEqual(Object.keys(layouts),["classic","golden"]);
  assert.equal((await fetch(base+"/layout")).status,503);
  assert.equal((await api("/login",{password})).status,503);
  assert.equal((await (await api("")).json()).layout,"classic");
  assert((await (await fetch(base+"/")).text()).includes("Prism orbit"));
  await assert.rejects(auth.replace(randomUUID().slice(0,4)));
  await authentication(store,{development:true}).replace(randomUUID().slice(0,4));
  assert(!auth.available());
  await auth.replace(password);
  assert((await (await fetch(base+"/layout")).text()).includes('id="login"'));
  for (const id of Object.keys(layouts))
    assert.equal((await fetch(base+"/layout/preview/"+id)).status,401);
  assert.equal((await api("/publish",change("golden",1))).status,401);
  for (let n=0;n<5;n++) assert.equal((await api("/login",{password:randomUUID()})).status,401);
  assert.equal((await api("/login",{password})).status,429);
  time += 61000;
  const {cookie,csrf} = await login();
  const rawToken = cookie.slice(cookie.indexOf("=")+1);
  assert(Buffer.from(rawToken,"base64url").length >= 32);
  const saved = store.db.prepare("SELECT digest FROM sessions").get();
  assert(saved.digest === createHash("sha256").update(rawToken).digest("hex"));
  const publish = data=>api("/publish",data,cookie,csrf);
  assert.equal((await api("/publish",change("golden",1),cookie)).status,403);
  assert.equal((await api("/publish",change("golden",1),cookie,csrf,"https://invalid.example")).status,403);
  for (const invalid of ["unknown","__proto__",null,{}])
    assert.equal((await publish(change(invalid,1))).status,400);
  assert.equal((await publish({...change("golden",1),confirmed:false})).status,400);
  const first = change("golden",1);
  store.db.exec("CREATE TRIGGER interrupt BEFORE INSERT ON operations BEGIN SELECT RAISE(ABORT,'test'); END");
  assert.equal((await publish(first)).status,503);
  assert.equal(store.current().revision,1);
  store.db.exec("DROP TRIGGER interrupt");
  const second = change("golden",1);
  const outcomes = await Promise.all([publish(first),publish(second)]);
  assert.deepEqual(outcomes.map(r=>r.status).sort(),[200,409]);
  assert.equal((await publish(outcomes[0].ok ? first : second)).status,200);
  assert.equal(store.current().revision,2);
  assert.equal((await api("/logout",{},cookie,csrf)).status,200);
  assert.equal((await publish(first)).status,401);
  const idle = await login();
  time += 30*60_000;
  assert.equal((await api("/session",undefined,idle.cookie)).status,401);
  const absolute = await login();
  for (let elapsed=0;elapsed<lifetime;elapsed+=20*60_000) {
    assert.equal((await api("/session",undefined,absolute.cookie)).status,200);
    time += 20*60_000;
  }
  assert.equal((await api("/session",undefined,absolute.cookie)).status,401);
  const rotated = await login();
  await auth.replace(password);
  assert.equal((await api("/session",undefined,rotated.cookie)).status,401);
  await stop();
  time = Date.now();
  auth = await start();
  assert.equal(store.current().layout,"golden");
  assert.equal(store.current().revision,2);
  console.log("Authentication, expiry, rotation, throttling, origin, CSRF, rollback, conflict, retry and restart passed.");
  for (const row of catalogue) {
    const response = await fetch(base+row.route);
    assert.equal(response.status,row.type==="error"?404:200,row.route);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (row.route.startsWith("/sites/")) assert(bytes.equals(readFileSync(row.generated)),row.route);
  }
  const missing = await fetch(base+"/missing");
  assert.equal(missing.status,404);
  assert((await missing.text()).includes('data-layout="golden"'));
  console.log("Manifest routes and /sites/ byte equality under Golden passed.");
  browser = await chromium.launch({channel:"chrome"});
  const context = await browser.newContext({reducedMotion:"reduce"});
  const errors = [];
  context.on("page",page=>{
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(m.type()==="error" && !m.text().includes("ERR_FAILED")) errors.push(m.text());});
  });
  context.setDefaultTimeout(6500);
  const page = await context.newPage();
  await page.goto(base+"/#games");
  assert.equal(await page.locator("li:visible").count(),catalogue.filter(r=>r.type==="game").length);
  await page.click('a[href="#projects"]');
  await page.waitForFunction(()=>location.hash==="#projects" && !document.querySelector("li[hidden]"));
  assert.equal(await page.locator("li:visible").count(),catalogue.filter(r=>["game","utility","collection"].includes(r.type)).length);
  await page.goto(base+"/layout");
  await page.fill("#password",password);
  await page.click("button");
  await page.waitForSelector("#published");
  await page.waitForFunction(()=>document.querySelector("input:checked")?.value==="golden");
  await page.evaluate(()=>{
    localStorage.setItem("labs.visuals.v1",JSON.stringify({quality:"Static"}));
    localStorage.setItem("legendaryLabsMusic","on");
  });
  const storage = () => page.evaluate(()=>JSON.stringify({...localStorage}));
  const before = await storage();
  for (const id of ["golden","classic"]) {
    await page.check(`[value=${id}]`);
    const opened = context.waitForEvent("page");
    await page.click("#preview");
    const preview = await opened;
    await preview.waitForSelector(`html[data-layout=${id}][data-preview]`);
    if (id==="classic") {
      assert(await preview.locator("audio").evaluate(audio=>audio.paused));
      await preview.click("#qualityBtn");
      await preview.selectOption("#gameQuality","High");
      await preview.click("#fx-cursor");
      await preview.keyboard.press("Escape");
      await preview.click("#musicBtn");
    }
    await preview.close();
    assert.equal(await storage(),before);
    assert.equal(store.current().revision,2);
  }
  await page.click("#save");
  await page.click("#cancel");
  assert.equal(store.current().revision,2);
  await page.route("**/api/layout/publish",async route=>{
    await route.fetch();
    await route.abort("failed");
  },{times:1});
  await page.click("#save");
  await page.click("#confirm");
  await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("Rechecked:"));
  assert.equal(store.current().layout,"classic");
  const visitor = await browser.newPage({reducedMotion:"reduce"});
  await visitor.addInitScript(()=>localStorage.setItem("labs.visuals.v1",JSON.stringify({quality:"Static"})));
  await visitor.goto(base+"/layout");
  await visitor.waitForSelector("#login");
  await visitor.goto(base+"/#games");
  await visitor.waitForFunction(()=>document.querySelector(".library button:nth-child(2)")?.ariaPressed==="true");
  assert.equal(await visitor.locator(".project-card:not([hidden]):not(.arcade)").count(),0);
  assert.equal(await visitor.locator(".project-card:not([hidden])").count(),catalogue.filter(r=>r.type==="game").length);
  await visitor.close();
  await page.check("[value=golden]");
  await page.click("#save");
  await page.click("#confirm");
  await page.waitForFunction(()=>document.querySelector("#status").textContent.startsWith("Saved"));
  await page.reload();
  await page.waitForSelector("#logout");
  await page.waitForFunction(()=>document.querySelector("input:checked")?.value==="golden");
  await page.click("#logout");
  await page.waitForSelector("#login");
  assert.equal((await context.request.get(base+"/layout/preview/golden")).status(),401);
  assert.deepEqual(errors,[]);
  await page.fill("#password",password);
  await page.click("button");
  await page.waitForFunction(()=>document.querySelector("input:checked")?.value==="golden");
  time += 30*60_000;
  await page.check("[value=classic]");
  await page.click("#save");
  await page.click("#confirm");
  await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("Session expired"));
  assert.equal(store.current().layout,"golden");
  assert(errors.every(message=>message.includes("401")));
  store.db.exec("DELETE FROM publication");
  assert.equal((await api("")).status,503);
  assert((await (await fetch(base+"/")).text()).includes('data-layout="classic"'));
  console.log("Chrome: login, both previews, preference isolation, cancel, lost response, save, reload, logout, console and recovery passed.");
} finally {
  await browser?.close();
  await stop();
  rmSync(temp,{recursive:true,force:true});
}
