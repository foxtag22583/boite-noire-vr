import { Vector3, Quaternion } from 'three';

// Nappe sonore générée en direct : un accord tenu qui sort de l'orbe (son spatialisé),
// un filtre pour la clarté, un léger trémolo calé sur la respiration, du souffle,
// et une réverbération longue pour donner la taille de la pièce.

export function createAudio(orbPos) {
  let ctx = null, bGain, bPan, shaperDry, shaperWet, master, filter, trem, voices = [], noiseGain, panner, wet, dry;
  let chord = { note: 55, intervals: [0, 7, 12, 19], transition: 8 };

  function impulse(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    return buf;
  }

  function start() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();

    master = ctx.createGain(); master.gain.value = 0;
    master.connect(ctx.destination);

    const verb = ctx.createConvolver(); verb.buffer = impulse(4.5);
    wet = ctx.createGain(); wet.gain.value = 0.55;
    dry = ctx.createGain(); dry.gain.value = 0.6;
    verb.connect(wet); wet.connect(master); dry.connect(master);

    panner = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1.5,
      positionX: orbPos.x, positionY: orbPos.y, positionZ: orbPos.z });
    panner.connect(dry); panner.connect(verb);

    trem = ctx.createGain(); trem.gain.value = 1;
    // saturation dosée par « secousse »
    shaperDry = ctx.createGain(); shaperWet = ctx.createGain(); shaperWet.gain.value = 0;
    const shaper = ctx.createWaveShaper(); const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 6) * 0.6; }
    shaper.curve = curve; shaper.oversample = '2x';
    trem.connect(shaperDry); trem.connect(shaper); shaper.connect(shaperWet);
    shaperDry.connect(panner); shaperWet.connect(panner);
    filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = 0.8; filter.frequency.value = 400;
    filter.connect(trem);

    for (let i = 0; i < 4; i++) {
      const g = ctx.createGain(); g.gain.value = 0.11 / (1 + i * 0.35); g.connect(filter);
      const oscs = [-5, 5].map((det, j) => {
        const o = ctx.createOscillator();
        o.type = j ? 'sawtooth' : 'triangle'; o.detune.value = det; o.connect(g); o.start();
        return o;
      });
      voices.push(oscs);
    }

    // souffle : bruit blanc filtré
    const nb = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.4;
    noiseGain = ctx.createGain(); noiseGain.gain.value = 0;
    ns.connect(bp); bp.connect(noiseGain); noiseGain.connect(verb); noiseGain.connect(dry); ns.start();

    // peur : une respiration grave, toujours derrière toi
    const bs = ctx.createBufferSource(); bs.buffer = nb; bs.loop = true;
    const blp = ctx.createBiquadFilter(); blp.type = 'lowpass'; blp.frequency.value = 420; blp.Q.value = 1.2;
    bGain = ctx.createGain(); bGain.gain.value = 0;
    bPan = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 0.6 });
    bs.connect(blp); blp.connect(bGain); bGain.connect(bPan); bPan.connect(dry); bPan.connect(verb); bs.start();

    setChord(chord.note, chord.intervals, 2);
  }

  function setChord(note, intervals, transition) {
    chord = { note, intervals, transition };
    if (!ctx) return;
    const tc = Math.max(0.2, transition / 3);
    voices.forEach((oscs, i) => {
      const f = note * Math.pow(2, intervals[i] / 12);
      oscs.forEach(o => o.frequency.setTargetAtTime(f, ctx.currentTime, tc));
    });
  }

  let last = 0;
  function update(p, breath, cam) {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now - last < 0.05) return; last = now;
    master.gain.setTargetAtTime(p.volume * 0.9, now, 0.6);
    filter.frequency.setTargetAtTime(150 + p.clarte * p.clarte * 4200, now, 0.4);
    trem.gain.setTargetAtTime(1 - 0.25 * (0.5 - 0.5 * breath), now, 0.08);
    noiseGain.gain.setTargetAtTime(p.souffle * 0.12 * (0.8 + 0.2 * breath), now, 0.3);
    const sx = p.secousse || 0;
    shaperWet.gain.setTargetAtTime(sx * 0.9, now, 0.3);
    shaperDry.gain.setTargetAtTime(1 - sx * 0.5, now, 0.3);
    // respiration derrière toi : inspiration lente, expiration plus longue
    const pr = p.presence || 0;
    const cyc = (now % 6.2) / 6.2;
    const env = cyc < 0.38 ? Math.sin(cyc / 0.38 * Math.PI) * 0.7 : cyc < 0.45 ? 0 : Math.sin((cyc - 0.45) / 0.55 * Math.PI);
    bGain.gain.setTargetAtTime(pr * 0.55 * env, now, 0.15);
    if (pr > 0.01) {
      cam.getWorldPosition(_v); _f.set(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(_q));
      bPan.positionX.value = _v.x - _f.x * 0.7; bPan.positionY.value = _v.y + 0.05; bPan.positionZ.value = _v.z - _f.z * 0.7;
    }
    if (sx > 0.05) voices.forEach(oscs => oscs.forEach((o, j) =>
      o.detune.setTargetAtTime((j ? 5 : -5) + (Math.random() - 0.5) * 60 * sx, now, 0.05)));

    const l = ctx.listener;
    const pos = cam.getWorldPosition(_v);
    const fwd = _f.set(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(_q));
    const up = _u.set(0, 1, 0).applyQuaternion(_q);
    if (l.positionX) {
      l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z;
      l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
      l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z;
    } else {
      l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
    }
  }

  function setOrb(p) {
    if (panner) panner.positionZ.value = p.z;
  }

  return { start, setChord, update, setOrb };
}

const _v = new Vector3(), _f = new Vector3(), _u = new Vector3(), _q = new Quaternion();
