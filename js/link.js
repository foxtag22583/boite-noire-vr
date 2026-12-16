// Lien en direct avec Claude.
// Claude écrit state.json dans le dépôt GitHub ; la page le relit toutes les quelques secondes.
// Source principale : l'API GitHub (à jour immédiatement après un commit).
// Repli : le state.json servi par GitHub Pages (30 à 60 s de retard), si l'API refuse.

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
  let lastText = null, timer = null, paused = false, fallbackUntil = 0, lastOk = 0;

  async function fetchState() {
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
        lastText = text;
        onState(JSON.parse(text));
      }
      onStatus(`Connecté (${via})`);
    } catch (e) {
      onStatus(Date.now() - lastOk > 20000 ? 'Hors ligne, nouvel essai…' : 'Connecté');
    }
    timer = setTimeout(tick, Date.now() < fallbackUntil ? 6000 : 3000);
  }

  return {
    start() { paused = false; clearTimeout(timer); tick(); },
    pause() { paused = true; clearTimeout(timer); },
  };
}
