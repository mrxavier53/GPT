import assert from "node:assert/strict";
import {once} from "node:events";
import {mkdtempSync,readFileSync,existsSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomUUID} from "node:crypto";
import {chromium} from "playwright-core";
import {createApp} from "../server/app.js";
import {firstRun} from "../server/bootstrap.js";
import {openStore} from "../server/store.js";

const dir=mkdtempSync(join(tmpdir(),"labs-setup-"));
const file=join(dir,"setup-code.txt"), db=join(dir,"layout.sqlite");
const password=randomUUID();
let store,app,browser;
async function start(){
  store=openStore(db);
  app=createApp(store,{setup:firstRun(file)}).listen(0,"127.0.0.1");
  await once(app,"listening");
  return `http://127.0.0.1:${app.address().port}`;
}
async function stop(){
  if(app?.listening){
    const closed=once(app,"close");
    app.close();
    app.closeAllConnections();
    await closed;
  }
  store?.db.close();
  store=null;
}
try{
  const base=await start();
  browser=await chromium.launch({channel:"chrome"});
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/layout");
  await page.waitForSelector("#setup");
  const code=readFileSync(file,"utf8").trim();
  assert(! (await page.content()).includes(code));
  assert.equal((await fetch(base+"/.labs-local/setup-code.txt")).status,404);
  const submit=(value,origin=base)=>fetch(base+"/api/layout/setup",{
    method:"POST",headers:{"Content-Type":"application/json","X-Layout-Request":"local",Origin:origin},
    body:JSON.stringify({code:value,password})
  });
  assert.equal((await submit("incorrect")).status,403);
  assert.equal((await submit(code,"https://invalid.example")).status,403);
  await page.fill("#code",code);
  await page.fill("#password",password);
  await page.fill("#repeat",password);
  await page.click("#setup button");
  await page.waitForSelector("#login");
  assert(!existsSync(file));
  assert.equal((await submit(code)).status,401);
  await page.fill("#password",password);
  await page.click("#login button");
  await page.check("[value=golden]");
  await page.click("#save");
  await page.click("#confirm");
  await page.waitForFunction(()=>document.querySelector("#status").textContent.startsWith("Saved"));
  await stop();
  const restarted=await start();
  assert.equal((await (await fetch(restarted+"/api/layout")).json()).layout,"golden");
  assert((await (await fetch(restarted+"/")).text()).includes('data-layout="golden"'));
  assert((await (await fetch(restarted+"/layout")).text()).includes('id="login"'));
  assert(!existsSync(file));
  assert.deepEqual(errors,[]);
  console.log("Setup, private code, origin, replay rejection, login, save and restart passed");
} finally {
  await browser?.close();
  await stop();
  rmSync(dir,{recursive:true,force:true});
}
