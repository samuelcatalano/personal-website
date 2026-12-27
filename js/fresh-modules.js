// One visit must not run old modules beside new ones. The service worker checks every file with the server, but a forced reload (Cmd+Shift+R)
// skips it, and the browser then takes the city's modules from its own cache whatever their age: after a deploy a changed file meets an old
// neighbour and the city cannot be built. When that happens, bring the cache up to date and load the page once more.
const TRIED = 'city-refreshed';
// Did any file that ran differ from the server's? force-cache answers with the copy the page used; no-cache then checks it and updates the cache.
async function outdated(urls, get) {
  const read = async (url, cache) => (await get(url, { cache, signal: AbortSignal.timeout(5000) })).text();
  const changed = await Promise.all(urls.map(async (url) => { const ran = await read(url, 'force-cache'); return ran !== await read(url, 'no-cache'); }));
  return changed.some(Boolean);
}
// storage: per tab, remembers the attempt so a city that keeps failing never becomes a reload loop
export function createRefresher({ storage, reload, loaded, get = (...args) => fetch(...args) }) {
  let attempt = null;
  const run = async () => {
    try { // offline, a slow server or blocked storage: leave the page as it is
      if (storage.getItem(TRIED) || !(await outdated(loaded(), get))) return false;
      storage.setItem(TRIED, '1');
    } catch { return false; }
    reload();
    return true;
  };
  return {
    recover() { return attempt ??= run(); }, // resolves true when the page is reloading
    settled() { attempt = null; try { storage.removeItem(TRIED); } catch { /* storage blocked */ } },
  };
}
