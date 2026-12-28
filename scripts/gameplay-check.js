import assert from "node:assert/strict";
import {session,start,games} from "./performance-check.js";

// Exercise the real result and replay paths without waiting for a natural loss.
// The hook is inserted only in the intercepted Playwright response.
const endings={
  "2048-legendary":["finish(false,'NO MOVES')","again-btn"],
  "aim-lab":["finishGame()","replay-button"],
  "brick-breaker-x":["finish('SHIFT COMPLETE')","again-btn"],
  "color-clash":["finish()","play-again"],
  "defuse-it":["failRun('TIME WINDOW LOST')","failure-replay"],
  "gravity-shift":["end(false,'CORE SHUTDOWN')","again-btn"],
  "maze-escape":["player.route.splice(0,player.route.length,...map.path);victory(performance.now()-start)","same"],
  "neon-snake":["end('TIME COMPLETE')","restart-btn"],
  "neon-typing-rush":["finishGame('TIME EXPIRED')","replay-button"],
  "pixel-survivor":["endRun()","restart-btn"],
  "sequence-shock":["endGame('Session complete')","replay-button"],
};
const probes={
  "neon-snake":"direction",
  "brick-breaker-x":"paddle.x",
  "pixel-survivor":"[run.player.x,run.player.y,run.player.invulnerable,run.elapsed,run.score]",
  "gravity-shift":"player.g",
};

async function exercise(page,game){
  const el=id=>page.locator("#"+id);
  const text=id=>el(id).textContent();
  const press=key=>page.keyboard.press(key);
  const changed=async id=>{
    const before=await text(id);
    await page.waitForFunction(([id,v])=>document.getElementById(id).textContent!==v,[id,before]);
  };
  async function pause(btn="pause-btn",resume="resume"){
    await el(btn).click();
    await el(resume).click();
  }
  switch(game){
    case "2048-legendary":
      await press("ArrowLeft");
      await el("undo-btn").click();
      assert.equal(await text("score"),"0");
      await press("ArrowLeft");
      await page.waitForFunction(()=>document.querySelector("#score").textContent==="4");
      await pause();
      break;
    case "aim-lab":
      await el("target").waitFor();
      await page.waitForTimeout(180);
      await el("target").click();
      assert(Number(await text("stat-hits"))>0);
      await pause("pause-button","resume-button");
      break;
    case "brick-breaker-x":
      await press("Space");
      await page.evaluate(()=>window.paddleStart=testProbe());
      await page.keyboard.down("ArrowRight");
      await page.waitForFunction(()=>testProbe()>window.paddleStart);
      await page.keyboard.up("ArrowRight");
      await page.waitForFunction(()=>Number(document.querySelector("#score").textContent)>0);
      await pause();
      break;
    case "color-clash": {
      await page.waitForSelector("#answers button:enabled");
      const index=await page.evaluate(()=>state.current.options.indexOf(state.current.actual));
      await page.locator("#answers button").nth(index).click();
      await page.waitForFunction(()=>state.score>0 && state.streak===1);
      break;
    }
    case "defuse-it":
      await changed("timer-display");
      await pause("pause-btn","resume-btn");
      await changed("timer-display");
      assert(await page.locator("#module-board button").count());
      await page.waitForSelector("#module-board button:enabled");
      await page.locator("#module-board button:enabled").first().click();
      break;
    case "gravity-shift":
      assert(await page.evaluate(()=>{
        const drone={y:490,vy:0,g:-1};
        for(let i=0;i<120;i++) flightPhysics.advance(drone);
        return drone.y===20 && flightPhysics.contact(
          {x:80,y:30,oldY:30,w:20,h:20},{x:40,y:20,h:60,w:10},90);
      }));
      await page.evaluate(()=>window.previousGravity=testProbe());
      await press("w");
      assert(await page.evaluate(()=>testProbe()===-window.previousGravity));
      await changed("distance");
      await pause();
      break;
    case "maze-escape":
      assert(await page.evaluate(()=>{
        const map=labyrinth(8), walker=lantern(map,()=>{});
        for(let i=1;i<map.path.length;i++){
          walker.go(map.edges[map.path[i-1]].indexOf(map.path[i]),(i-1)*112);
          walker.advance(i*112-1);
          if(walker.route.length!==i) return false;
          walker.advance(i*112);
          if(walker.route[i]!==map.path[i]) return false;
        }
        return true;
      }));
      await press("ArrowRight");
      await press("ArrowDown");
      await page.waitForFunction(()=>Number(document.querySelector("#steps").textContent)>0);
      await pause("pause-btn","pause-btn");
      break;
    case "neon-snake":
      await press("ArrowUp");
      await page.waitForFunction(()=>testProbe().y===-1);
      await press("ArrowLeft");
      await page.waitForFunction(()=>testProbe().x===-1);
      await pause();
      break;
    case "neon-typing-rush": {
      const word=(await text("word-display")).trim();
      assert(word.length);
      await el("typing-input").evaluate((field,ch)=>{
        field.dispatchEvent(new CompositionEvent("compositionstart",{bubbles:true}));
        field.value=ch;
        field.dispatchEvent(new InputEvent("input",{isComposing:true,bubbles:true,data:ch}));
        field.dispatchEvent(new CompositionEvent("compositionend",{bubbles:true,data:ch}));
      },word[0]);
      await el("typing-input").pressSequentially(word.slice(1));
      await page.waitForFunction(()=>parseInt(document.querySelector("#score-value").textContent)>0);
      await pause("exit-button","resume");
      break;
    }
    case "pixel-survivor":
      assert(await page.evaluate(()=>{
        const before=JSON.stringify(testProbe());
        for(const mode of ["Ultra","Compatibility","Static","Auto"]){
          GameUI.graphics.select(mode);
          if(JSON.stringify(testProbe())!==before) return false;
        }
        return true;
      }));
      assert(await page.evaluate(async()=>{
        const {impact}=await import("./assets/physics.js");
        const shot={x:0,y:0,radius:1};
        for(let i=0;i<1000;i++){
          const target={x:10+i,y:0,radius:2};
          const hit=impact(shot,1100,0,[{...target,x:target.x+5},target]);
          if(hit?.enemy!==target || Math.abs(hit.time*1100-target.x+3)>1e-7) return false;
        }
        return true;
      }));
      await page.keyboard.down("d");
      await changed("time-value");
      await page.keyboard.up("d");
      await pause("pause-btn","resume-btn");
      await page.waitForFunction(()=>Number(document.querySelector("#kills-value").textContent)>0);
      break;
    case "reflex-rush":
      await el("reaction-zone").click();
      await el("reaction-zone").click();
      await page.waitForSelector(".state-false");
      await el("reaction-zone").click();
      await page.waitForSelector(".state-go");
      await el("reaction-zone").click();
      assert.match(await text("last-score"),/\d/);
      await el("play-again").click();
      await page.waitForSelector(".state-waiting");
      break;
    case "sequence-shock": {
      const tile=await page.locator(".is-system").getAttribute("data-tile");
      await page.waitForFunction(()=>document.getElementById("status-title").textContent.includes("Return"));
      await page.locator(`[data-tile="${tile}"]`).click();
      await page.waitForFunction(()=>parseInt(document.getElementById("best-stat").textContent)>0);
      await pause("pause-button","resume-button");
    }
  }
}

