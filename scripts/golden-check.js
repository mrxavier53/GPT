// Public routes only. No local store, manager session or administrator setup.
import assert from "node:assert/strict";
import {once} from "node:events";
import {createServer} from "node:http";
import {mkdirSync,readFileSync} from "node:fs";
import {chromium} from "playwright-core";
import {publicRoutes} from "../server/public.js";
import {information} from "../src/layouts/pages.js";

const catalogue=JSON.parse(readFileSync("docs/catalogue.json","utf8"));
const projects=catalogue.filter(r=>r.search||r.type==="collection");
const folder=process.env.GOLDEN_CHECK_OUTPUT || ".checks/batch3";
mkdirSync(folder,{recursive:true});
let layout="golden";
const pages=publicRoutes({current:()=>({layout})});
const server=createServer((req,res)=>pages.serve(req.url.split("?")[0],res));
server.listen(0,"127.0.0.1");
await once(server,"listening");
const base=`http://127.0.0.1:${server.address().port}`;
const errors=[];
let browser;
function monitor(p){
  p.setDefaultTimeout(15000);
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(m.type()==="error"||/validation error/i.test(m.text()))errors.push(m.text().slice(0,250));});
  p.on("response",r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
}
const settled=(p,dark)=>p.waitForFunction(v=>document.documentElement.style.getPropertyValue("--slide")===v,dark?"1":"0");
async function fits(page){
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page.url());
}
try {
  browser=await chromium.launch({channel:"chrome"});
  const p=await browser.newPage({viewport:{width:1366,height:864},colorScheme:"light"});
  monitor(p);
  await p.addInitScript(()=>{
    window.policies=0;
    Object.defineProperty(window,"LabsPerformance",{set(obj){
      const original=obj.create;
      obj.create=(...args)=>{window.policies++;return original(...args);};
      Object.defineProperty(window,"LabsPerformance",{value:obj});
    },configurable:true});
  });
  await p.goto(base+"/");
  await p.waitForSelector("#stage.ready canvas");
  await p.waitForSelector("#material canvas");
  await settled(p,false);
  assert.equal(await p.evaluate(()=>window.policies),1);
  console.log("Classic Prism and satin:",await p.locator("#rendererStatus").textContent(),await p.locator("html").getAttribute("data-renderer"));
  await p.waitForTimeout(1100);
  await p.screenshot({path:`${folder}/desktop-pearl.png`});
  const paths=await p.locator("#projects a").evaluateAll(links=>links.map(a=>a.pathname));
  assert.deepEqual(paths.sort(),projects.map(r=>r.route).sort());
  const links=new Set(paths);
  await p.click("#musicBtn");
  await p.waitForFunction(()=>!document.querySelector("audio").paused);
  await p.click("#musicBtn");
  await p.waitForFunction(()=>document.querySelector("audio").paused);
  await p.click("#switch");
  await settled(p,true);
  await p.screenshot({path:`${folder}/desktop-obsidian.png`});
  await p.evaluate(()=>{navigator.clipboard.writeText=async value=>{window.copied=value;};});
  await p.click("#share");
  await p.waitForFunction(()=>document.querySelector("#shareStatus").textContent==="Golden link copied");
  assert.equal(await p.evaluate(()=>window.copied),base+"/golden/");
  await p.reload();
  await settled(p,true);
  assert.equal(await p.evaluate(()=>localStorage.getItem("labs.golden.theme.v1")),"obsidian");
  await p.click("#qualityBtn");
  await p.selectOption("#quality","Compatibility");
  await p.waitForFunction(()=>document.documentElement.dataset.renderer==="Canvas2D" && document.querySelector("#rendererStatus").textContent.includes("Canvas 2D"));
  await p.waitForSelector("#material canvas");
  await p.selectOption("#quality","Static");
  await p.waitForFunction(()=>!document.querySelector("canvas"));
  await p.selectOption("#quality","Auto");
  await p.waitForSelector("#material canvas");
  await p.waitForSelector("#stage.ready canvas");
  await p.keyboard.press("Escape");
  assert.equal(await p.evaluate(()=>localStorage.getItem("labs.visuals.v1")),null);
  await p.click('#links a[href="#games"]');
  await p.waitForFunction(()=>document.querySelectorAll("li:not([hidden])").length===12);
  await p.waitForSelector("#stage.sleep",{state:"attached"});
  await p.click('[data-filter="utility"]');
  assert.equal(await p.locator("[data-kind]:visible").count(),4);
  await p.click('[data-filter="tool"]');
  assert.equal(await p.locator("[data-kind]:visible").count(),50);
  await p.selectOption("#category","Developer");
  assert.equal(await p.locator("[data-kind]:visible").count(),catalogue.filter(r=>r.category==="Developer").length);
  await p.click('[data-filter="all"]');
  for(const [query,path] of [["translate a message","translator"],["speed test","reflex-rush"],["games","maze-escape"],["utilities","ascii"],["tools","tools/json-formatter"]]){
    await p.fill("#search",query);
    assert(await p.locator(`#projects a[href="/sites/${path}/"]`).isVisible(),query);
  }
  for(const row of projects){
    await p.fill("#search",row.name);
    assert(await p.locator(`#projects a[href="${row.route}"]`).isVisible(),row.name);
  }
  await p.fill("#search","zznoresults");
  await p.click("#empty button");
  assert.equal(await p.locator("[data-kind]:visible").count(),projects.length);
  await p.fill("#search","JSON Formatter");
  await p.press("#search","ArrowDown");
  assert.equal(await p.evaluate(()=>document.activeElement.pathname),"/sites/tools/json-formatter/");
  await p.press("#search","Enter");
  await p.waitForURL("**/sites/tools/json-formatter/");
  console.log("Catalogue, search, keyboard, categories, music, themes, quality and offscreen Prism passed");
  for(const dark of [true,false]){
    await p.emulateMedia({reducedMotion:"reduce"});
    await p.goto(base+"/golden/");
    await settled(p,true);
    if(!dark) await p.click("#switch");
    await settled(p,dark);
    for(const id of ["golden",...Object.keys(information)]){
      await p.goto(`${base}/${id}/`);
      await settled(p,dark);
      assert.equal(await p.locator("html").getAttribute("data-running"),"false");
      assert((await p.title()).includes("Legendary Labs"));
      assert(await p.locator('meta[name="description"]').getAttribute("content"));
      for(const path of await p.locator("a").evaluateAll(nodes=>nodes.map(a=>a.pathname))) links.add(path);
      for(const [width,height] of [[320,568],[390,844],[768,1024],[844,390],[1366,768]]){
        await p.setViewportSize({width,height});
        await fits(p);
      }
    }
  }
  for(const path of links){
    const r=await fetch(base+path);
    assert.equal(r.status,200,path);
    await r.arrayBuffer();
  }
  console.log(links.size,"unique destinations, both palettes, 5 information pages, 5 sizes passed");
  layout="classic";
  await p.goto(base+"/");
  await p.waitForSelector(".library");
  assert.equal(await p.locator(".project-card").count(),17);
  assert.equal(await p.locator("#material").count(),0);
  await p.close();
  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  monitor(phone);
  await phone.goto(base+"/golden/");
  await settled(phone,false);
  for(const mode of ["pearl","obsidian"]){
    if(mode==="obsidian") await phone.tap("#switch");
    await settled(phone,mode==="obsidian");
    await phone.waitForSelector("#stage.ready canvas");
    await phone.screenshot({path:`${folder}/phone-${mode}.png`});
  }
  await phone.tap("#menu");
  await phone.tap('#links a[href="#tools"]');
  await phone.waitForFunction(()=>document.querySelectorAll("[data-kind]:not([hidden])").length===50);
  await phone.fill("#search","JSON Formatter");
  assert.equal(await phone.locator("[data-kind]:visible").count(),1);
  await phone.tap("#system");
  await settled(phone,false);
  await phone.close();
  const invalid=await browser.newPage({reducedMotion:"reduce"});
  monitor(invalid);
  await invalid.addInitScript(()=>localStorage.setItem("labs.golden.visuals.v1",JSON.stringify("old")));
  for(const path of ["/golden/","/about/"]){
    await invalid.goto(base+path);
    await invalid.waitForSelector("#material canvas");
    await invalid.click("#switch");
    await settled(invalid,path==="/golden/");
  }
  await invalid.close();
  console.log("Invalid graphics preference recovery passed");
  for(const mode of ["Canvas2D","CSS"]){
    const test=await browser.newPage({viewport:{width:640,height:840}});
    monitor(test);
    await test.addInitScript(mode=>{
      Object.defineProperty(navigator,"gpu",{value:undefined});
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return mode==="Canvas2D" && type==="2d"?get.call(this,type,...args):null;
      };
    },mode);
    await test.goto(base+"/golden/");
    await test.waitForFunction(mode=>document.documentElement.dataset.renderer===mode,mode);
    await test.waitForSelector(mode==="CSS"?"#stage.ambient":"#stage.ready canvas");
    if(mode==="Canvas2D")await test.waitForSelector("#material canvas");
    else assert.equal(await test.locator("canvas").count(),0);
    await test.click("#switch");
    await settled(test,true);
    await test.close();
  }
  console.log("Classic selection, phone touch navigation, System reset, forced Canvas2D and CSS fallbacks passed");
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();
  server.close();
}
