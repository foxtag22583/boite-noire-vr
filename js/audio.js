import { Vector3, Quaternion } from 'three';

// Nappe sonore générée en direct : un accord tenu qui sort de l'orbe (son spatialisé),
// un filtre pour la clarté, un léger trémolo calé sur la respiration, du souffle,
// et une réverbération longue pour donner la taille de la pièce.

export function createAudio(orbPos) {
  let ctx = null, verbNode, noiseBuf, seaGain, seaNodes = [], bGain, bPan, shaperDry, shaperWet, master, filter, trem, voices = [], noiseGain, panner, wet, dry;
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
    verbNode = verb;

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
    noiseBuf = nb;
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

    // plage : le bruit des petites vagues, seul. Il ne passe ni par la nappe ni par le volume général.
    seaGain = ctx.createGain(); seaGain.gain.value = 0; seaGain.connect(ctx.destination);
    const shp = ctx.createBiquadFilter(); shp.type = 'highpass'; shp.frequency.value = 110; shp.connect(seaGain);
    seaNodes = [-1, 1].map((side, j) => {
      const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.3;
      const g = ctx.createGain(); g.gain.value = 0;
      const pan = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 9,
        positionX: side * 6, positionY: 0, positionZ: -8 });
      src.connect(lp); lp.connect(g); g.connect(pan); pan.connect(shp); src.start(0, j * 1.3);
      return { lp, g };
    });
    // le fond : la mer plus loin, un souffle grave et continu
    const far = ctx.createBufferSource(); far.buffer = nb; far.loop = true;
    const flp = ctx.createBiquadFilter(); flp.type = 'lowpass'; flp.frequency.value = 360; flp.Q.value = 0.2;
    const fg = ctx.createGain(); fg.gain.value = 0.3;
    const fpan = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 30, positionX: 0, positionY: 0, positionZ: -30 });
    far.connect(flp); flp.connect(fg); fg.connect(fpan); fpan.connect(shp); far.start(0, 0.7);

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
  function update(p, breath, cam, sea) {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now - last < 0.05) return; last = now;
    master.gain.setTargetAtTime(p.volume * 0.9, now, 0.6);
    filter.frequency.setTargetAtTime(150 + p.clarte * p.clarte * 4200, now, 0.4);
    trem.gain.setTargetAtTime(1 - 0.25 * (0.5 - 0.5 * breath), now, 0.08);
    noiseGain.gain.setTargetAtTime(p.souffle * 0.12 * (0.8 + 0.2 * breath), now, 0.3);
    // vagues : u = 0 quand la vague s'étale sur le sable
    const sk = sea?.k || 0;
    seaGain.gain.setTargetAtTime(sk * 0.6, now, 0.5);
    if (sk > 0.01) seaNodes.forEach((s, j) => {
      const u = (sea.u + (j ? 0.035 : 0)) % 1;       // elle touche un côté un peu avant l'autre
      let g, f;
      if (u < 0.06) { const x = u / 0.06; g = 0.45 + 0.55 * x; f = 1400 + 2600 * x; }                              // elle déferle
      else if (u < 0.2) { const x = (u - 0.06) / 0.14; g = 1 - 0.35 * x; f = 4000 + 1500 * x; }                     // la nappe court sur le sable
      else if (u < 0.55) { const x = (u - 0.2) / 0.35; g = 0.58 * Math.pow(1 - x, 1.5) + 0.07; f = 5500 - 4800 * x; } // elle se retire en pétillant
      else if (u < 0.82) { g = 0.07; f = 700; }                                                                   // presque le silence
      else { const x = (u - 0.82) / 0.18; g = 0.07 + 0.38 * x * x; f = 700 + 700 * x; }                             // la suivante se lève
      s.g.gain.setTargetAtTime(g * sea.amp, now, 0.09);
      s.lp.frequency.setTargetAtTime(f, now, 0.12);
    });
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

  // Rire d'enfant du petit monstre de la forêt : quelques « hi » aigus qui redescendent,
  // entendus à l'endroit où il vient de se recacher. Il ne dépend pas du volume de la nappe.
  function laugh(pos) {
    if (!ctx || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + 0.06;
    const out = ctx.createGain(); out.gain.value = 1.5;
    const pan = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 4, rolloffFactor: 0.7,
      positionX: pos.x, positionY: pos.y, positionZ: pos.z });
    const echo = ctx.createGain(); echo.gain.value = 0.35;
    out.connect(pan); pan.connect(ctx.destination); pan.connect(echo); echo.connect(verbNode);
    // la voix : une onde riche, passée dans les résonances d'une petite bouche (« hi-hi », « hé-hé »)
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    const vib = ctx.createOscillator(); vib.frequency.value = 6 + Math.random() * 2.5;
    const vg = ctx.createGain(); vg.gain.value = 10; vib.connect(vg); vg.connect(osc.frequency);
    const voice = ctx.createGain(); voice.gain.value = 0; osc.connect(voice);
    const body = ctx.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 1250; body.Q.value = 0.7;
    const bg = ctx.createGain(); bg.gain.value = 0.55; voice.connect(body); body.connect(bg); bg.connect(out);
    for (const [f, q, g] of [[2750, 8, 0.5], [3900, 9, 0.22]]) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * (0.95 + Math.random() * 0.1); bp.Q.value = q;
      const gg = ctx.createGain(); gg.gain.value = g; voice.connect(bp); bp.connect(gg); gg.connect(out);
    }
    // le souffle du « h » avant chaque éclat
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 3300; hp.Q.value = 0.8;
    const br = ctx.createGain(); br.gain.value = 0; src.connect(hp); hp.connect(br); br.connect(out);
    const n = 5 + Math.floor(Math.random() * 3), f0 = 620 + Math.random() * 130;
    let t = t0;
    for (let i = 0; i < n; i++) {
      const dur = 0.08 + 0.025 * Math.random(), gap = 0.07 + 0.035 * i / n + 0.02 * Math.random();
      const f = f0 * (1 - 0.3 * i / n) * (i === 1 ? 1.09 : 1), a = 0.9 * (1 - 0.55 * i / n);
      osc.frequency.setValueAtTime(f * 1.07, t); osc.frequency.exponentialRampToValueAtTime(f * 0.9, t + dur);
      voice.gain.setValueAtTime(0.0001, t); voice.gain.linearRampToValueAtTime(a, t + 0.018);
      voice.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.035);
      br.gain.setValueAtTime(0.0001, t - 0.03); br.gain.linearRampToValueAtTime(0.22 * a, t - 0.004);
      br.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);
      t += dur + gap;
    }
    osc.start(t0 - 0.03); vib.start(t0 - 0.03); src.start(t0 - 0.04, Math.random() * 2);
    osc.stop(t + 0.4); vib.stop(t + 0.4); src.stop(t + 0.4);
    osc.onended = () => { out.disconnect(); pan.disconnect(); echo.disconnect(); };
  }

  return { start, setChord, update, setOrb, laugh, state: () => (ctx ? ctx.state : 'absent') };
}

const _v = new Vector3(), _f = new Vector3(), _u = new Vector3(), _q = new Quaternion();
