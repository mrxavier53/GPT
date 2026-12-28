import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { once } from "node:events";
import { preview } from "./preview.js";

// Software adapters exercise shader compilation, not hardware performance.
const server = preview();
await once(server, "listening");
try {
  for (const gpu of [true, false]) {
    const browser = await chromium.launch({
      channel: process.env.BROWSER_CHANNEL || "chrome",
      args: [
        "--enable-unsafe-swiftshader", "--use-angle=swiftshader",
        ...(gpu ? ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--use-vulkan=swiftshader"] : ["--disable-webgpu"]),
      ],
    });
    try {
      const errors = [];
      const page = await browser.newPage({viewport:{width:390,height:940}});
      page.setDefaultTimeout(60000);
      page.on("pageerror", e => errors.push(e.message));
      page.on("console", m => {
        if (m.type() === "error" || /validation error|shader error/i.test(m.text()))
          errors.push(m.text().slice(0,500));
      });
      await page.goto(`http://127.0.0.1:${server.address().port}`);
      await page.waitForSelector("#stage.ready");
      await page.mouse.move(205,720);
      await page.locator("#qualityBtn").click();
      for (const quality of ["Ultra","High","Balanced","Performance","Compatibility","Static"]) {
        await page.selectOption("#quality",quality);
        if(quality==="Static"){
          assert.equal(await page.locator("#stage canvas").count(),0);
          break;
        }
        await page.waitForSelector("#stage.ready");
        const status=await page.locator("#rendererStatus").textContent();
        console.log(status);
        assert(quality==="Compatibility" ? status.includes("Canvas 2D") :
          status.startsWith(`${gpu?"WebGPU":"WebGL 2"} · ${quality}`));
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      }
      assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
  }
} finally { server.close(); }
