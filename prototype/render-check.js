import {chromium} from "playwright-core";
import assert from "node:assert/strict";

const url="http://127.0.0.1:4186/";
const errors=[];
for (const software of [false,true]) {
  const browser=await chromium.launch({channel:"chrome",args:software ?
    ["--enable-unsafe-swiftshader","--use-angle=swiftshader","--enable-unsafe-webgpu","--enable-features=Vulkan","--use-vulkan=swiftshader"]:[]});
  try {
    const cases=software ? ["WebGPU"] : ["WebGL2","Canvas2D","CSS","No animation","Static","Compatibility","Auto"];
    for (const mode of cases) {
      const p=await browser.newPage({viewport:{width:480,height:640}});
      p.setDefaultTimeout(12000);
      p.on("pageerror",e=>errors.push(e.message));
      p.on("console",m=>{
        if (m.type()==="error" || /validation error|shader error/i.test(m.text())) errors.push(m.text());
        if (m.type()==="warning") console.log(m.text().slice(0,350));
      });
      await p.addInitScript(mode=>{
        if (["WebGL2","Canvas2D","CSS","No animation"].includes(mode))
          Object.defineProperty(navigator,"gpu",{value:undefined});
        if (mode==="No animation") CSS.supports=()=>false;
        if (["Static","Compatibility"].includes(mode))
          localStorage.setItem("labs.visuals.v1",JSON.stringify({quality:mode}));
        window.glAttempts=0;
        const context=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args) {
          if (type==="webgl2") window.glAttempts++;
          if (mode==="CSS" || mode==="No animation" || (mode==="Canvas2D" && type==="webgl2")) return null;
          return context.call(this,type,...args);
        };
        window.compiles=0;
        if (window.WebGL2RenderingContext) {
          const link=WebGL2RenderingContext.prototype.linkProgram;
          WebGL2RenderingContext.prototype.linkProgram=function(...args) {
            window.compiles++;
            return link.apply(this,args);
          };
        }
        if (window.GPUDevice) {
          const pipeline=GPUDevice.prototype.createRenderPipelineAsync;
          GPUDevice.prototype.createRenderPipelineAsync=function(...args){
            window.compiles++;
            window.testDevice=this;
            return pipeline.apply(this,args);
          };
        }
      },mode);
      await p.goto(url);
      await p.waitForFunction(()=>document.querySelector("canvas") ||
        ["CSS","Static"].includes(document.documentElement.dataset.renderer));
      const info=await p.evaluate(()=>{
        const name=document.documentElement.dataset.renderer;
        const gl=name==="WebGL2" && document.querySelector("canvas").getContext("webgl2");
        const ext=gl && gl.getExtension("WEBGL_debug_renderer_info");
        return {name,device:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):window.testDevice?.adapterInfo?.description,
          compiles:window.compiles,canvases:document.querySelectorAll("canvas").length};
      });
      console.log(mode,info);
      if (mode!=="Auto") assert.equal(info.name,mode==="Compatibility"?"Canvas2D":mode==="No animation"?"Static":mode);
      assert.equal(info.canvases,["CSS","Static"].includes(info.name)?0:1);
      await p.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue("--slide").trim()==="0");
      const before=await p.screenshot();
      await p.waitForTimeout(350);
      assert.equal(before.equals(await p.screenshot()),info.name==="Static");
      if (info.name==="Static") {
        assert.equal(await p.locator("html").getAttribute("data-running"),"false");
        assert(await p.locator("#motion").isDisabled());
      }
      if (["No animation","CSS","Canvas2D"].includes(mode)) {
        await p.click("#settings");
        await p.selectOption("#quality","High");
        await p.keyboard.press("Escape");
        assert.equal(await p.locator("html").getAttribute("data-renderer"),info.name);
        assert.equal(await p.evaluate(()=>window.glAttempts),1);
      }
      await p.click("#switch");
      await p.waitForFunction(()=>document.documentElement.style.getPropertyValue("--slide")==="1");
      assert.equal(await p.evaluate(()=>window.compiles),info.compiles);
      if (mode==="WebGL2" || mode==="WebGPU") {
        await p.evaluate(()=>{
          if (window.testDevice) window.testDevice.destroy();
          else document.querySelector("canvas").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext();
        });
        const next=mode==="WebGPU"?"WebGL2":"Canvas2D";
        await p.waitForFunction(next=>document.documentElement.dataset.renderer===next && document.querySelectorAll("canvas").length===1,next);
        console.log("Loss recovered to",next);
      }
      if (mode==="Canvas2D") {
        await p.evaluate(()=>document.querySelector("canvas").dispatchEvent(new Event("contextlost")));
        await p.waitForSelector("html[data-renderer=CSS]",{state:"attached"});
        assert.equal(await p.locator("canvas").count(),0);
      }
      await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:false})));
      assert.equal(await p.locator("canvas").count(),0);
      await p.close();
    }
  } finally { await browser.close(); }
}
assert.deepEqual(errors,[]);
