import {session,start} from "./performance-check.js";
import assert from "node:assert/strict";
import {writeFile,mkdir} from "node:fs/promises";

// Optional real-time soak. Sample every five seconds, automatically replaying
// after losses and accepting upgrades so combat remains active.
async function soak(browser,base,minutes){
  const samples=[];
  await mkdir(".local-cache",{recursive:true});
  for(const game of ["home","pixel-survivor"]){
    if(process.env.SOAK_GAME && process.env.SOAK_GAME!==game) continue;
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem("legendaryLabsMusic","off"));
    if(game==="home"){
      await page.goto(base);
      await page.waitForSelector("#stage.ready");
    }else await start(page,base,game);
    const end=Date.now()+minutes*60000;
    while(Date.now()<end){
      const sample=await page.evaluate(async()=>{
        const times=[];
        const started=performance.now();
        let last=started;
        while(last-started<5000){
          const now=await new Promise(requestAnimationFrame);
          if(now>last) times.push(now-last);
          last=now;
        }
        times.sort((a,b)=>a-b);
        return {time:last,p95:times[Math.floor(times.length*.95)],
          heap:performance.memory?.usedJSHeapSize, surfaces:document.querySelectorAll("canvas").length,
          renderer:document.querySelector("#rendererStatus")?.textContent,
          kills:document.querySelector("#kills-value")?.textContent,
          budgets:window.GameUI?.graphics.levels};
      });
      samples.push({game,...sample});
      // Survivor also renders five enemy previews on its menu.
      assert.equal(sample.surfaces,game==="home" ? 1 : 6);
      if(game==="pixel-survivor"){
        const action=page.locator("#restart-btn:visible,#resume-btn:visible,#upgrade-choices button:visible").first();
        if(await action.count()) await action.click();
      }
      assert.deepEqual(errors,[]);
      await writeFile(`.local-cache/soak-${game}.json`,JSON.stringify(samples.filter(s=>s.game===game)));
    }
    await page.close();
    console.log(game,minutes,"minutes complete");
  }
}

