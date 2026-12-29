import {backends} from "./backends.js";

const names = ["WebGPU","WebGL2","Canvas2D","CSS","Static"];
const pixels = [360000,640000,1200000,1900000,3200000];
const rate = [24,30,60,60,60];
const root = document.documentElement;

// The same eclipse curve drives the study, homepage and information pages.
export function appearance() {
  let progress=Number(root.dataset.dark==="true"), last;
  return (dt,still)=>{
    const target=Number(root.dataset.dark==="true");
    const delta=target-progress;
    progress=still || Math.abs(delta)<=dt/1.55 ? target : progress+Math.sign(delta)*dt/1.55;
    function ease(a,b) {
      const n=Math.min(1,Math.max(0,(progress-a)/(b-a)));
      return n*n*(3-2*n);
    }
    const dark=ease(.12,.47);
    if (last!==progress) {
      last=progress;
      const day=1-ease(.17,.38), night=ease(.58,.83);
      for (const [key,value] of Object.entries({dark,slide:ease(0,1),day,night,ring:1-day-night}))
        root.style.setProperty("--"+key,value);
    }
    return {dark,moving:progress!==target};
  };
}

export function createMaterial(container, animateTheme, initial, notify, shared) {
  const policy = shared ?? LabsPerformance.create(["resolution","detail","rate"], initial);
  const lifetime = new AbortController();
  const options = {signal:lifetime.signal};
  let engine, pending, frame, previous, last, elapsed=0, hidden=false, paused=false;
  let level=4, dirty=true, requested;
  const suspended = ()=>hidden || document.hidden || lifetime.signal.aborted;
  const still = ()=>level===4 || paused || policy.still;
  function status() {
    root.dataset.renderer=names[level];
    root.dataset.running=String(!suspended() && !still());
    notify(names[level],policy.warning,!!engine && !still() && !suspended());
  }
  function schedule() {
    if (!frame && !suspended()) frame=requestAnimationFrame(tick);
  }
  function resize() {
    if (!engine) return;
    const index = policy.levels.resolution;
    const scale = LabsPerformance.scale(innerWidth,innerHeight,2,
      Math.min(level===2 ? 850000 : Infinity,shared ? 1250000 : Infinity,pixels[index]));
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
      const hz=Math.min(level===2 || shared ? 30 : 60,rate[policy.levels.rate]);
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
    // Keep the working fallback when only the quality budget changes.
    const reuse=requested===index || (index===2 && level===2);
    requested=index;
    if (reuse) reset();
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
      if (!shared) policy.dispose();
    }
  },options);
  addEventListener("pageshow",()=>{hidden=false;reset();},options);
  quality(initial);
  return {quality, pause(value){paused=value;reset();}, update(){dirty=true;schedule();}};
}
