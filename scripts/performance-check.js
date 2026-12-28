import { chromium } from "playwright-core";
import { once } from "node:events";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { preview } from "./preview.js";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

export const games = {
  "2048-legendary": "start-btn", "aim-lab": "play-button",
  "brick-breaker-x": "start-btn", "color-clash": "start-btn",
  "defuse-it": "play-btn", "gravity-shift": "start-btn",
  "maze-escape": "start-btn", "neon-snake": "start-btn",
  "neon-typing-rush": "play-button", "pixel-survivor": "play-btn",
  "reflex-rush": "enter-game", "sequence-shock": "play-button",
};

export async function session(run) {
  const cwd=process.cwd();
  // The preview captures an absolute dist path when constructed.
  if(process.argv.includes("--checkpoint")) process.chdir(".local-cache/phase1-2025");
  const server = preview();
  process.chdir(cwd);
  let browser;
  try {
    await once(server, "listening");
    browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
    await run(browser, `http://127.0.0.1:${server.address().port}`);
  } finally {
    await browser?.close();
    server.close();
  }
}

export async function start(page, base, game, touch = false) {
  page.setDefaultTimeout(12000);
  await page.goto(`${base}/sites/${game}/`, {waitUntil:"load"});
  const name = page.locator("input#player-name:visible,input#operator-name:visible,input#name-input:visible").first();
  if (await name.count()) await name.fill("Tester");
  const press = (id) => page.locator("#"+id)[touch ? "tap" : "click"]();
  if (game === "color-clash" && await page.locator("#name-modal.active").count())
    await press("name-submit");
  await press(games[game]);
  await page.locator("#"+games[game]).waitFor({state:"hidden"});
}

async function benchmark(browser, base) {
  const dir = `.local-cache/${process.argv.includes("--checkpoint") ? "baseline" :
    process.argv.includes("--before") ? "before" : "after"}-${Date.now()}`;
  await mkdir(dir,{recursive:true});
  const results = [];
  const cdp = await browser.newBrowserCDPSession();
  const {gpu} = await cdp.send("SystemInfo.getInfo");
  console.log("Chrome defaults, WebGL:",gpu.auxAttributes.glRenderer,"WebGPU:",gpu.featureStatus.webgpu);
  for (const mobile of [false,true]) {
    for (const game of ["home", ...Object.keys(games)]) {
      if(process.env.SCENES && !process.env.SCENES.split(",").includes(game)) continue;
      const page = await browser.newPage(mobile ? {
        viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:3,
      } : {viewport:{width:1366,height:900}});
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await page.addInitScript(() => {
        localStorage.setItem("legendaryLabsMusic","off");
        window.inputToFrame=[];
        addEventListener("DOMContentLoaded",()=>{
          const stage=document.querySelector("#stage");
          if(!stage) return;
          const observer=new MutationObserver(mark);
          function mark(){
            if(!stage.classList.contains("ready")) return;
            window.firstStage=performance.now();
            observer.disconnect();
          }
          observer.observe(stage,{attributes:true,attributeFilter:["class"]});
          mark();
        });
        for(const type of ["pointerdown","keydown","input"]) addEventListener(type,event=>{
          requestAnimationFrame(()=>window.inputToFrame.push(performance.now()-event.timeStamp));
        },true);
      });
      if (game === "home") {
        await page.goto(base);
        await page.locator("#stage").scrollIntoViewIfNeeded();
        await page.waitForFunction(()=> document.querySelector("#stage.ready") ||
          /unavailable/.test(document.querySelector("#rendererStatus").textContent));
      } else await start(page,base,game,mobile);
      const ready = await page.evaluate(()=>Math.round(window.firstStage??performance.now()));
      await page.screenshot({path:`${dir}/${game}-${mobile}.png`,timeout:20000});
      const stats = await page.evaluate(async frames=>{
        const times = [];
        // Both releases mark the stage ready after every engine.render().
        // Count submissions separately from browser RAF callbacks.
        const stage=document.querySelector("#stage")?.classList;
        let submitted=0;
        if(stage){
          const add=stage.add.bind(stage);
          stage.add=(...tokens)=>{
            if(tokens[0]==="ready") submitted++;
            return add(...tokens);
          };
        }
        let last;
        for(let i=0;i<=frames;i++) {
          const now = await new Promise(requestAnimationFrame);
          if(last) times.push(now-last);
          else submitted=0;
          last=now;
        }
        times.sort((a,b)=>a-b);
        if(stage) delete stage.add;
        const duration=times.reduce((a,b)=>a+b,0);
        return {
          load:Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd),
          p50:Math.round(times[Math.floor(frames*.5)]),
          p95:Math.round(times[Math.floor(frames*.95)]),
          p99:Math.round(times[Math.floor(frames*.99)]),
          inputToFrame:window.inputToFrame,
          rafHz:Math.round(1000*frames/duration),
          stageHz:stage ? Math.round(1000*submitted/duration) : undefined,
          budgets:window.GameUI?.graphics?.levels,
          long:times.filter(x=>x>50).length,
          heap:performance.memory?.usedJSHeapSize,
          pixels:[...document.querySelectorAll("canvas")].reduce((a,c)=>a+c.width*c.height,0),
          status:document.querySelector("#rendererStatus")?.textContent
        };
      },Number(process.env.FRAMES)||120);
      results.push({game,mobile,ready,...stats});
      console.log(game,mobile,ready,stats.p95,stats.long,stats.status||"",stats.stageHz??"");
      await writeFile(dir+"/results.json", JSON.stringify(results,null,2));
      await page.close();
      assert.deepEqual(errors,[]);
    }
  }
}
// Compare complete matched runs only; keep raw measurements alongside screenshots.
async function compare(){
  const groups=new Map();
  for(const name of process.argv.slice(3)){
    const rows=JSON.parse(await readFile(`.local-cache/${name}/results.json`,"utf8"));
    const side=name.startsWith("baseline-") ? 0 : 1;
    for(const row of rows){
      const key=`${row.game} ${row.mobile?"phone":"desktop"}`;
      if(!groups.has(key)) groups.set(key,[[],[]]);
      groups.get(key)[side].push(row);
    }
  }
  assert(groups.size,"Pass baseline and after directory names from .local-cache");
  const metrics=["load","ready","p95","p99","long","rafHz","stageHz","heap","pixels","inputToFrame"];
  const output=["Scene | Runs per build | "+metrics.join(" | "),Array(metrics.length+2).fill("---").join(" | ")];
  for(const [key,[before,after]] of groups){
    assert.equal(before.length,after.length,key);
    const mean=(rows,k)=>{
      const values=rows.flatMap(r=>r[k]).filter(Number.isFinite);
      return values.length ? Math.round(values.reduce((a,b)=>a+b,0)/values.length) : "—";
    };
    const cells=metrics.map(k=>`${mean(before,k)} → ${mean(after,k)}`);
    output.push([key,before.length,...cells].join(" | "));
  }
  console.log(output.join("\n"));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv[2]==="--compare") await compare();
  else await session(benchmark);
}
