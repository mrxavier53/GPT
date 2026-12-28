export function instrument({
  state,
  zone,
  resultArea,
  setZone,
  sound,
  finishRound,
  silence,
  reset,
}) {
  let timer, frame;
  function cancel() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    silence();
    reset();
  }
  function interrupt() {
    cancel();
    if (["waiting", "go"].includes(state.phase)) {
      setZone("idle");
      resultArea.textContent = "Trial interrupted · Press to start again.";
    }
  }
  function startRound() {
    cancel();
    zone.focus({ preventScroll: true });
    const bounds = zone.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > innerHeight)
      zone.scrollIntoView({ block: "center", behavior: "instant" });
    setZone("waiting");
    resultArea.textContent = "Waiting for the green signal…";
    sound("start");
    const deadline = performance.now() + 1500 + Math.random() * 3500;
    function present() {
      if (document.hidden) return interrupt();
      if (performance.now() < deadline) {
        frame = requestAnimationFrame(present);
        return;
      }
      setZone("go");
      resultArea.textContent = "Signal live · Press now";
      state.goTime = performance.now();
      sound("go");
    }
    timer = setTimeout(
      () => (frame = requestAnimationFrame(present)),
      Math.max(0, deadline - performance.now() - 8),
    );
  }
  function respond(e) {
    const now = performance.now(),
      stamp = e.timeStamp > 0 && e.timeStamp <= now ? e.timeStamp : now;
    if (
      state.phase === "waiting" ||
      (state.phase === "go" && stamp < state.goTime)
    ) {
      cancel();
      setZone("false");
      sound("false");
      resultArea.textContent = "Too early · Wait for GO. Press to retry.";
      return;
    }
    if (state.phase === "go") {
      finishRound(Math.round(stamp - state.goTime));
      return;
    }
    startRound();
  }
  zone.addEventListener("pointerdown", (e) => {
    if (e.isPrimary && e.button === 0) {
      e.preventDefault();
      respond(e);
    }
  });
  zone.addEventListener("click", (e) => {
    if (e.detail === 0 && !e.pointerType) respond(e);
  });
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!zone.contains(e.target) && ["waiting", "go"].includes(state.phase))
        interrupt();
    },
    true,
  );
  document.addEventListener("keydown", (e) => {
    if (
      !["Space", "Enter"].includes(e.code) ||
      e.defaultPrevented ||
      !zone.offsetWidth ||
      zone.closest("[inert]") ||
      ![document.body, zone].includes(e.target)
    )
      return;
    e.preventDefault();
    if (!e.repeat) respond(e);
  });
  for (const type of ["resize", "blur", "pagehide", "gameviewchange"])
    window.addEventListener(type, interrupt);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) interrupt();
  });
  return { startRound, interrupt };
}
