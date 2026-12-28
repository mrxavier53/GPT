const root = document.documentElement;
const canvas = document.querySelector("canvas");
const toggle = document.querySelector("#switch");
const motion = document.querySelector("#motion");
const preference = matchMedia("(prefers-reduced-motion: reduce)");
let paused = preference.matches;
let target = Number(root.dataset.dark === "true");
let progress = target, clock = 0, previous, frame;
let draw;

// Standalone look-development shader. No application controller or settings.
async function material() {
  const gl = canvas.getContext("webgl2", {alpha:false,antialias:false,depth:false});
  if (!gl) throw Error("WebGL 2 unavailable");
  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, `#version 300 es
    void main() {
      vec2 v = vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position = vec4(v,0.,1.);
    }`);
  attach(gl.FRAGMENT_SHADER,await (await fetch("/satin.frag")).text());
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const location = name => gl.getUniformLocation(program,name);
  const size = location("size"), time = location("time"), dark = location("dark");
  draw = () => {
    const scale = Math.min(devicePixelRatio,2,Math.sqrt(2200000/(innerWidth*innerHeight)));
    const w = Math.round(innerWidth*scale), h = Math.round(innerHeight*scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width=w; canvas.height=h;
      gl.viewport(0,0,w,h);
    }
    gl.uniform2f(size,w,h);
    gl.uniform1f(time,clock);
    gl.uniform1f(dark,light());
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}
function ease(a,b,x) {
  const n = Math.min(1,Math.max(0,(x-a)/(b-a)));
  return n*n*(3-2*n);
}
// Like the reference, the illumination falls before the crescent is revealed.
const light = () => ease(.12,.47,progress);
function appearance() {
  const day = 1-ease(.17,.38,progress);
  const night = ease(.58,.83,progress);
  const values = {dark:light(),slide:ease(0,1,progress),day,night,ring:1-day-night};
  for (const [key,value] of Object.entries(values)) root.style.setProperty("--"+key,value);
  const label = light() > .5 ? "Obsidian" : "Pearl";
  const title = document.querySelector("h1");
  if (title.textContent !== label) title.textContent = label;
  title.style.opacity = Math.abs(1-2*light());
  toggle.setAttribute("aria-checked",String(Boolean(target)));
}
function tick(now) {
  frame = 0;
  if (document.hidden) return;
  const dt = previous ? Math.min(.075,(now-previous)/1000) : 0;
  previous = now;
  if (!paused) clock += dt;
  if (progress !== target) {
    const delta = target-progress;
    progress = paused ? target : progress + Math.sign(delta)*Math.min(Math.abs(delta),dt/1.55);
    appearance();
  }
  draw?.();
  if (!paused && (draw || progress !== target)) schedule();
}
function schedule() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
}
function setPaused(value) {
  paused = value;
  motion.dataset.paused = String(value);
  motion.title = value ? "Play motion" : "Pause motion";
  motion.setAttribute("aria-label",motion.title);
  previous = undefined;
  schedule();
}
function select(value) {
  target = Number(value);
  root.dataset.dark = String(value);
  toggle.setAttribute("aria-checked",String(value));
  schedule();
}
toggle.onclick = () => {
  select(!target);
  history.replaceState(null,"",target ? "#obsidian" : "#pearl");
};
motion.onclick = () => setPaused(!paused);
preference.onchange = () => setPaused(preference.matches);
addEventListener("hashchange",()=>select(location.hash==="#obsidian"));
addEventListener("resize",schedule);
document.addEventListener("visibilitychange",()=>{previous=undefined; schedule();});
appearance();
setPaused(paused);
try {
  await material();
  schedule();
} catch (error) {
  console.error(error);
  canvas.hidden = true;
  setPaused(true);
  motion.hidden = true;
  document.querySelector("#error").textContent = "This material study requires WebGL 2.";
}
