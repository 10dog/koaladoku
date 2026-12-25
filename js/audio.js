/* Chiptune and woodblock effects synthesised with Web Audio. */
(function () {
  'use strict';
  let ctx = null, out = null, noise = null;
  const Sound = { enabled: true };

  function ready() {
    if (!Sound.enabled) return false;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      out = ctx.createGain(); out.gain.value = 0.32;
      const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 5200;
      out.connect(soft).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume();
    return true;
  }
  function env(node, t, vol, dur) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    node.connect(g).connect(out);
  }
  function tone(type, from, to, at, dur, vol) {
    const t = ctx.currentTime + at, o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.7);
    env(o, t, vol, dur);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function hiss(freq, at, dur, vol) {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 2.5;
    s.connect(f); env(f, t, vol, dur);
    s.start(t); s.stop(t + dur + 0.02);
  }
  const block = (f, vol) => { tone('sine', f * 1.5, f, 0, 0.07, vol); tone('triangle', f * 2.4, f * 2.2, 0, 0.03, vol * 0.4); hiss(f * 2, 0, 0.02, vol * 0.5); };
  const notes = (list, type, step, dur, vol) => list.forEach((f, i) => f && tone(type, f, f, i * step, dur, vol));

  const fx = {
    mark: () => block(640, 0.8),
    clear: () => block(430, 0.6),
    drag: (i = 0) => block(560 + Math.min(i, 12) * 28, 0.45),
    panda: () => { tone('sine', 260, 620, 0, 0.12, 0.7); notes([0, 659, 988], 'square', 0.06, 0.13, 0.16); },
    mistake: () => { tone('triangle', 190, 62, 0, 0.26, 1); hiss(240, 0, 0.12, 0.8); hiss(1900, 0.05, 0.05, 0.6); tone('square', 156, 110, 0.09, 0.2, 0.12); },
    hint: () => notes([784, 1047, 1319], 'triangle', 0.07, 0.2, 0.4),
    undo: () => { block(520, 0.5); tone('sine', 520, 330, 0.03, 0.1, 0.35); },
    button: () => block(780, 0.5),
    win: () => {
      notes([523, 659, 784, 1047, 0, 880, 1047, 1319], 'square', 0.1, 0.2, 0.17);
      notes([262, 0, 392, 0, 349, 0, 523, 0], 'triangle', 0.1, 0.26, 0.5);
      [0, 0.2, 0.4, 0.6].forEach((t) => hiss(1300, t, 0.04, 0.35));
    },
    lose: () => notes([392, 349, 311, 262], 'triangle', 0.16, 0.3, 0.6),
  };
  Sound.play = (name, arg) => { if (ready()) fx[name](arg); };
  window.Sound = Sound;
})();
