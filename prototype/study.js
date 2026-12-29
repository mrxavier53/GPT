import {createMaterial,appearance} from "./render.js";

const root=document.documentElement;
const toggle=document.querySelector("#switch");
const motion=document.querySelector("#motion");
const panel=document.querySelector("dialog");
const select=document.querySelector("#quality");
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const current=()=>Number(root.dataset.dark==="true");
let target=current(), lastDark, paused=false;
let quality="Auto";
try {
  const saved=localStorage.getItem("labs.golden.quality.v1") ??
    JSON.parse(localStorage.getItem("labs.visuals.v1"))?.quality;
  if (LabsPerformance.valid(saved)) quality=saved==="Low"?"Performance":saved;
} catch {}
select.value=quality;

const transition=appearance();
function animate(dt,still) {
  const {dark,moving}=transition(dt,still);
  if (lastDark!==dark) {
    lastDark=dark;
    const title=document.querySelector("h1");
    title.dataset.night=String(dark>.5);
    title.style.opacity=Math.abs(1-2*dark);
  }
  return {dark,moving};
}
function controls() {
  const fixed=reduced.matches || quality==="Static" || root.dataset.renderer==="Static";
  motion.disabled=fixed;
  motion.dataset.paused=String(fixed || paused);
  motion.title=fixed?"Animation disabled by motion or graphics preferences":paused?"Play motion":"Pause motion";
  motion.setAttribute("aria-label",motion.title);
  toggle.setAttribute("aria-checked",String(!!target));
  const active=GoldenTheme.explicit ? (target?"obsidian":"pearl") : "system";
  for (const button of document.querySelectorAll("[data-mode]"))
    button.setAttribute("aria-pressed",String(button.dataset.mode===active));
}
controls();
animate(0,true);
const scene=createMaterial(document.querySelector("#material"),animate,quality,(name,warning)=>{
  controls();
  document.querySelector("#renderer").textContent=`Rendering · ${name}`;
  document.querySelector("#error").textContent=warning?"Slow frames detected. Try Auto.":"";
});
root.addEventListener("goldenchange",()=>{
  target=current();
  controls();
  scene.update();
});
toggle.onclick=()=>GoldenTheme.select(target?"pearl":"obsidian");
motion.onclick=()=>{
  paused=!paused;
  scene.pause(paused);
  controls();
};
reduced.onchange=controls;
document.querySelector("#settings").onclick=()=>panel.showModal();
for (const button of panel.querySelectorAll("[data-mode]")) {
  button.onclick=()=>GoldenTheme.select(button.dataset.mode==="system"?null:button.dataset.mode);
}
select.onchange=()=>{
  quality=select.value;
  try { localStorage.setItem("labs.golden.quality.v1",quality); } catch {}
  scene.quality(quality);
  controls();
};
