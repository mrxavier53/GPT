export function mix(run, records) {
  const SOUNDS = {
    shot: [520, 0.045, 0.045, "square", 340],
    hit: [150, 0.05, 0.065, "square", 85],
    pickup: [680, 0.07, 0.065, "sine", 980],
    hurt: [110, 0.15, 0.11, "sawtooth", 58],
    shield: [360, 0.13, 0.08, "triangle", 760],
    level: [520, 0.24, 0.09, "square", 1040],
    select: [440, 0.12, 0.07, "triangle", 880],
    over: [180, 0.45, 0.1, "sawtooth", 48],
    record: [660, 0.3, 0.09, "square", 1320],
  };

  const audio = {
    context: null,
    master: null,
    musicGain: null,
    voices: new Map(),
    musicActive: false,
    nextBeat: 0,
    beat: 0,
    melody: [
      220, 277.18, 329.63, 415.3, 329.63, 277.18, 246.94, 329.63, 220, 277.18,
      369.99, 440, 369.99, 329.63, 277.18, 246.94,
    ],
    ensure() {
      if (!records.music) return null;
      if (!this.context) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return null;
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.musicGain = this.context.createGain();
        this.master.gain.value = 0.22;
        this.musicGain.gain.value = 0.26;
        this.musicGain.connect(this.master);
        this.master.connect(this.context.destination);
      }
      if (this.context.state === "suspended")
        this.context.resume().catch(() => {});
      return this.context;
    },
    voice(
      key,
      frequency,
      duration,
      volume,
      type = "square",
      slide = 0,
      destination = null,
    ) {
      const ac = this.ensure();
      if (!ac || !records.music) return;
      this.stopVoice(key);
      const oscillator = ac.createOscillator();
      const gain = ac.createGain();
      const now = ac.currentTime;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(Math.max(30, frequency), now);
      if (slide)
        oscillator.frequency.exponentialRampToValueAtTime(
          Math.max(30, slide),
          now + duration,
        );
      gain.gain.setValueAtTime(Math.max(0.0001, volume), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(destination || this.master);
      const entry = { oscillator, gain };
      this.voices.set(key, entry);
      oscillator.onended = () => {
        if (this.voices.get(key) === entry) this.voices.delete(key);
      };
      oscillator.start(now);
      oscillator.stop(now + duration + 0.015);
    },
    stopVoice(key) {
      const entry = this.voices.get(key);
      if (!entry) return;
      try {
        entry.oscillator.stop();
      } catch (_) {
        /* The voice may already have ended. */
      }
      this.voices.delete(key);
    },
    sfx(kind) {
      if (!records.music) return;
      const sound = SOUNDS[kind];
      if (sound) this.voice(`sfx-${kind}`, ...sound);
    },
    startMusic() {
      if (!records.music || !this.ensure()) return;
      this.musicActive = true;
      this.nextBeat = this.context.currentTime;
      this.beat = 0;
    },
    stopMusic() {
      this.musicActive = false;
      this.stopVoice("music-lead");
      this.stopVoice("music-bass");
    },
    updateMusic() {
      if (
        !this.musicActive ||
        !records.music ||
        run.state !== "playing" ||
        !this.context
      )
        return;
      const now = this.context.currentTime;
      if (now + 0.02 < this.nextBeat) return;
      const note = this.melody[this.beat % this.melody.length];
      this.voice("music-lead", note, 0.13, 0.028, "square", 0, this.musicGain);
      if (this.beat % 4 === 0)
        this.voice(
          "music-bass",
          note / 4,
          0.26,
          0.05,
          "triangle",
          0,
          this.musicGain,
        );
      this.beat += 1;
      this.nextBeat = now + 0.145;
    },
    stopAll() {
      this.musicActive = false;
      [...this.voices.keys()].forEach((key) => this.stopVoice(key));
    },
    suspend() {
      if (this.context && this.context.state === "running")
        this.context.suspend().catch(() => {});
    },
  };

  return audio;
}
