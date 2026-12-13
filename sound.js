// Desert wind, kalimba and small material sounds, synthesized in the browser.
(() => {
  'use strict';
  let ac, noise, out, echo, wind, suction, musicTimer, sleepTimer;
  let enabled = false, paused = false, step = 0;
  const last = new Map();
  const hz = midi => 440 * 2 ** ((midi - 69) / 12);
  const gain = (level, dest) => {
    const g = ac.createGain();
    g.gain.value = level;
    g.connect(dest);
    return g;
  };

  // All one-shots end on the audio clock, even if the main thread stalls.
  function tone(freq, end, level, length, offset = 0, wave = 'sine', dest = out) {
    const t = ac.currentTime + offset, osc = ac.createOscillator();
    const env = gain(0, dest);
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + length * .8);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + .008);
    env.gain.exponentialRampToValueAtTime(.00001, t + length);
    osc.connect(env);
    osc.start(t);
    osc.stop(t + length + .01);
  }

  function air(dest, freq, q, length = 0) {
    const src = ac.createBufferSource(), filter = ac.createBiquadFilter();
    src.buffer = noise;
    src.loop = !length;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    src.connect(filter).connect(dest);
    src.start(ac.currentTime, Math.random() * 3);
    if (length) src.stop(ac.currentTime + length);
    return src;
  }

  function grit(freq, level, length) {
    const t = ac.currentTime, env = gain(0, out);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + .008);
    env.gain.exponentialRampToValueAtTime(.00001, t + length);
    air(env, freq, .8, length);
  }

  function pluck(midi, v, offset = 0) {
    const f = hz(midi);
    tone(f * 1.006, f, v, 2.2, offset, 'sine', echo);
    tone(f * 2.01, f * 2, v * .25, .45, offset, 'sine', echo);
    tone(f * 3.96, f * 3.96, v * .09, .12, offset, 'sine', echo);
  }
  // Pitch and beats until the next note. Leave room for the player's sounds.
  const score = [
    [50, 2], [57, 1.5], [62, .5], [64, 2], [69, 1], [67, 5],
    [55, 2], [62, .75], [64, .75], [60, 1.5], [57, 6],
    [50, 3], [62, 1], [67, 1.5], [69, .5], [72, 2], [69, 5],
    [57, 2], [67, 1], [64, 1.5], [60, .5], [62, 7]
  ];
  function music() {
    if (!out) return;
    const [pitch, beats] = score[step++ % score.length];
    pluck(pitch, pitch < 60 ? .112 : .066);
    musicTimer = setTimeout(music, beats * 740);
  }

  function vacuum(on) {
    if (!out || !!on === !!suction) return;
    const t = ac.currentTime;
    if (!on) {
      suction.level.gain.setTargetAtTime(0, t, .035);
      suction.sources.forEach(src => src.stop(t + .18));
      suction = null;
      return;
    }
    const level = gain(0, out), motor = ac.createOscillator();
    motor.frequency.setValueAtTime(85, t);
    motor.frequency.exponentialRampToValueAtTime(155, t + .18);
    motor.connect(gain(.04, level));
    motor.start();
    level.gain.setTargetAtTime(1, t, .04);
    suction = { level, sources: [motor, air(gain(.26, level), 790, 1.4)] };
  }

  function play(name) {
    if (!out) return;
    const t = ac.currentTime;
    if (t - (last.get(name) ?? -1) < (name === 'bloom' ? .5 : .09)) return;
    last.set(name, t);
    const r = .92 + Math.random() * .16;
    switch (name) {
      case 'water':
        tone(455 * r, 1000 * r, .14, .18);
        tone(750 * r, 1420 * r, .07, .14, .072);
        grit(2100, .09, .24);
        break;
      case 'stone':
        tone(175 * r, 64, .24, .26, 0, 'triangle');
        tone(650 * r, 480, .07, .085);
        grit(900, .32, .14);
        break;
      case 'soil':
        grit(520, .43, .32);
        grit(2450, .13, .23);
        tone(104 * r, 43, .13, .2);
        break;
      case 'seed':
        tone(670 * r, 380 * r, .09, .095, 0, 'triangle');
        tone(940 * r, 670 * r, .05, .09, .055);
        break;
      case 'snack':
        tone(520, 310, .07, .095, 0, 'triangle');
        grit(1450, .08, .08);
        break;
      case 'nibble':
        grit(2450*r, .13, .052);
        tone(320*r, 220, .055, .062, .012);
        break;
      case 'happy':
        [76, 81, 85].forEach((p,i)=>pluck(p,.068,i*.088));
        break;
      case 'bloom': [74, 81, 86].forEach((p, i) => pluck(p, .068 - i * .012, i * .12)); break;
      case 'select': tone(695, 900, .081, .13); break;
      case 'reset': [67, 64, 62].forEach((p, i) => pluck(p, .07, i * .09)); break;
    }
  }

  function sync() {
    if (!ac) return;
    const active = enabled && !paused && !document.hidden;
    if (active && ac.state !== 'running') ac.resume().catch(() => {});
    if (active === !!out) return;
    const t = ac.currentTime;
    if (!active) {
      vacuum(false);
      clearTimeout(musicTimer);
      out.gain.setTargetAtTime(0, t, .022);
      wind.forEach(src => src.stop(t + .14));
      wind = out = echo = null;
      sleepTimer = setTimeout(() => {
        if (!out) ac.suspend().catch(() => {});
      }, 180);
      return;
    }

    clearTimeout(sleepTimer);
    last.clear();
    out = gain(0, ac.destination);
    out.gain.setTargetAtTime(.65, t, .03);
    echo = gain(1, out);
    const delay = ac.createDelay();
    delay.delayTime.value = .36;
    echo.connect(delay).connect(gain(.19, out));

    const breeze = gain(.075, out), lfo = ac.createOscillator();
    lfo.frequency.value = .085;
    lfo.connect(gain(.044, breeze.gain));
    lfo.start();
    wind = [lfo, air(breeze, 540, .78), air(gain(.022, out), 1800, .9)];
    musicTimer = setTimeout(music, 620);
  }

  // The first enable(true) is called by the sound button gesture.
  function enable(on) {
    if (on && !ac) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return false;
      try { ac = new Audio(); } catch { return false; }
      noise = ac.createBuffer(1, ac.sampleRate * 5, ac.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    enabled = !!on;
    sync();
    return enabled;
  }
  document.addEventListener('visibilitychange', sync);
  window.sfx = { enable, play, vacuum, pause(on) { paused = !!on; sync(); } };
})();
