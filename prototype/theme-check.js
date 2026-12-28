import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const url="http://127.0.0.1:4186/";
const browser=await chromium.launch({channel:"chrome"});
const key="labs.golden.theme.v1";
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:1366,height:768},colorScheme:"dark",reducedMotion:"reduce"});
  page.setDefaultTimeout(7000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
  // Record the first styled theme before the renderer module is allowed to start.
  await page.route("**/theme.js",async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+"\nwindow.early=document.documentElement.dataset.dark;"});
  });
  // Test-only access to the real policy, without editing its source.
  await page.route("**/performance.js",async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+`
      const original=LabsPerformance.create;
      LabsPerformance.create=(...args)=>window.policy=original(...args);
    `});
  });
  const ready=async dark=>{
    await page.waitForFunction(()=>document.documentElement.dataset.renderer && window.policy);
    assert.equal(await page.evaluate(()=>window.early),String(dark));
    assert.equal(await page.locator("h1 span:visible").innerText(),dark?"Obsidian":"Pearl");
    assert.equal(await page.locator("#switch").getAttribute("aria-checked"),String(dark));
  };
  const settled=value=>page.waitForFunction(v=>document.documentElement.style.getPropertyValue("--slide")===v,value);
  await page.goto(url);
  await ready(true);
  await page.emulateMedia({colorScheme:"light"});
  await settled("0");
  await page.click("#switch");
  await settled("1");
  await page.reload();
  await ready(true);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),"obsidian");
  await page.click("#switch");
  await settled("0");
  await page.emulateMedia({colorScheme:"dark"});
  await page.reload();
  await ready(false);
  await page.click("#settings");
  await page.click('[data-mode="system"]');
  await settled("1");
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
  await page.evaluate(k=>localStorage.setItem(k,"unknown"),key);
  await page.reload();
  await ready(true);
  await page.emulateMedia({colorScheme:"light",reducedMotion:"no-preference"});
  await settled("0");
  await page.waitForSelector("canvas");
  const width=()=>page.locator("canvas").evaluate(c=>c.width);
  const before=await width();
  // Simulate sustained 40 ms intervals. No claims about physical throttling.
  const pressure=()=>page.evaluate(()=>{
    const start=performance.now();
    policy.reset();
    for(let i=0;i<210;i++) policy.sample(start+i*40);
    return {...policy.levels,warning:policy.warning};
  });
  const auto=await pressure();
  await page.waitForFunction(w=>document.querySelector("canvas").width<w,before);
  console.log("Auto pressure:",before,"→",await width(),auto);
  await page.click("#settings");
  await page.selectOption("#quality","Ultra");
  const manual=await pressure();
  assert.equal(manual.resolution,4);
  assert.equal(manual.warning,true);
  for (const profile of ["High","Balanced","Performance","Compatibility","Static","Auto"]) {
    await page.selectOption("#quality",profile);
    await page.waitForFunction(q=>{
      const n=document.querySelectorAll("canvas").length;
      return policy.mode===q && n===(q==="Static"?0:1);
    },profile);
  }
  await page.keyboard.press("Escape");
  await page.evaluate(()=>dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true})));
  assert.equal(await page.locator("html").getAttribute("data-running"),"false");
  await page.evaluate(()=>dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));
  assert.equal(await page.locator("html").getAttribute("data-running"),"true");
  assert.equal(await page.evaluate(()=>localStorage.getItem("labs.visuals.v1")),null);
  await page.addInitScript(()=>Object.defineProperty(window,"localStorage",{get(){throw Error("Blocked");}}));
  await page.emulateMedia({colorScheme:"light",reducedMotion:"reduce"});
  await page.reload();
  await ready(false);
  await page.click("#switch");
  await settled("1");
  await page.reload();
  await ready(false);
  assert.deepEqual(errors,[]);
  console.log("Early theme, system changes, explicit choice, reload, blocked storage, manual locks and lifecycle passed.");
} finally { await browser.close(); }
