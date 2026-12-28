import {session,games,start} from "./performance-check.js";
import assert from "node:assert/strict";
const sizes=[[320,568],[360,640],[375,812],[390,844],[412,915],[430,932],
  [568,320],[844,390],[932,430],[768,1024],[1024,768],[1024,1366]];
async function swipe(page,selector,vertical=false,cancel=false){
  const box=page.locator(selector);
  await box.scrollIntoViewIfNeeded();
  const {x,y,width,height}=await box.boundingBox();
  const cdp=await page.context().newCDPSession(page);
  const move=(type,offset)=>cdp.send("Input.dispatchTouchEvent",{
    type,touchPoints:offset==null ? [] : [{x:x+width/2+(vertical?0:offset),y:y+height/2+(vertical?offset:0)}]
  });
  await move("touchStart",0);
  await move("touchMove",-40);
  await move(cancel?"touchCancel":"touchEnd");
  await cdp.detach();
}
const scenes=["home",...Object.keys(games)];
const batch=Number(process.env.BATCH_SIZE)||scenes.length;
for(let offset=0;offset<scenes.length;offset+=batch) await session(async(browser,base)=>{
  const errors=[];
  for(let i=offset;i<Math.min(scenes.length,offset+batch);i++){
    const game=scenes[i];
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,
      hasTouch:true,deviceScaleFactor:[1,1.25,1.5,2,3,4][i%6]});
    page.on("pageerror",e=>errors.push([game,e.message]));
    await page.addInitScript(()=>{
      localStorage.setItem("legendaryLabsMusic","off");
      localStorage.setItem("labs.visuals.v1",JSON.stringify({quality:"Compatibility"}));
      localStorage.setItem("labs.games.visuals.v1",JSON.stringify({quality:"Compatibility"}));
    });
    try{
      await page.goto(game==="home"?base:`${base}/sites/${game}/`);
      for(const [width,height] of sizes){
        await page.setViewportSize({width,height});
        const overflow=await page.evaluate(async()=>{
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          return document.documentElement.scrollWidth-innerWidth;
        });
        if(overflow>2) errors.push([game,width,height,overflow]);
      }
      await page.setViewportSize({width:390,height:844});
      if(game==="home"){
        await page.locator(".library button").nth(1).tap();
        assert.equal(await page.locator(".grid a:visible").count(),12);
        continue;
      }
      await start(page,base,game,true);
      assert.equal(await page.evaluate(()=>GameUI.graphics.mode),"Compatibility");
      const tap=selector=>page.locator(selector).first().tap();
      switch(game){
        case "2048-legendary": await swipe(page,"#board"); break;
        case "brick-breaker-x": await swipe(page,"#game"); break;
        case "neon-snake": await swipe(page,"#game-canvas",true); break;
        case "gravity-shift": await tap("#game"); break;
        case "maze-escape": await swipe(page,"#maze"); break;
        case "reflex-rush": await tap("#reaction-zone"); break;
        case "pixel-survivor": await swipe(page,"#joystick",true,true); break;
        case "neon-typing-rush": await tap("#typing-input"); await page.keyboard.insertText("a"); break;
        case "defuse-it": await tap("#pause-btn");await tap("#resume-btn");break;
        case "aim-lab": await tap("#target");break;
        case "sequence-shock": await tap("[data-tile]:enabled");break;
        case "color-clash": await tap("#answers button:enabled");break;
      }
      await page.setViewportSize({width:844,height:390});
      await page.emulateMedia({reducedMotion:"reduce"});
      // Isolate the landscape trial from gesture suppression and saved names.
      const landscape=await browser.newPage({viewport:{width:844,height:390},
        hasTouch:true,isMobile:true,reducedMotion:"reduce"});
      landscape.on("pageerror",e=>errors.push([game,e.message]));
      try {
        await start(landscape,base,game,true);
        const expand=landscape.locator(".game-expand:visible").first();
        await expand.evaluate(b=>b.scrollIntoView({block:"center",behavior:"instant"}));
        await expand.tap();
        await landscape.waitForSelector("html.game-expanded");
        // Some games intentionally pause and open a blocking dialog on view changes.
        const resume=landscape.locator("#resume-btn:visible,#resume-button:visible,#resume:visible").first();
        if(await resume.count()) await resume.tap();
        await expand.evaluate(b=>b.scrollIntoView({block:"center",behavior:"instant"}));
        await expand.tap();
        await landscape.waitForFunction(()=>!document.documentElement.classList.contains("game-expanded"));
      } finally { await landscape.close(); }
      console.log("Touch",game);
    }catch(e){errors.push([game,e.message.slice(0,360)]);}
    finally{await page.close();}
  }
  assert.deepEqual(errors,[]);
  console.log(sizes.length,"emulated sizes passed");
});
