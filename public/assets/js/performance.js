// One controller per document. Renderers supply timestamps; gameplay never waits for us.
window.LabsPerformance = (() => {
  const profiles = ["Compatibility", "Performance", "Balanced", "High", "Ultra"];
  const key = "labs.games.visuals.v1";
  const valid = name => profiles.includes(name) || ["Low", "Auto", "Static"].includes(name);
  function gameDefault(value) {
    try {
      let data;
      try { data = JSON.parse(localStorage.getItem(key)); } catch {}
      if(!data || typeof data!=="object" || Array.isArray(data)) data={};
      if (valid(value)) {
        data.quality = value;
        localStorage.setItem(key, JSON.stringify(data));
      }
      if (valid(data.quality)) return data.quality;
    } catch { /* Session preferences still work with storage blocked. */ }
    return value || "Auto";
  }

  // Limit both texture edges and total pixels. These are presentation units only.
  function scale(w, h, cap, pixels = 3400000) {
    return Math.min(devicePixelRatio || 1, cap, 4096 / Math.max(1,w,h),
      Math.sqrt(pixels / Math.max(1,w*h)));
  }
  function create(budgets, initial = "Auto") {
    const levels = {}, samples = new Float32Array(256);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const lifecycle = new AbortController(), options = {signal:lifecycle.signal};
    const changes = new Set();
    let mode, last, since, count, slow, fast, cooldown, promoted, backoff, warning;
    function reset() {
      last = since = count = slow = fast = 0;
    }
    const notify = budget => changes.forEach(fn=>fn(budget));
    function select(name) {
      mode = valid(name) ? name : "Auto";
      const constrained = (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
        (navigator.hardwareConcurrency <= 4 && innerWidth * innerHeight * devicePixelRatio ** 2 > 3000000);
      const index = mode === "Auto" ? (constrained ? 1 : 2)
        : mode === "Low" ? 1 : Math.max(0,profiles.indexOf(mode));
      for (const b of budgets) levels[b] = index;
      reset();
      cooldown = promoted = backoff = 0;
      warning = false;
      notify("profile");
    }
    function sample(now, target = 60) {
      if (document.hidden || mode === "Static") return;
      const dt = now-last;
      if (!last || dt > 750 || dt < 0) {
        reset();
        since = now + 1500;
        last = now;
        return;
      }
      if (dt < 2) return;
      last = now;
      if (now < since || now < cooldown) return;
      samples[count++] = dt;
      if (count < 4 || (now-since < 2000 && count < samples.length)) return;
      const n = count;
      count = 0;
      since = now;
      const ordered = samples.subarray(0,n).sort();
      const frame = 1000/target;
      // Ignore one outlier, including on very slow renderers with small samples.
      const p95 = ordered[Math.min(n-2, Math.floor(n*.95))];
      const median = ordered[n >> 1];
      const late = median > frame*1.22 || p95 > frame*1.65;
      slow = late ? slow+1 : 0;
      fast = median <= frame*1.04 && p95 < frame*1.22 ? fast+1 : 0;
      if (mode !== "Auto") {
        if (slow >= 3 && !warning) { warning = true; notify("warning"); }
        return;
      }
      if (slow < 2 && (fast < 5 || now < backoff)) return;
      const down = slow >= 2;
      const values = Object.values(levels);
      const edge = down ? Math.max(...values) : Math.min(...values);
      if (edge === (down ? 0 : 4)) return;
      const budget = (down ? budgets : [...budgets].reverse()).find(b=>levels[b]===edge);
      levels[budget] += down ? -1 : 1;
      if (down && promoted && now-promoted < 30000) backoff = now + 45000;
      promoted = down ? 0 : now;
      cooldown = now + (down ? 6000 : 12000);
      since = cooldown;
      fast = slow = 0;
      notify(budget);
    }
    // For short event-driven animations, sample only while the animation is alive.
    let id = 0, until = 0, active = 1, previous = 0;
    // Short bursts share measurement windows without counting idle time.
    function burst(now, first = false) {
      if (!first && previous && now > previous) active += now - previous;
      previous = now;
      sample(active);
    }
    function watch(now) {
      id = 0;
      if (!document.hidden && now < until) {
        burst(now);
        id = requestAnimationFrame(watch);
      } else previous = 0;
    }
    function suspend() {
      cancelAnimationFrame(id);
      id = 0;
      previous = 0;
      reset();
    }
    for (const event of ["pagehide","pageshow","resize"])
      addEventListener(event,suspend,options);
    document.addEventListener("visibilitychange",suspend,options);
    motion.addEventListener("change",()=>{reset();notify("motion");},options);
    select(initial);
    return {
      levels, select, sample, burst, reset,
      get mode(){return mode;},
      get still(){return mode === "Static" || motion.matches;},
      get warning(){return warning;},
      onChange(fn){ changes.add(fn); return ()=>changes.delete(fn); },
      observe(ms){
        if(mode !== "Auto") return;
        until = performance.now()+ms;
        if(!id) id = requestAnimationFrame(watch);
      },
      dispose(){suspend();lifecycle.abort();changes.clear();},
    };
  }
  return {create, gameDefault, scale, profiles, valid};
})();