await session(async(browser,base)=>{
  if(Number(process.env.SOAK_MINUTES)>0) return soak(browser,base,Number(process.env.SOAK_MINUTES));
  const page=await browser.newPage({viewport:{width:390,height:940}});
  page.setDefaultTimeout(18000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{
    localStorage.setItem("legendaryLabsMusic","off");
    if(!localStorage.getItem("labs.visuals.v1"))
      localStorage.setItem("labs.visuals.v1",JSON.stringify({quality:"Compatibility"}));
  });
  await page.goto(base);
  await page.waitForSelector("#stage.ready canvas");
  await page.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:"instant"}));
  await page.waitForSelector("#stage.sleep",{state:"attached"});
  await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
  await page.waitForSelector("#stage:not(.sleep)",{state:"attached"});
  const policy=await page.evaluate(()=>{
    const p=LabsPerformance.create(["dust","light","resolution"]);
    const events=[];
    let t=1;
    const run=(frames,interval)=>{while(frames--) p.sample(t+=interval);};
    p.onChange(key=>events.push(key));
    run(180,16.67);
    run(1,180);
    run(90,16.67);
    const isolated=events.length;
    run(140,40);
    const down=events.slice();
    run(1060,16.67);
    const up=events.slice();
    p.select("Ultra");
    run(400,55);
    const locked=p.mode==="Ultra" && p.warning && Object.values(p.levels).every(x=>x===4);
    const burst=LabsPerformance.create(["effects"]);
    const initial=burst.levels.effects;
    for(let i=0;i<14;i++){
      burst.burst(t+=4000,true);
      for(let j=0;j<12;j++) burst.burst(t+=40);
    }
    const adapted=burst.levels.effects===initial-1;
    burst.dispose();
    p.dispose();
    return {isolated,down,up,locked,adapted};
  });
  assert.equal(policy.isolated,0);
  assert.deepEqual(policy.down,["dust"]);
  assert.deepEqual(policy.up,["dust","dust"]);
  assert(policy.locked);
  assert(policy.adapted);
  await page.locator("#qualityBtn").click();
  await page.selectOption("#gameQuality","Performance");
  const rounds=Number(process.env.ROUNDS)||20;
  for(let i=0;i<rounds;i++){
    await page.selectOption("#quality","Static");
    assert.equal(await page.locator("#stage canvas").count(),0);
    await page.selectOption("#quality","Compatibility");
    await page.setViewportSize(i%2?{width:390,height:940}:{width:412,height:915});
    await page.waitForSelector("#stage.ready canvas");
    assert.equal(await page.locator("#stage canvas").count(),1);
  }
  await page.goto(base+"/sites/neon-snake/");
  assert.equal(await page.evaluate(()=>GameUI.graphics.mode),"Performance");
  await page.evaluate(()=>{
    const f=document.querySelector("#quality");
    f.value="Ultra";
    f.dispatchEvent(new Event("change",{bubbles:true}));
  });
  await page.reload();
  assert.equal(await page.evaluate(()=>GameUI.graphics.mode),"Ultra");
  await page.evaluate(()=>localStorage.setItem("lxtNeonSnakeSettings",JSON.stringify({quality:"Low",sound:false})));
  await page.reload();
  assert.equal(await page.evaluate(()=>GameUI.graphics.mode),"Low");
  assert.equal(await page.textContent("#quality-field"),"Low");
  await page.evaluate(()=>localStorage.setItem("lxtNeonSnakeSettings","{broken"));
  await page.reload();
  assert.equal(await page.evaluate(()=>GameUI.graphics.mode),"Performance");
  await page.goto(base);
  await page.waitForSelector("#stage.ready canvas");
  await page.evaluate(()=>document.querySelector("#stage canvas").dispatchEvent(new Event("contextlost")));
  await page.waitForSelector("#stage.ambient");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.waitForSelector("body.still");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.addInitScript(()=>{
    localStorage.setItem("labs.visuals.v1",JSON.stringify({quality:"Ultra"}));
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type==="2d" ? get.call(this,type,...args) : null;
    };
  });
  await page.reload();
  await page.waitForFunction(()=>document.querySelector("#rendererStatus").textContent.includes("Canvas 2D"));
  assert.equal(await page.inputValue("#quality"),"Ultra");
  await page.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=()=>null;});
  await page.reload();
  await page.waitForSelector("#stage.ambient");
  await page.goto(base+"/sites/brick-breaker-x/");
  await page.waitForSelector("#drawing-error");
  for(const game of ["color-clash","defuse-it","neon-typing-rush","sequence-shock","reflex-rush"]){
    await start(page,base,game);
    await page.waitForSelector("html.no-fx-canvas");
    assert.match(await page.textContent("#graphics-notice"),/Canvas unavailable/);
    if(game==="neon-typing-rush"){
      await page.evaluate(()=>{
        const report=rushMetrics({startAt:0,attempts:0,correctInputs:0},()=>25);
        report.reset();
        report.report(1000);
      });
      assert.match(await page.textContent("#peak"),/25 WPM/);
    }
  }
  const gamePage=await browser.newPage({viewport:{width:1280,height:720}});
  gamePage.on("pageerror",e=>errors.push(e.message));
  await gamePage.goto(base+"/sites/color-clash/");
  await gamePage.evaluate(()=>{
    const field=document.querySelector("#quality");
    field.value="Ultra";
    field.dispatchEvent(new Event("change",{bubbles:true}));
  });
  await gamePage.waitForFunction(()=>!document.querySelector("#liquid").hidden);
  const loss=await gamePage.evaluate(()=>{
    const gl=document.querySelector("#liquid").getContext("webgl2");
    window.loss=gl?.getExtension("WEBGL_lose_context");
    window.loss?.loseContext();
    return !!window.loss;
  });
  if(loss){
    await gamePage.waitForFunction(()=>document.querySelector("#liquid").hidden);
    assert.match(await gamePage.textContent("#graphics-notice"),/WebGL interrupted/);
    await gamePage.evaluate(()=>window.loss.restoreContext());
    await gamePage.waitForFunction(()=>!document.querySelector("#liquid").hidden);
    assert.equal(await gamePage.evaluate(()=>JSON.parse(localStorage.cc_settings).quality),"Ultra");
    console.log("WebGL context loss and restoration passed");
  } else console.log("WebGL loss extension unavailable");
  await gamePage.addInitScript(()=>{
    localStorage.setItem("legendaryLabsMusic","off");
    localStorage.setItem("labs.visuals.v1",JSON.stringify({quality:"Compatibility"}));
  });
  const heap=[];
  for(let i=0;i<rounds;i++){
    await gamePage.goto(base);
    await gamePage.waitForSelector("#stage.ready");
    assert.equal(await gamePage.locator("#stage canvas").count(),1);
    await gamePage.evaluate(()=>{
      window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true}));
      window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true}));
    });
    const game=i%2 ? "2048-legendary" : "neon-snake";
    await start(gamePage,base,game);
    assert.equal(await gamePage.locator("canvas").count(),i%2 ? 0 : 2);
    const expand=gamePage.locator(".game-expand:visible").first();
    await expand.click();
    await gamePage.waitForSelector("html.game-expanded");
    await expand.click();
    await gamePage.waitForSelector("html.game-expanded",{state:"detached"});
    await gamePage.keyboard.press("ArrowUp");
    heap.push(await gamePage.evaluate(()=>performance.memory?.usedJSHeapSize));
  }
  console.log("Navigation and fullscreen cycles:",rounds,"sampled heap range",Math.min(...heap),Math.max(...heap));
  await gamePage.close();
  const restricted=await browser.newPage();
  restricted.on("pageerror",e=>errors.push(e.message));
  await restricted.addInitScript(()=>{
    Object.defineProperty(window,"localStorage",{get(){throw new DOMException("Blocked","SecurityError");}});
    Object.defineProperty(document,"fullscreenEnabled",{value:false});
  });
  await start(restricted,base,"neon-snake");
  await restricted.locator(".game-expand:visible").first().click();
  await restricted.waitForSelector("html.game-expanded");
  assert.equal(await restricted.locator(".game-expand:visible").first().getAttribute("aria-label"),"Exit focus mode");
  await restricted.keyboard.press("Escape");
  await restricted.waitForSelector("html.game-expanded",{state:"detached"});
  await restricted.close();
  const limited=await browser.newPage();
  limited.on("pageerror",e=>errors.push(e.message));
  await limited.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(...args){
      return this.isConnected ? get.apply(this,args) : null;
    };
  });
  for(const game of ["neon-snake","gravity-shift","pixel-survivor"]){
    await start(limited,base,game);
    await limited.waitForSelector("#graphics-notice",{state:"attached"});
    await limited.keyboard.press("ArrowUp");
    await limited.waitForFunction(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(true))));
  }
  await limited.close();
  assert.deepEqual(errors,[]);
  console.log("Policy, recovery, manual persistence and",rounds,"stage cycles passed");
});
