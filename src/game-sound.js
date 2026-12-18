const CUES = {
  open: [420, 580],
  build: [480, 680],
  blocked: [160],
  wave: [300, 395, 540],
  claim: [520, 660, 790],
  victory: [440, 550, 660, 880],
  defeat: [415, 310, 190],
};

export function createGameSound() {
  let enabled = window.sessionStorage.getItem("bugs-sound") === "on";
  let context;
  return {
    get enabled() {
      return enabled;
    },
    setEnabled(value) {
      enabled = value;
      window.sessionStorage.setItem("bugs-sound", value ? "on" : "off");
      if (!value && context?.state === "running")
        void context.suspend().catch(() => {});
    },
    play(cue) {
      if (!enabled || !window.AudioContext) return;
      context ??= new window.AudioContext();
      if (context.state === "suspended") void context.resume().catch(() => {});
      const time = context.currentTime;
      CUES[cue].forEach((pitch, index) => {
        const start = time + index * 0.068;
        const signal = context.createOscillator();
        const gain = context.createGain();
        signal.type = "square";
        signal.frequency.value = pitch;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.035, start + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
        signal.connect(gain);
        gain.connect(context.destination);
        signal.start(start);
        signal.stop(start + 0.095);
      });
    },
    destroy() {
      if (context) void context.close().catch(() => {});
    },
  };
}
