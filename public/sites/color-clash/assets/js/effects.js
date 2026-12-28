function clashFeedback(ink) {
  function animate(el, frames, duration) {
    if (!ink.reduced())
      el.animate(frames, { duration, easing: "cubic-bezier(.2,.8,.3,1)" });
  }
  let context;
  function click(enabled, frequency) {
    if (
      !enabled ||
      document.hidden ||
      !navigator.userActivation?.hasBeenActive ||
      !window.AudioContext
    )
      return;
    context ??= new AudioContext();
    if (context.state === "suspended") context.resume().catch(() => {});
    const osc = context.createOscillator(),
      gain = context.createGain(),
      t = context.currentTime;
    osc.frequency.value = frequency;
    osc.frequency.exponentialRampToValueAtTime(frequency * 0.55, t + 0.09);
    gain.gain.setValueAtTime(0.047, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.connect(gain).connect(context.destination);
    osc.start();
    osc.stop(t + 0.1);
  }
  return {
    click,
    enter(refs) {
      animate(
        refs.word,
        [
          { transform: "translateY(12px) scale(.84)" },
          { transform: "scale(1.035)" },
          { transform: "none" },
        ],
        175,
      );
      for (const el of refs.answers.children)
        animate(
          el,
          [{ transform: "translateY(9px)" }, { transform: "none" }],
          145,
        );
    },
    reply(refs, selected, right, color, success) {
      right.classList.add("reveal");
      if (selected) {
        selected.classList.add(success ? "hit" : "miss");
        animate(
          selected,
          success
            ? [{ scale: 1 }, { scale: 0.93 }, { scale: 1.035 }, { scale: 1 }]
            : [
                { translate: "0" },
                { translate: "-6px" },
                { translate: "4px" },
                { translate: "0" },
              ],
          260,
        );
      }
      ink.answer(selected, refs.word, color, success);
      animate(
        refs.stage,
        [
          { transform: "scale(1)" },
          { transform: success ? "scale(1.018)" : "scale(.977)" },
          { transform: "scale(1)" },
        ],
        310,
      );
      animate(
        right,
        [
          { filter: "brightness(1)" },
          { filter: "brightness(1.6)" },
          { filter: "brightness(1)" },
        ],
        390,
      );
      animate(
        refs.score,
        [{ scale: 1 }, { scale: 1.25, color }, { scale: 1 }],
        340,
      );
      if (success)
        animate(
          refs.streak,
          [{ translate: "0 5px" }, { translate: "0 -4px" }, { translate: "0" }],
          290,
        );
    },
  };
}
