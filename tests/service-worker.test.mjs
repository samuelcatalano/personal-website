import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const response = (name) => ({ name, ok: true, clone() { return response(name); } });
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
};

function dispatch({ path, hit, fetch, put, open, match, mode = 'cors', setTimeout = () => {} }) {
  const listeners = {};
  const cache = { match: match ?? (async () => hit), put };
  const self = { location: { origin: 'https://example.com' }, addEventListener: (name, fn) => { listeners[name] = fn; } };
  runInNewContext(source, { self, caches: { open: open ?? (async () => cache) }, fetch, URL, Headers, Response, setTimeout, clearTimeout });
  const lifetime = [];
  let result;
  listeners.fetch({
    request: { url: `https://example.com/${path}`, method: 'GET', headers: new Headers(), mode },
    respondWith: (promise) => { result = promise; },
    waitUntil: (promise) => lifetime.push(promise),
  });
  return { result, lifetime };
}

test('a server error falls back to the cached response', async () => {
  const hit = response('cached');
  const event = dispatch({ path: 'app.js', hit, fetch: async () => ({ status: 503, ok: false }) });
  assert.equal(await event.result, hit);
});

test('an offline navigation can use the same page cached without a query', async () => {
  const hit = response('cached');
  const event = dispatch({
    path: '?nosw', mode: 'navigate',
    match: async request => String(request.url ?? request) === 'https://example.com/' ? hit : undefined,
    fetch: async () => { throw new Error('offline'); },
  });
  assert.equal(await event.result, hit);
});

test('a slow uncached navigation waits for its original request', async () => {
  const fresh = response('fresh'), network = deferred();
  let calls = 0;
  const event = dispatch({
    path: '', mode: 'navigate', fetch: () => { calls++; return network.promise; },
    put: async () => {}, setTimeout: callback => callback(),
  });
  await new Promise(setImmediate);
  assert.equal(calls, 1);
  network.resolve(fresh);
  assert.equal(await event.result, fresh);
});

test('cached asset returns immediately and keeps the event alive through the cache write', async () => {
  const write = deferred();
  const old = response('cached');
  const event = dispatch({ path: 'asset.glb', hit: old, fetch: async () => response('fresh'), put: () => write.promise });
  assert.equal(await event.result, old);
  assert.equal(event.lifetime.length, 1);
  let finished = false;
  const lifetime = Promise.all(event.lifetime).then(() => { finished = true; });
  await new Promise(setImmediate);
  assert.equal(finished, false);
  write.resolve();
  await lifetime;
});

test('network failure keeps the cached fallback for assets and code', async () => {
  for (const path of ['asset.glb', 'app.js']) {
    const old = response('cached');
    const event = dispatch({ path, hit: old, fetch: async () => { throw new Error('offline'); }, put: async () => {} });
    assert.equal(await event.result, old);
    await Promise.all(event.lifetime);
  }
});

test('a slow page falls back to cache after four seconds', async () => {
  const old = response('cached');
  let timeout;
  const event = dispatch({
    path: '', mode: 'navigate', hit: old, fetch: () => new Promise(() => {}), put: async () => {},
    setTimeout: (callback, ms) => { timeout = ms; callback(); },
  });
  assert.equal(await event.result, old);
  assert.equal(timeout, 4000);
});

test('a slow module waits for the network, so one visit never mixes old and new code', async () => {
  const old = response('cached'), fresh = response('fresh'), network = deferred();
  const event = dispatch({ path: 'js/world/mood.js', hit: old, fetch: () => network.promise, put: async () => {}, setTimeout: callback => callback() });
  await new Promise(setImmediate);
  network.resolve(fresh);
  assert.equal(await event.result, fresh);
});

test('cache write failures do not break successful asset or code responses', async () => {
  for (const path of ['asset.glb', 'app.js']) {
    const fresh = response('fresh');
    const event = dispatch({ path, fetch: async () => fresh, put: async () => { throw new Error('quota'); } });
    assert.equal(await event.result, fresh);
    await Promise.all(event.lifetime);
    await new Promise(setImmediate);
  }
});

test('network-first response waits for its cache write', async () => {
  const write = deferred();
  const fresh = response('fresh');
  const event = dispatch({ path: 'app.js', fetch: async () => fresh, put: () => write.promise });
  let finished = false;
  const result = event.result.then((value) => { finished = true; return value; });
  await new Promise(setImmediate);
  assert.equal(finished, false);
  write.resolve();
  assert.equal(await result, fresh);
});

test('cache open and read failures preserve successful network responses', async () => {
  for (const operation of ['open', 'match']) for (const path of ['asset.glb', 'app.js']) {
    const fresh = response('fresh');
    const event = dispatch({ path, fetch: async () => fresh, put: async () => {}, [operation]: async () => { throw new Error('cache unavailable'); } });
    assert.equal(await event.result, fresh);
    await Promise.all(event.lifetime);
  }
});

test('a server without Cache-Control gets one, so a reload does not reuse edited modules from memory', async () => {
  const serve = async (headers) => {
    const file = new Response('export {}', { headers: { 'Content-Type': 'text/javascript', 'Last-Modified': 'Mon, 28 Dec 2026 09:00:00 GMT', ...headers } });
    Object.defineProperty(file, 'type', { value: 'basic' });
    let stored;
    const event = dispatch({ path: 'js/world/scene.js', fetch: async () => file, put: async (_, res) => { stored = res; } });
    return { file, stored: () => stored, result: await event.result };
  };
  const local = await serve({}); // python3 -m http.server
  assert.equal(local.result.headers.get('Cache-Control'), 'no-cache');
  assert.equal(local.result.headers.get('Content-Type'), 'text/javascript');
  assert.equal(local.stored().headers.get('Cache-Control'), 'no-cache');
  assert.equal(await local.result.text(), 'export {}');
  const pages = await serve({ 'Cache-Control': 'max-age=600' }); // GitHub Pages: the answer itself, which keeps the browser's compiled copy
  assert.equal(pages.result, pages.file);
});
