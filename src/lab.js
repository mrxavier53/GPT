import { bindMotion } from "./motion.js";
import { bindProjects } from "./shared/projects.js";
const preview = document.documentElement.hasAttribute("data-preview");
const golden = document.documentElement.dataset.layout === "golden";
const settingsKey = golden ? "labs.golden.visuals.v1" : "labs.visuals.v1";
const $ = (id) => document.getElementById(id);
const stage = $("stage"),
  dialog = $("graphics");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const fine = matchMedia("(hover:hover) and (pointer:fine)");
export const policy = LabsPerformance.create(["dust","pressure","light","bloom","grid","resolution","rate",...(golden?["detail"]:[])]);
const gameQuality = $("gameQuality");
gameQuality.innerHTML = $("quality").innerHTML;
gameQuality.value = LabsPerformance.gameDefault();
gameQuality.onchange = () => { if (!preview) LabsPerformance.gameDefault(gameQuality.value); };
const choices = {
  glass: "Liquid glass",
  dispersion: "Color dispersion",
  fluid: "Fluid simulation",
  particles: "Particles",
  bloom: "Bloom",
  light: "Volumetric light",
  cursor: "Cursor halo",
  still: "Reduced motion",
};
const defaults = Object.fromEntries(
  Object.keys(choices).map((k) => [k, k !== "still"]),
);
defaults.quality = "Auto";
let prefs = { ...defaults };
try {
  const data = JSON.parse(localStorage.getItem(settingsKey));
  for (const key in choices)
    if (typeof data?.[key] === "boolean") prefs[key] = data[key];
  if ([...$("quality").options].some((o) => o.value === data?.quality))
    prefs.quality = data.quality;
} catch {}
const lens = document.createElement("div");
lens.className = "lens";
lens.hidden = true;
document.body.append(lens);
for (const [key, name] of Object.entries(choices)) {
  const label = document.createElement("label"),
    input = document.createElement("input");
  input.type = "checkbox";
  input.id = "fx-" + key;
  input.onchange = () => {
    prefs[key] = input.checked;
    apply(key);
  };
  label.append(name, input);
  $("switches").append(label);
}
$("qualityBtn").onclick = () => dialog.showModal();
$("defaults").onclick = () => {
  prefs = { ...defaults };
  apply("defaults");
};
$("quality").onchange = (e) => {
  prefs.quality = e.target.value;
  apply("quality");
};
const cards = [...document.querySelectorAll(".project-card")];
document.querySelectorAll(".library button").forEach((button) => {
  button.onclick = () => {
    button.parentNode
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    let count = 0;
    for (const card of cards) {
      const tool = /\/(tools|translator|websites|ascii|password)\/$/.test(
        card.pathname,
      );
      card.hidden =
        button.textContent !== "All" &&
        (button.textContent === "Tools") !== tool;
      if (!card.hidden) count++;
    }
    $("total").textContent = count;
    motion.reveal();
  };
});
const pointer = { x: 0, y: 0, scroll: 0, active: 0 };
let engine,
  visible = false,
  still,
  generation = 0,
  frame = 0,
  last = 0;
