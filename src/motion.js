// Only the spring owns transform. Entrances use independent translate and scale.
function springSurface(element, enabled, tilt) {
  const state = [0, 0, 0],
    speed = [0, 0, 0],
    target = [0, 0, 0];
  let frame = 0,
    last = 0, pointerFrame = 0;
  function tick(now) {
    const dt = last ? Math.min(0.032, (now - last) / 1000) : 1 / 60;
    last = now;
    let settling = false;
    for (let i = 0; i < 3; i++) {
      speed[i] += (target[i] - state[i]) * 210 * dt;
      speed[i] *= Math.exp(-18 * dt);
      state[i] += speed[i] * dt;
      if (Math.abs(target[i] - state[i]) + Math.abs(speed[i]) > 0.002)
        settling = true;
    }
    const [x, y, lift] = state;
    element.style.transform =
      settling || target[2]
        ? `perspective(1000px) translateY(${-8 * lift}px) rotateX(${-7 * y}deg) rotateY(${8 * x}deg) scale(${1 + 0.017 * lift})`
        : "";
    frame = settling ? requestAnimationFrame(tick) : 0;
    if (!frame) last = 0;
  }
  function reset() {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(pointerFrame);
    pointerFrame=0;
    frame = last = 0;
    for (const values of [state, speed, target]) values.fill(0);
    element.style.transform = "";
    element.style.removeProperty("--mx");
    element.style.removeProperty("--my");
  }
  function point(e) {
    if (!enabled() || e.pointerType === "touch") return;
    const r = element.getBoundingClientRect();
    const x = e.clientX - r.left,
      y = e.clientY - r.top;
    element.style.setProperty("--mx", `${x}px`);
    element.style.setProperty("--my", `${y}px`);
    if (!tilt) return;
    target[0] = x / r.width - 0.5;
    target[1] = y / r.height - 0.5;
    target[2] = 1;
    if (!frame) frame = requestAnimationFrame(tick);
  }
  let event;
  element.addEventListener("pointermove",e=>{
    if(!enabled() || e.pointerType==="touch") return;
    event=e;
    if(!pointerFrame) pointerFrame=requestAnimationFrame(()=>{pointerFrame=0;point(event);});
  });
  element.addEventListener("pointerleave", () => {
    cancelAnimationFrame(pointerFrame);
    pointerFrame=0;
    target.fill(0);
    if (tilt && enabled() && !frame) frame = requestAnimationFrame(tick);
  });
  return reset;
}

export function bindMotion(cards, still, fine) {
  const enabled = () => !still() && fine.matches;
  const resets = cards.map((card) => springSurface(card, enabled, true));
  resets.push(
    springSurface(document.getElementById("entryCard"), enabled, false),
  );
  const seen = new WeakSet();
  const observer = new IntersectionObserver((entries) => {
    let delay = 0;
    for (const { target, isIntersecting } of entries) {
      target.classList.toggle("dormant", !isIntersecting);
      if (!isIntersecting || seen.has(target)) continue;
      seen.add(target);
      if (!still()) {
        target.style.setProperty("--delay", `${Math.min(3, delay++) * 75}ms`);
        target.classList.add("entering");
      }
    }
  });
  for (const card of cards) {
    card.addEventListener("animationend", (e) => {
      if (e.animationName === "cardReveal") card.classList.remove("entering");
    });
    observer.observe(card);
  }
  function refresh() {
    resets.forEach((reset) => reset());
    for (const card of cards) card.classList.remove("entering");
  }
  fine.addEventListener("change", refresh);
  document.addEventListener("visibilitychange",()=>{if(document.hidden) refresh();});
  return {
    refresh,
    reveal() {
      refresh();
      for (const card of cards) {
        seen.delete(card);
        observer.unobserve(card);
        observer.observe(card);
      }
    },
  };
}
