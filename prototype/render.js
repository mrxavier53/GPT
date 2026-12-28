import {backends} from "./backends.js";

const names = ["WebGPU","WebGL2","Canvas2D","CSS","Static"];
const pixels = [360000,640000,1200000,1900000,3200000];
const rate = [24,30,60,60,60];
const root = document.documentElement;

export function createMaterial(container, animateTheme, initial, notify) {
  const policy = LabsPerformance.create(["resolution","detail","rate"], initial);
  const lifetime = new AbortController();
  const options = {signal:lifetime.signal};
  let engine, pending, frame, previous, last, elapsed=0, hidden=false, paused=false;
  let level=4, dirty=true;
  const suspended = ()=>hidden || document.hidden || lifetime.signal.aborted;
  const still = ()=>paused || policy.still;
  function status() {
    root.dataset.renderer=names[level];
    root.dataset.running=String(!suspended() && !still());
    notify(names[level],policy.warning);
  }
  function schedule() {
    if (!frame && !suspended()) frame=requestAnimationFrame(tick);
  }
  function resize() {
    if (!engine) return;
    const index = policy.levels.resolution;
    const scale = LabsPerformance.scale(innerWidth,innerHeight,2,
      level===2 ? Math.min(850000,pixels[index]) : pixels[index]);
    const w=Math.max(1,Math.round(innerWidth*scale)), h=Math.max(1,Math.round(innerHeight*scale));
    const {canvas}=engine;
    if (canvas.width!==w || canvas.height!==h) {
      canvas.width=w;
      canvas.height=h;
    }
  }
  function reset() {
    cancelAnimationFrame(frame);
    frame=previous=last=0;
    dirty=true;
    policy.reset();
    status();
    schedule();
  }
  function tick(now) {
    frame=0;
    if (suspended()) return;
    const dt=previous ? Math.min(.075,(now-previous)/1000) : 0;
    previous=now;
    const stopped=still();
    if (!stopped) elapsed+=dt;
    const {dark,moving} = animateTheme(dt,stopped);
    const continuous=!!engine && !stopped;
    if (continuous) policy.sample(now);
    if (engine) {
      const hz=Math.min(level===2 ? 30 : 60,rate[policy.levels.rate]);
      const interval=1000/hz;
      if (dirty || stopped || !last || now-last>=interval-1) {
        try {
          if (dirty) resize();
          engine.draw(elapsed,dark,policy.levels.detail);
          if (!engine.canvas.isConnected) container.append(engine.canvas);
          dirty=false;
          last=last && now-last<2*interval ? last+interval : now;
        } catch { recover(engine.controller); return; }
      }
    }
    if (continuous || moving) schedule();
    else previous=0;
  }
  function dispose() {
    pending?.abort();
    pending=null;
    if (!engine) return;
    engine.controller.abort();
    engine.canvas.remove();
    engine.canvas.width=engine.canvas.height=1;
    engine=null;
  }
  function recover(controller) {
    if (controller.signal.aborted) return;
    // Move down once per failure; never re-enter a failed tier automatically.
    start(level+1);
  }
  async function start(index) {
    dispose();
    level=index;
    if (level===3 && !globalThis.CSS?.supports("animation-name","satin")) level=4;
    reset();
    if (level>=3) return;
    const controller=pending=new AbortController();
    const canvas=document.createElement("canvas");
    canvas.setAttribute("aria-hidden","true");
    const timer=setTimeout(()=>recover(controller),6000);
    controller.signal.addEventListener("abort",()=>clearTimeout(timer),{once:true});
    try {
      const draw=await backends[index](canvas,controller.signal,()=>recover(controller));
      if (controller.signal.aborted) return;
      pending=null;
      engine={canvas,draw,controller};
      reset();
    } catch (error) {
      if (!controller.signal.aborted) {
        if (error.message && !error.message.includes("unavailable")) console.warn("Golden:",error.message);
        recover(controller);
      }
    } finally { clearTimeout(timer); }
  }
  policy.onChange(key=>{
    if (key==="motion") reset();
    if (key==="warning") status();
    if (key==="resolution") dirty=true;
  });
  function quality(mode) {
    if (policy.mode!==mode) policy.select(mode);
    const index=mode==="Static" ? 4 : mode==="Compatibility" ? 2 : 0;
    if (engine && (index===level || (index===0 && level===1))) reset();
    else start(index);
  }
  addEventListener("resize",reset,options);
  document.addEventListener("visibilitychange",reset,options);
  addEventListener("pagehide",event=>{
    hidden=true;
    reset();
    if (!event.persisted) {
      lifetime.abort();
      dispose();
      policy.dispose();
    }
  },options);
  addEventListener("pageshow",()=>{hidden=false;reset();},options);
  quality(initial);
  return {quality, pause(value){paused=value;reset();}, update(){dirty=true;schedule();}};
}