let stageBounds, backend = 0, suspended = false, started = false;
const status = (text) => {
  $("rendererStatus").textContent = text + (policy.warning ? " · Slow frames, try Auto" : "");
};
const motion = bindMotion(cards, () => still, fine);
function move(e) {
  if (still) return;
  if (fine.matches && prefs.cursor && e.pointerType !== "touch") {
    lens.hidden = false;
    lens.style.transform = `translate3d(${e.clientX - 16}px,${e.clientY - 16}px,0)`;
  }
  if (!visible) return;
  const r = stageBounds ??= stage.getBoundingClientRect();
  pointer.x = Math.max(
    -1,
    Math.min(1, (2 * (e.clientX - r.left)) / r.width - 1),
  );
  pointer.y = Math.max(
    -1,
    Math.min(1, 1 - (2 * (e.clientY - r.top)) / r.height),
  );
  pointer.active = 1;
}
addEventListener("pointermove", move, { passive: true });
addEventListener("pointerdown", (e) => {
  move(e);
  if (!lens.hidden) {
    lens.classList.remove("pulse");
    void lens.offsetWidth;
    lens.classList.add("pulse");
  }
});
document.documentElement.onpointerleave = () => {
  lens.hidden = true;
  pointer.active = 0;
};
function scroll() {
  stageBounds = null;
  pointer.scroll = Math.min(1, scrollY / Math.max(1, stage.offsetHeight));
}
addEventListener("scroll", scroll, { passive: true });
function schedule() {
  cancelAnimationFrame(frame);
  const sleeping = !visible || document.hidden || suspended;
  stage.classList.toggle("sleep",sleeping);
  if (sleeping) engine?.sleep?.();
  if (engine && !sleeping)
    frame = requestAnimationFrame(tick);
}
// Both layers share one policy. Prism takes over sampling on CSS fallback.
let materialSampling=false;
export function setMaterialSampling(active) { materialSampling=active; }
function tick(now) {
  if (!engine || !visible || document.hidden || suspended) return;
  try {
    if(!still && !materialSampling) policy.sample(now);
    if (!last || now - last >= engine.interval - 1) {
      engine.render(now, pointer);
      if (still) engine.sleep?.();
      // Carry fractional frame time across refreshes (e.g. 45 fps on 60 Hz).
      last =
        last && now - last < 2 * engine.interval ? last + engine.interval : now;
      stage.classList.add("ready");
    }
    if (!still) frame = requestAnimationFrame(tick);
  } catch (error) {
    fallback(error);
  }
}
function stop() {
  cancelAnimationFrame(frame);
  last = 0;
  stage.classList.remove("ready");
  stage.classList.remove("ambient");
  try { engine?.dispose(); } catch(error) { console.warn("Graphics cleanup",error); }
  stage.querySelector("canvas")?.remove();
  engine = null;
}
function fallback(error) {
  console.warn("Graphics interrupted", error);
  backend = engine?.api === "WebGL 2" ? 2 : backend + 1;
  apply("recover");
}
let pending = Promise.resolve();
function apply(reason = "initial") {
  if (!preview && !["initial","recover","system","visible"].includes(reason)) try {
    localStorage.setItem(settingsKey, JSON.stringify(prefs));
  } catch {}
  if(policy.mode !== prefs.quality) policy.select(prefs.quality);
  still = prefs.still || reduced.matches || (golden && prefs.quality==="Static");
  if (golden) dispatchEvent(new CustomEvent("goldenquality",{detail:{quality:prefs.quality,still}}));
  document.body.classList.toggle("still", still);
  document.body.classList.toggle(
    "optics",
    prefs.glass &&
      prefs.quality !== "Static" &&
      prefs.quality !== "Performance",
  );
  if(reason!=="visible" && reason!=="recover") motion.refresh();
  lens.hidden = true;
  $("quality").value = prefs.quality;
  for (const k in choices)
    $("fx-" + k).checked = k === "still" ? still : prefs[k];
  $("fx-still").disabled = reduced.matches;
  const compat = prefs.quality === "Compatibility";
  if(engine && ["quality","particles","bloom","cursor"].includes(reason) &&
    prefs.quality!=="Static" && (compat === (engine.api==="Canvas 2D") || reason!=="quality")){
    try {
      engine.configure({...prefs, still});
      resize();
    } catch(error){fallback(error)}
    return;
  }
  const id = ++generation;
  stop();
  if(reason==="quality" || reason==="defaults") backend=0;
  if (prefs.quality === "Static") {
    status("Static artwork");
    return;
  }
  status("Preparing graphics…");
  if(!started) return;
  pending = pending
    .then(async () => {
      if (id !== generation) return;
      for (let attempt = Math.max(backend,compat ? 2 : 0); attempt <= 2; attempt++) {
        if (id !== generation) return;
        backend=attempt;
        const canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        try {
          const next = attempt === 2 ?
            (await import("./graphics/compat.js")).lightweight(canvas,{...prefs,still},policy) :
            await (await import("./graphics/prism.js")).createScene(
            canvas,
            { ...prefs, still },
            attempt === 1,
            status,
            (error) => {
              if (id !== generation) return;
              console.warn("Graphics device lost",error?.message);
              fallback(error);
            },
            policy,
          );
          if (id !== generation) {
            next.dispose();
            return;
          }
          engine = next;
          if(attempt===2) status(`${prefs.quality} · ${still ? "Still" : "Animated"} Canvas 2D${compat ? "" : " · GPU unavailable"}`);
          canvas.addEventListener("contextlost",()=>{if(id===generation)fallback("Canvas lost");},{once:true});
          stage.append(canvas);
          resize();
          return;
        } catch (error) {
          console.warn("Graphics initialization failed",error?.message);
          if(id !== generation) return;
          stop();
        }
      }
      backend=3;
      stage.classList.add("ambient");
      status(`${prefs.quality} · ${still ? "Still" : "Animated"} CSS · Canvas unavailable`);
    })
    .catch((error) => {
      if (id === generation) { stop(); status("Static artwork · Graphics unavailable"); console.warn(error); }
    });
}
function resize() {
  scroll();
  try { engine?.resize(stage.clientWidth); } catch(error) { fallback(error); return; }
  last = 0;
  schedule();
}
new ResizeObserver(resize).observe(stage);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  policy.reset();
  if(visible && !started){started=true;apply("visible");}
  last = 0;
  schedule();
}).observe(stage);
document.addEventListener("visibilitychange", () => {
  last = 0;
  schedule();
});
policy.onChange(budget=>{
  if(budget==="profile" || budget==="motion") return;
  if(budget==="warning") return status($("rendererStatus").textContent);
  engine?.resize(stage.clientWidth);
});
addEventListener("pagehide",e=>{
  suspended=true;
  schedule();
  if(!e.persisted){ generation++;stop();policy.dispose(); }
});
addEventListener("pageshow",()=>{suspended=false;last=0;schedule();});
reduced.addEventListener("change", () => apply("system"));
// Start the import on ordinary entry without forcing initial style and layout.
// For fragment links, restored navigation and hidden tabs wait for intersection.
started=!document.hidden && !location.hash &&
  performance.getEntriesByType("navigation")[0]?.type==="navigate";
apply();
if (!golden) bindProjects(() => document.querySelectorAll(".library button")[1].click());
