// Lien en direct avec Claude.
// Claude écrit state.json dans le dépôt GitHub ; la page le relit toutes les quelques secondes.
// Source principale : raw.githubusercontent.com avec une adresse unique à chaque lecture
// (pas de cache, pas de limite de 60 lectures par heure).
// Replis : l'API GitHub, puis le state.json servi par GitHub Pages.

function repoFromLocation() {
  const q = new URLSearchParams(location.search).get('depot');
  if (q && /^[\w.-]+\/[\w.-]+$/.test(q)) return q;
  const m = location.hostname.match(/^([\w-]+)\.github\.io$/);
  if (m) {
    const first = location.pathname.split('/').filter(Boolean)[0];
    return `${m[1]}/${first || m[1] + '.github.io'}`;
  }
  return null;
}

export function createLink({ onState, onStatus }) {
  const repo = repoFromLocation();
  const api = repo && `https://api.github.com/repos/${repo}/contents/state.json?ref=main`;
  const raw = repo && `https://raw.githubusercontent.com/${repo}/main/state.json`;
  let rawFails = 0;
  let lastT = 0, lastText = null, timer = null, paused = false, fallbackUntil = 0, lastOk = 0;

  async function fetchState() {
    if (raw && rawFails < 3) {
      try {
        const r = await fetch(`${raw}?t=${Date.now()}${Math.random().toString(36).slice(2, 6)}`, { cache: 'no-store' });
        if (r.ok) { rawFails = 0; return { text: await r.text(), via: 'direct' }; }
        rawFails++;
      } catch (e) { rawFails++; }
      if (rawFails >= 3) setTimeout(() => { rawFails = 0; }, 5 * 60 * 1000);
    }
    const useApi = api && Date.now() > fallbackUntil;
    const url = useApi ? api : `state.json?t=${Date.now()}`;
    const res = await fetch(url, useApi
      ? { headers: { Accept: 'application/vnd.github.raw+json' }, cache: 'no-cache' }
      : { cache: 'no-store' });
    if (useApi && (res.status === 403 || res.status === 429)) {
      fallbackUntil = Date.now() + 10 * 60 * 1000;
      return fetchState();
    }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return { text: await res.text(), via: useApi ? 'direct' : 'relais lent' };
  }

  async function tick() {
    if (paused) return;
    try {
      const { text, via } = await fetchState();
      lastOk = Date.now();
      if (text !== lastText) {
        const st = JSON.parse(text);
        // certains serveurs de GitHub renvoient parfois une ancienne copie : on ignore tout état plus vieux
        const n = Number(st.t) || 0;
        if (n >= lastT) { lastT = n; lastText = text; onState(st); }
      }
      onStatus(`Connecté (${via})`);
    } catch (e) {
      onStatus(Date.now() - lastOk > 20000 ? 'Hors ligne, nouvel essai…' : 'Connecté');
    }
    timer = setTimeout(tick, rawFails < 3 ? 2000 : Date.now() < fallbackUntil ? 6000 : 3000);
  }

  // Servie par le Raspberry Pi : le Pi pousse chaque changement instantanément.
  function handle(text) {
    if (text === lastText) return;
    const st = JSON.parse(text);
    const n = Number(st.t) || 0;
    if (n >= lastT) { lastT = n; lastText = text; onState(st); }
  }
  if (!repo && 'EventSource' in window) {
    let es = null;
    return {
      start() {
        paused = false;
        es = new EventSource('events');
        es.onmessage = e => { if (!paused) { try { handle(e.data); } catch (err) {} } };
        es.onopen = () => onStatus('Connecté au Pi (instantané)');
        es.onerror = () => onStatus('Pi injoignable, nouvel essai…');
      },
      pause() { paused = true; es?.close(); },
    };
  }

  return {
    start() { paused = false; clearTimeout(timer); tick(); },
    pause() { paused = true; clearTimeout(timer); },
  };
}