await session(async(browser,base)=>{
  const failures=[];
  for(const game of Object.keys(games)){
    const page=await browser.newPage({viewport:{width:1366,height:900}});
    page.on("pageerror",e=>failures.push([game,e.message]));
    try{
      if(game==="2048-legendary") await page.addInitScript(()=>{Math.random=()=>0;});
      if(endings[game]) await page.route("**/main.js",async route=>{
        const response=await route.fetch();
        const body=(await response.text()).replace(
          /function (?:start|begin|beginRun|startRun|startGame|beginGame)\([^)]*\) \{/,
          match=>`${match}\nwindow.testEnd=()=>{${endings[game][0]}};
            window.testProbe=()=>(${probes[game] || "null"});\n`);
        await route.fulfill({response,body});
      });
      await start(page,base,game);
      await exercise(page,game);
      if(endings[game]){
        await page.evaluate(()=>window.testEnd());
        const replay=page.locator("#"+endings[game][1]);
        await replay.click();
        await replay.waitFor({state:"hidden"});
      }
      assert(await page.evaluate(()=>{
        const before=JSON.stringify(localStorage);
        for(const q of [...LabsPerformance.profiles,"Static","Auto"]) GameUI.graphics.select(q);
        return JSON.stringify(localStorage)===before;
      }));
      console.log("Gameplay",game);
    } catch(e){
      failures.push([game,e.message.slice(0,400)]);
    } finally { await page.close(); }
  }
  assert.deepEqual(failures,[]);
});
