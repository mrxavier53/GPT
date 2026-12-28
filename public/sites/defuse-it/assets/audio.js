export function createAudio(state, setDelay) {
  const audio = {
    context: null,
    master: null,
    musicGain: null,
    musicTimer: null,
    activeTones: new Set(),
    step: 0,

    ensure() {
      if (!state.audioEnabled) return null;
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      if (!this.context) {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = 0.72;
        this.master.connect(this.context.destination);
      }
      if (this.context.state === "suspended")
        this.context.resume().catch(() => {});
      return this.context;
    },

    tone(
      frequency,
      duration = 0.1,
      volume = 0.045,
      type = "sine",
      slide = null,
      destination = null,
    ) {
      const context = this.ensure();
      if (!context) return;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      if (slide)
        oscillator.frequency.exponentialRampToValueAtTime(
          Math.max(1, slide),
          now + duration,
        );
      gain.gain.setValueAtTime(Math.max(volume, 0.0001), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(destination || this.master);
      this.activeTones.add(oscillator);
      oscillator.addEventListener(
        "ended",
        () => {
          this.activeTones.delete(oscillator);
          oscillator.disconnect();
          gain.disconnect();
        },
        { once: true },
      );
      oscillator.start(now);
      oscillator.stop(now + duration + 0.02);
    },

    stopTones() {
      this.activeTones.forEach((oscillator) => {
        try {
          oscillator.stop();
        } catch (_) {
          /* The oscillator may have just ended. */
        }
      });
      this.activeTones.clear();
    },

    sfx(kind) {
      if (!state.audioEnabled) return;
      if (kind === "select") this.tone(430, 0.05, 0.025, "square", 510);
      if (kind === "correct") {
        this.tone(520, 0.1, 0.05, "triangle", 700);
        setDelay(() => this.tone(790, 0.16, 0.05, "sine", 1050), 70);
      }
      if (kind === "error") this.tone(170, 0.2, 0.055, "sawtooth", 76);
      if (kind === "stage") {
        [360, 520, 760].forEach((note, index) =>
          setDelay(
            () => this.tone(note, 0.2, 0.045, "triangle", note * 1.15),
            index * 100,
          ),
        );
      }
      if (kind === "success") {
        [392, 523, 659, 784].forEach((note, index) =>
          setDelay(
            () => this.tone(note, 0.55, 0.05, "sine", note * 1.12),
            index * 135,
          ),
        );
      }
    },

    startMusic() {
      if (
        !state.running ||
        state.paused ||
        !state.audioEnabled ||
        this.musicTimer !== null
      )
        return;
      const context = this.ensure();
      if (!context) return;
      this.musicGain = context.createGain();
      this.musicGain.gain.value = 0.38;
      this.musicGain.connect(this.master);
      const bass = [73.42, 73.42, 87.31, 65.41, 73.42, 98, 87.31, 65.41];
      const pulse = () => {
        if (
          !state.running ||
          state.paused ||
          !state.audioEnabled ||
          !this.musicGain
        )
          return;
        const root = bass[this.step % bass.length];
        this.tone(root, 0.32, 0.028, "sawtooth", root * 0.82, this.musicGain);
        if (this.step % 2 === 0)
          this.tone(root * 4, 0.08, 0.012, "square", root * 5, this.musicGain);
        if (this.step % 4 === 3)
          this.tone(
            root * 2.997,
            0.42,
            0.014,
            "sine",
            root * 3.2,
            this.musicGain,
          );
        this.step += 1;
      };
      pulse();
      this.musicTimer = window.setInterval(pulse, 390);
    },

    stopMusic() {
      if (this.musicTimer !== null) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      if (this.musicGain) {
        try {
          this.musicGain.disconnect();
        } catch (_) {
          /* Node may already be disconnected. */
        }
        this.musicGain = null;
      }
    },

    shutdown() {
      this.stopMusic();
      this.stopTones();
      if (this.context) {
        this.context.close().catch(() => {});
        this.context = null;
        this.master = null;
      }
    },
  };

  return audio;
}
