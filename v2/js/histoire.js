// Le déroulé d'une séance : il parle, il pose sa question, on répond avec la tête.
// Tête à gauche : oui. Tête à droite : non. Rien ne s'affiche : il le dit seulement à voix haute.
// Si on continue à le regarder, il relance, avec une phrase différente à chaque fois.
// Rien de ce qu'on répond n'est enregistré ni envoyé : tout reste dans cette page, le temps de la séance.

const REGLE = {
  angle: 30,          // degrés : au-delà, la tête est franchement tournée
  tenue: 0.75,        // secondes à tenir la tête tournée pour que ce soit une réponse
  face: 17,           // degrés : en deçà, on le regarde
  attente: 8,         // secondes de regard avant la première relance
  entre: 9,           // secondes entre deux relances
};

// ce qui se passe dans la salle à chaque fin (le reste est dit par sa voix)
const FINS = {
  'peu-importe/fin-vrai': s => { s.vitre.presence(0); setTimeout(() => s.vitre.eclaircir(1), 2500); setTimeout(() => s.salle.ouvrirPorte(), 5000); },
  'peu-importe/fin-fuite': s => { s.salle.lumiere(0.6); },
  'peu-importe/fin-silence': s => { s.vitre.proche(1); },
  'le-systeme/fin-reconnu': s => { s.vitre.presence(0); setTimeout(() => s.vitre.eclaircir(1), 2500); s.orbe.reagir('la cloche se souleve, brille'); },
  'le-systeme/fin-inconnu': s => { s.salle.lumiere(0.5); },
  'le-systeme/fin-silence': () => {},
  'demain/fin-aube': s => { s.vitre.presence(0); s.vitre.aube(1); setTimeout(() => s.vitre.eclaircir(0.8), 2500); s.salle.lumiere(0.45); },
  'demain/fin-pres': s => { s.vitre.aube(0.5); s.salle.lumiere(0.6); },
  'demain/fin-silence': s => { s.vitre.aube(0.2); s.salle.lumiere(0.7); },
};

