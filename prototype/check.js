import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const url = "http://127.0.0.1:4186/";
const output = ".checks/golden-phase6";
await mkdir(output,{recursive:true});
const browser = await chromium.launch({channel:"chrome"});
const errors = [];
try {
  for (const [name,width,height,mobile] of [
    ["desktop",1366,768,false],["phone",390,844,true],["landscape",844,390,true],["tablet",768,1024,true]
  ]) {
    const page = await browser.newPage({viewport:{width,height},isMobile:mobile,
      hasTouch:mobile,deviceScaleFactor:name==="phone"?2:1,reducedMotion:"no-preference"});
    page.setDefaultTimeout(7000);
    page.on("pageerror", e=>errors.push(e.message));
    page.on("console",m=>{if(m.type()==="error") errors.push(m.text());});
    page.on("response",r=>{if(!r.ok())errors.push(`${r.status()} ${r.url()}`);});
    const control = page.locator("#switch");
    const wait = theme => page.waitForFunction(key=>document.documentElement.style.getPropertyValue("--slide")===key,theme);
    const snap = theme=>page.screenshot({path:`${output}/${name}-${theme}.png`});
    await page.goto(url+"#pearl");
    await page.waitForFunction(()=>document.querySelector("canvas")?.width>300);
    assert.equal(await page.locator("#error").innerText(),"");
    const report = await page.evaluate(async()=>{
      const box = sel=>document.querySelector(sel).getBoundingClientRect();
      const gl = document.querySelector("canvas").getContext("webgl2");
      const adapter = gl?.getExtension("WEBGL_debug_renderer_info");
      const samples=[];
      for (let n=0;n<=75;n++) samples.push(await new Promise(requestAnimationFrame));
      const dt = samples.slice(1).map((v,i)=>v-samples[i]).sort((a,b)=>a-b);
      return {renderer:adapter ? gl.getParameter(adapter.UNMASKED_RENDERER_WEBGL) : document.documentElement.dataset.renderer,
        median:dt[37].toFixed(1),p95:dt[71].toFixed(1),
        fits:box("header").bottom<box("#switch").top && box("#motion").top>box("#switch").bottom &&
          box("#switch").left>=0 && box("#switch").right<=innerWidth && box("header").top>=0};
    });
    console.log(name,report);
    assert(report.fits);
    const animated = await page.screenshot();
    await page.waitForTimeout(225);
    assert(!animated.equals(await page.screenshot()));
    await snap("pearl");
    if (mobile) await control.tap(); else await control.click();
    await wait("1");
    assert.equal(await control.getAttribute("aria-checked"),"true");
    await snap("obsidian");
    await control.press(name==="desktop"?"Space":"Enter");
    await wait("0");
    if (mobile) await control.tap(); else await control.click();
    await page.waitForFunction(()=>Number(document.documentElement.style.getPropertyValue("--slide"))>.405);
    if (name==="phone") await snap("eclipse");
    await control.click();
    await wait("0");
    await page.click("#motion");
    await page.waitForTimeout(150);
    const still = await page.screenshot();
    await page.waitForTimeout(200);
    assert(still.equals(await page.screenshot()));
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.goto(url+"#obsidian");
    await page.reload();
    await wait("1");
    assert.equal(await page.locator("#motion").getAttribute("data-paused"),"true");
    await control.click();
    await wait("0");
    assert.deepEqual(await page.evaluate(()=>({...localStorage})),{"labs.golden.theme.v1":"pearl"});
    await page.close();
  }
  const gallery = await browser.newPage();
  await gallery.goto(url+"views");
  assert.equal(await gallery.evaluate(()=>Array.from(document.images).filter(img=>img.naturalWidth>0).length),9);
  await gallery.close();
  assert.deepEqual(errors,[]);
  console.log("Both themes, motion, reversal, keyboard, touch, paused and reduced motion, clean console passed.");
} finally { await browser.close(); }
