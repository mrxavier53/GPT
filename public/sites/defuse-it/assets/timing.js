export function clock(state) {
  function setDelay(callback, delay) {
    const end = performance.now() + delay;
    const task = {};
    state.delays.add(task);
    function frame() {
      if (!state.delays.has(task)) return;
      if (performance.now() < end) {
        task.id = requestAnimationFrame(frame);
        return;
      }
      state.delays.delete(task);
      callback();
    }
    task.id = requestAnimationFrame(frame);
  }
  function clearDelays() {
    for (const task of state.delays) cancelAnimationFrame(task.id);
    state.delays.clear();
  }
  function remaining() {
    return Math.max(0, (state.deadline - performance.now()) / 1000);
  }
  return { setDelay, clearDelays, remaining };
}