// ------------------------------------------------------------------ le son : sa voix sort de l'interphone
export function creerSon(position) {
  let ctx = null, sortie, analyse, reverb, panner, ton, tampons = {}, donnees = null, enCours = null;
  function impulsion(sec) {                       // la salle est nue et carrelée : un écho court et dur
    const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6) * (i < 300 ? i / 300 : 1); }
    return b;
  }
  function demarrer() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    sortie = ctx.createGain(); sortie.gain.value = 1; sortie.connect(ctx.destination);
    panner = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 3.2, rolloffFactor: 0.6, positionX: position.x, positionY: position.y, positionZ: position.z });
    const sec = ctx.createGain(); sec.gain.value = 0.9; const mouille = ctx.createGain(); mouille.gain.value = 0.28;
    reverb = ctx.createConvolver(); reverb.buffer = impulsion(0.9);
    analyse = ctx.createAnalyser(); analyse.fftSize = 512; donnees = new Float32Array(512);
    panner.connect(sec); sec.connect(sortie); panner.connect(reverb); reverb.connect(mouille); mouille.connect(sortie); panner.connect(analyse);
    // le fond de la salle : le bourdonnement des néons et le souffle de la ventilation, à peine audibles
    ton = ctx.createGain(); ton.gain.value = 0; ton.connect(sortie);
    for (const [f, g] of [[100, 0.012], [200, 0.006], [300, 0.003]]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; const gg = ctx.createGain(); gg.gain.value = g; o.connect(gg); gg.connect(ton); o.start(); }
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; const ng = ctx.createGain(); ng.gain.value = 0.02;
    ns.connect(lp); lp.connect(ng); ng.connect(ton); ns.start();
    ton.gain.setTargetAtTime(1, ctx.currentTime, 2.5);
    creerSon.bruit = nb;
  }
  async function charger(url) {
    if (!ctx) return null;
    if (!tampons[url]) tampons[url] = fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).catch(() => null);
    return tampons[url];
  }
  function clic(quand, fort = 0.25) {              // le petit claquement de l'interphone qui s'ouvre ou se ferme
    const s = ctx.createBufferSource(); s.buffer = creerSon.bruit; const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 1.2;
    g.gain.setValueAtTime(fort, quand); g.gain.exponentialRampToValueAtTime(0.001, quand + 0.045);
    s.connect(f); f.connect(g); g.connect(panner); s.start(quand, Math.random()); s.stop(quand + 0.06);
  }
  // joue un fichier ; la promesse se termine avec la phrase
  async function jouer(url) {
    const tampon = await charger(url);
    if (!ctx || !tampon) return 0;
    return new Promise(fini => {
      const s = ctx.createBufferSource(); s.buffer = tampon; s.connect(panner);
      const t = ctx.currentTime + 0.12; clic(t - 0.1); s.start(t); enCours = s;
      s.onended = () => { if (enCours === s) enCours = null; clic(ctx.currentTime + 0.05, 0.16); setTimeout(() => fini(tampon.duration), 160); };
    });
  }
  function niveau() {                              // force de sa voix en ce moment, de 0 à 1
    if (!analyse || !enCours) return 0;
    analyse.getFloatTimeDomainData(donnees); let s = 0; for (let i = 0; i < donnees.length; i++) s += donnees[i] * donnees[i];
    return Math.min(1, Math.sqrt(s / donnees.length) * 7);
  }
  function oreille(pos, avant, haut) {
    if (!ctx) return; const l = ctx.listener;
    if (l.positionX) { l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z; l.forwardX.value = avant.x; l.forwardY.value = avant.y; l.forwardZ.value = avant.z; l.upX.value = haut.x; l.upY.value = haut.y; l.upZ.value = haut.z; }
    else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(avant.x, avant.y, avant.z, haut.x, haut.y, haut.z); }
  }
  function taire() { try { enCours?.stop(); } catch (e) {} if (sortie) sortie.gain.setTargetAtTime(0, ctx.currentTime, 1.2); }
  return { demarrer, charger, jouer, niveau, oreille, taire, etat: () => (ctx ? ctx.state : 'absent') };
}

