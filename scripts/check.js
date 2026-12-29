import { chromium } from "playwright-core";
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { once } from "node:events";
import { preview } from "./preview.js";
import { routes } from "../src/layouts/pages.js";
import assert from "node:assert/strict";

const catalogue = JSON.parse(await readFile("docs/catalogue.json","utf8"));
const count = type => catalogue.filter(row=>row.type===type).length;
const server = preview();
await once(server, "listening");
const base = `http://127.0.0.1:${server.address().port}`;
let browser,
  passed = 0,
  tools = 0,
  games = 0;
const errors = new Set(),
  external = new Set();
const files = (await readdir("dist", { recursive: true })).map((p) =>
  p.replaceAll("\\", "/"),
);
const html = files.filter((p) => p.endsWith(".html") && p !== "404.html");
const gameIds = {
  "aim-lab": "play-button",
  "pixel-survivor": "play-btn",
  "defuse-it": "play-btn",
  "neon-typing-rush": "play-button",
  "sequence-shock": "play-button",
  "reflex-rush": "enter-game",
  "color-clash": "start-btn",
};
const arcade = [
  "gravity-shift",
  "neon-snake",
  "brick-breaker-x",
  "maze-escape",
  "2048-legendary",
];
const inputSamples = {
  "password-strength-checker": "Example!Only728",
  "jwt-decoder": "eyJhbGciOiJub25lIn0.eyJzdWIiOiJkZW1vIn0.",
};
async function exercise(page, path) {
  const [, site, slug] = path.split("/");
  const $ = (s) => page.locator(s);
  if (site === "tools" && slug !== "index.html") {
    if (inputSamples[slug]) await $("#f-input").fill(inputSamples[slug]);
    if (await $("#f-file").count())
      await $("#f-file").setInputFiles("public/favicon.png");
    await $("#form .primary-btn").click();
    await page.waitForFunction(
      () =>
        !document.querySelector("#output").textContent.startsWith("Processing"),
    );
    const output = await $("#output").innerText();
    assert.equal(
      await $("#output.error").count(),
      0,
      `${slug}: ${output.slice(0, 90)}`,
    );
    assert(
      output && !/^(Error:|Ready)|NaN|Infinity/.test(output),
      output.slice(0, 90),
    );
    if (slug === "calculator") assert.equal(output, "48");
    if (slug === "random-number-generator") {
      await $("#f-max").fill("99999999999");
      await $("#form .primary-btn").click();
      await $("#output.error").waitFor();
    }
    if (slug === "json-validator") {
      await $("#f-input").fill("{");
      await $("#form .primary-btn").click();
      await $("#output.error").waitFor();
    }
    tools++;
  } else if (site === "tools") {
    assert.equal(await $("#grid .tool-card").count(), count("tool"));
    await $("#search").fill("JSON Formatter");
    assert.equal(await $("#grid .tool-card").count(), 1);
    await $("#grid .favorite").click();
    await $("#search").fill("");
    await $("[data-cat=Favorites]").click();
    assert.equal(await $("#grid .tool-card").count(), 1);
    await $("#search").fill("nothingmatches000");
    await $(".empty-state").waitFor();
  } else if (arcade.includes(site)) {
    await $("#start-btn").click();
    await $(".overlay:visible").waitFor({ state: "hidden" });
    await page.keyboard.press(site === "gravity-shift" ? "w" : "ArrowUp");
    await $("#pause-btn").click();
    assert.equal(await $("#pause-btn").innerText(), "RESUME");
    await $("#pause-btn").click();
    assert.equal(await $("#pause-btn").innerText(), "PAUSE");
    games++;
  } else if (gameIds[site]) {
    const name = $(
      "input#player-name:visible,input#operator-name:visible,input#name-input:visible",
    ).first();
    if (await name.count()) await name.fill("Tester");
    if (site === "color-clash" && (await $("#name-modal.active").count()))
      await $("#name-submit").click();
    const start = $("#" + gameIds[site]);
    await start.click();
    if (site === "color-clash") {
      await $("#answers button").first().waitFor();
    } else await start.waitFor({ state: "hidden" });
    games++;
  } else if (site === "ascii" && slug === "index.html") {
    await $("#textInput").fill("Labs");
    await $("#generateBtn").click();
    await page.waitForFunction(() =>
      document.querySelector("#asciiOutput").textContent.trim(),
    );
  } else if (site === "password") {
    await $("#generateBtn").click();
    assert((await $("#passwordOutput").inputValue()).length);
  } else if (site === "translator") {
    if (await $("#enter-silently").isVisible())
      await $("#enter-silently").click();
    await $("#english-input").fill("hello");
    await $("#translate-eng-btn").click();
    await page.waitForFunction(() => {
      const el = document.querySelector("#ron-output");
      return (el.value || el.textContent).trim();
    });
  } else if (site === "websites")
    assert((await $("a[href^=http]").count()) >= 100);
  else if (path === "index.html") {
    await $("#enterNoMusic").click();
    await $(".library button").nth(1).click();
    assert.equal(await $(".grid a:visible").count(), count("game"));
    await $(".library button").nth(2).click();
    assert.equal(await $(".grid a:visible").count(), count("utility")+count("collection"));
    await $(".library button").first().click();
    await $("#musicBtn").click();
    await page.waitForFunction(() => !document.querySelector("audio").paused);
    await $("#musicBtn").click();
  }
}
try {
  for (const file of files.filter((p) =>
    /\.(?:js|html|css|json|png|jpg|ico|mp3|svg|woff2|md)$/i.test(p),
  )) {
    const response = await fetch(`${base}/${file}`);
    assert(
      response.ok && Number(response.headers.get("content-length")) > 0,
      file,
    );
    if (
      /\.(html|js|css|json)$/.test(file) &&
      !file.startsWith("assets/chunks/")
    ) {
      const code = await response.text();
      assert(
        !/discord|railway|\/customer\b|\/api\/command-center/i.test(code),
        file,
      );
    } else await response.arrayBuffer();
  }
  for (const route of [
    "/customer",
    "/auth/discord",
    "/dashboard",
    "/admin",
    "/api/command-center/bootstrap",
    "/missing",
  ])
    assert.equal((await fetch(base + route)).status, 404);
  async function launch(){
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
  });
  const context = await browser.newContext({
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  await context.addInitScript(() =>
    localStorage.setItem(
      "labs.visuals.v1",
      JSON.stringify({ quality: "Static" }),
    ),
  );
  return context;
  }
  let context=await launch();
  const links = new Set();
  function monitor(page,current){
  page.setDefaultTimeout(12000);
  page.on("crash",()=>errors.add("Browser crashed on "+current));
  page.on("pageerror", (e) => errors.add(current + ": " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.location().url.startsWith("https://"))
      errors.add(current + ": " + m.text().slice(0, 130));
  });
  page.on("response", (r) => {
    if (r.status() >= 400)
      (r.url().startsWith(base) ? errors : external).add(
        `${r.status()} ${r.url().split("?")[0]}`,
      );
  });
  page.on("requestfailed", (r) => {
    if (!r.failure()?.errorText.includes("ABORTED"))
      (r.url().startsWith(base) ? errors : external).add(r.url().split("?")[0]);
  });
  }
  // Optionally bound browser process lifetime on unstable test hosts.
  // Repeated same-tab navigation is covered separately in stability-check.
  for (const path of html) {
    if(passed && passed%Number(process.env.BATCH_SIZE)===0){
      await browser.close();
      context=await launch();
    }
    const page=await context.newPage();
    monitor(page,path);
    try {
      const url = base + "/" + path.replace(/index\.html$/, "");
      await page.setViewportSize({ width: 1366, height: 900 });
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 12000 });
      for (const link of await page
        .locator("a[href]")
        .evaluateAll((nodes) => nodes.map((a) => a.href)))
        if (link.startsWith(base)) links.add(link.split("#")[0]);
      await page.setViewportSize({ width: 390, height: 844 });
      const res = await page.reload({
        waitUntil: "domcontentloaded",
        timeout: 12000,
      });
      assert.equal(res.status(), 200);
      await page.waitForFunction(
        () => document.body.innerText.trim().length > 0,
      );
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (overflow > 2) errors.add(`${path} mobile overflow ${overflow}`);
      await exercise(page, path);
      passed++;
    } catch (e) {
      errors.add(`${path}: ${e.message.slice(0, 660)}`);
      if(!browser.isConnected()) throw new Error(`Browser disconnected on ${path}`,{cause:e});
    } finally {
      await page.close();
    }
  }
  for (const link of links)
    if (!(await fetch(link)).ok) errors.add("Link: " + link);
  const page=await context.newPage();
  monitor(page,"Homepage motion");
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    window.started = new Set();
    document.addEventListener("animationstart", (e) =>
      window.started.add(e.animationName),
    );
  });
  await page.goto(base);
  assert(
    await page.evaluate(
      () =>
        document.querySelector("#stage img").naturalWidth === 960 &&
        !document.querySelector("#stage canvas"),
    ),
  );
  await page.waitForFunction(() =>
    ["unveil", "starRise", "markPulse"].every((name) =>
      window.started.has(name),
    ),
  );
  await page.locator(".primary").click();
  await page.waitForFunction(
    () => window.started.has("cardReveal") && window.started.has("ronPulse"),
  );
  await page.locator(".translator").hover({ position: { x: 100, y: 110 } });
  await page.waitForFunction(() =>
    document.querySelector(".translator").style.transform.includes("rotateY"),
  );
  await page.mouse.move(2, 2);
  await page.waitForFunction(
    () => !document.querySelector(".translator").style.transform,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(
    () =>
      document.body.classList.contains("still") &&
      !document.getAnimations().some((a) => a.playState === "running"),
  );
  console.log(
    "Homepage motion, hover, static poster and reduced motion passed",
  );
  for (const site of ["translator", "reflex-rush", "color-clash"]) {
    const offline = await browser.newContext();
    try {
      const app = await offline.newPage();
      app.setDefaultTimeout(12000);
      await app.goto(base+"/404.html");
      const oldCache={translator:"ron-translator-v15","reflex-rush":"reflex-rush-v6","color-clash":"color-clash-v7"}[site];
      await app.evaluate(async old=>{
        await caches.open(old);
        const unrelated=await caches.open("other-app");
        await unrelated.put("/assets/js/game-ui.js",new Response("/* stale controls */"));
      },oldCache);
      await app.goto(`${base}/sites/${site}/`);
      await app.waitForFunction(() => !!navigator.serviceWorker.controller);
      await app.waitForFunction(async old=>!(await caches.has(old)),oldCache);
      assert(await app.evaluate(()=>caches.has("other-app")));
      await offline.setOffline(true);
      const cached = await app.reload({ waitUntil: "domcontentloaded" });
      assert(cached.ok() && cached.fromServiceWorker(), site);
      assert((await app.locator("body").innerText()).trim().length > 0, site);
      if(site!=="translator") assert(await app.evaluate(()=>!!window.GameUI?.graphics));
      console.log(`Offline reload: ${site}`);
    } finally {
      await offline.close();
    }
  }
  console.log({
    passed,
    pages: html.length,
    tools,
    games,
    internalLinks: links.size,
    externalFailures: [...external],
  });
  if (errors.size) {
    console.error([...errors]);
    process.exitCode = 1;
  }
  assert.deepEqual(html.sort(),[...catalogue.filter(row=>row.type!=="error").map(row=>row.generated.slice(5)),...routes.map(id=>`${id}/index.html`)].sort());
  assert.equal(tools, count("tool"));
  assert.equal(games, count("game"));
  if (!errors.size && process.argv.includes("--record")) {
    assert.equal((await fetch(base+"/missing")).status,404);
    await mkdir(".checks",{recursive:true});
    const records = catalogue.map(row=>({...row, browser:row.type==="error" ? "HTTP 404 on missing route" :
      row.type==="documentation" ? "Desktop and mobile load" : "Desktop and mobile load; application smoke check passed"}));
    await writeFile(".checks/batch1-catalogue.json",JSON.stringify({time:new Date(),records},null,2)+"\n");
  }
} finally {
  await browser?.close();
  server.close();
}