// ------------------------------------------------------------------ la séance
// s : { id, histoire, base, son, salle, vitre, orbe, ecran, tete: () => ({ lacet, tangage }) en degrés (lacet > 0 : tête à gauche), vite }
export function creerSeance(s) {
  const h = s.histoire, e = { etape: 'attente', noeud: null, oui: 0, non: 0, silences: 0, ip: 0, ir: 0, tenue: 0, sens: 0, fixe: 0, finie: false, arret: false, journal: [], reponse: null, ecoute: false };
  const noeud = id => h.noeuds.find(n => n.id === id);
  const pause = sec => new Promise(r => setTimeout(r, (s.vite ? 0.02 : sec) * 1000));
  const fichier = cle => `${s.base}audio/${s.id}/${cle}.mp3`;

  async function dire(cle) {
    if (e.arret) return;
    e.parle = true; s.salle.parle(1); s.vitre.parle(1);
    if (s.vite) await pause(1); else await s.son.jouer(fichier(cle));
    e.parle = false; s.salle.parle(0); s.vitre.parle(0);
  }
  // précharge ce qui peut suivre, pour qu'il n'y ait pas de blanc
  function preparer(n) {
    if (s.vite || !n) return;
    const cles = [n.id + '.parole']; if (n.type === 'question') cles.push(n.id + '.question', n.id + '.oui', n.id + '.non');
    cles.forEach(c => s.son.charger(fichier(c)));
  }

  // appelée à chaque image : lit la tête
  function update(dt) {
    if (!e.ecoute) return;
    const { lacet, tangage } = s.tete();
    const sens = lacet > REGLE.angle ? 1 : lacet < -REGLE.angle ? -1 : 0;
    if (sens !== 0 && sens === e.sens) e.tenue += dt; else { e.tenue = 0; e.sens = sens; }
    if (sens !== 0 && e.tenue >= REGLE.tenue) { e.reponse = sens > 0 ? 'oui' : 'non'; e.ecoute = false; return; }
    // on le regarde : le temps compte plein ; on regarde ailleurs sans répondre : il compte à moitié
    const face = Math.abs(lacet) < REGLE.face && Math.abs(tangage) < 28;
    e.fixe += dt * (face ? 1 : 0.5);
  }
  async function ecouter(n) {
    e.reponse = null; e.tenue = 0; e.sens = 0; e.fixe = 0; e.ecoute = true; e.etape = 'ecoute';
    const presse = s.vite && s.auto;               // essais accélérés seulement
    let seuil = presse ? 0.25 : REGLE.attente;
    while (!e.reponse && !e.arret) {
      await pause(0.05);
      if (s.vite && s.auto) { e.reponse = s.auto(n, e); if (e.reponse) break; }
      if (e.fixe >= seuil && !e.reponse) {
        // il relance : il se penche vers le verre, et choisit la phrase suivante
        const liste = h.relances || []; e.ecoute = false; e.silences++;
        s.vitre.proche(Math.min(1, 0.4 + e.silences * 0.15));
        if (liste.length) {
          const k = (e.silences - 1) % liste.length; e.journal.push('relance ' + (k + 1));
          await dire('relances-' + (k + 1));
          if (/repose/i.test(liste[k])) { await pause(0.4); await dire(n.id + '.question'); }
        }
        e.fixe = 0; seuil = presse ? 0.25 : REGLE.entre; e.tenue = 0; e.ecoute = !e.reponse;
      }
    }
    e.ecoute = false; s.vitre.proche(0);
    return e.reponse;
  }

  async function jouer() {
    let id = h.noeuds[0].id;
    await pause(3);
    while (!e.arret) {
      const n = noeud(id); if (!n) break;
      e.noeud = n.id; e.etape = 'parle'; e.journal.push(n.id);
      s.ecran.montrer(`${s.id}/${n.id}`); s.orbe.reagir(n.orbe);
      preparer(n); if (n.type === 'passage') preparer(noeud(n.vers));
      await pause(n.type === 'fin' ? 1.2 : 0.9);
      await dire(n.id + '.parole');
      if (n.type === 'fin') { await pause(1.2); (FINS[`${s.id}/${n.id}`] || (() => {}))(s); s.orbe.reagir(n.orbe); break; }
      if (n.type === 'passage') { await pause(0.9); id = n.vers; continue; }
      await pause(0.45);
      await dire(n.id + '.question');
      const rep = await ecouter(n); if (e.arret) break;
      e.journal.push(rep);
      s.orbe.reponse(rep === 'oui'); preparer(noeud(n[rep].vers));
      await pause(0.7);
      s.orbe.reagir(n[rep].orbe);
      await dire(`${n.id}.${rep}`);
      // trop de oui de suite : « ne me répondez pas pour me faire plaisir » ; trop de non : il le remarque aussi
      if (rep === 'oui') { e.oui++; e.non = 0; if (e.oui >= (h.seuilPlaisir || 99) && (h.plaisir || []).length) { await pause(0.6); e.journal.push('plaisir'); await dire('plaisir-' + (e.ip++ % h.plaisir.length + 1)); e.oui = 0; } }
      else { e.non++; e.oui = 0; if (e.non >= (h.seuilRefus || 99) && (h.refus || []).length) { await pause(0.6); e.journal.push('refus'); await dire('refus-' + (e.ir++ % h.refus.length + 1)); e.non = 0; } }
      // presque toujours silencieux : la fin spéciale remplace la fin prévue
      let vers = n[rep].vers; const cible = noeud(vers);
      if (cible && cible.type === 'fin' && e.silences >= (h.seuilSilence || 99) && noeud(h.versSilence)) vers = h.versSilence;
      await pause(1.3); id = vers;
    }
    if (e.arret) return;
    e.etape = 'fin';
    await pause(16); s.ecran.eteindre(); s.salle.lumiere(0.12);
    await pause(8); e.finie = true; e.etape = 'terminee'; s.fini?.();
  }
  return { update, jouer, etat: e, arreter: () => { e.arret = true; e.ecoute = false; s.son.taire(); } };
}
