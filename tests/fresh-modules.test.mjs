import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRefresher } from '../js/fresh-modules.js';

// The browser's cache against the server, as fetch sees them: force-cache answers with the copy that ran, no-cache asks the server.
const net = (cached, server) => async (url, { cache }) => {
  const body = cache === 'force-cache' ? cached[url] ?? server[url] : server[url];
  if (body === undefined) throw new TypeError('offline');
  return { ok: true, text: async () => body };
};
const make = (cached, server, store = new Map()) => {
  let reloads = 0;
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const refresher = createRefresher({ storage, reload: () => reloads++, loaded: () => ['a.js', 'b.js'], get: net(cached, server) });
  return { refresher, store, get reloads() { return reloads; } };
};

test('an old module beside new ones reloads the page, once', async () => {
  const t = make({ 'a.js': 'old' }, { 'a.js': 'new', 'b.js': 'same' });
  assert.equal(await t.refresher.recover(), true); assert.equal(t.reloads, 1);
  const again = make({ 'a.js': 'old' }, { 'a.js': 'new', 'b.js': 'same' }, t.store); // the reloaded page fails too
  assert.equal(await again.refresher.recover(), false); assert.equal(again.reloads, 0, 'never a reload loop');
});
test('a failure with every file up to date is a real failure: no reload', async () => {
  const t = make({}, { 'a.js': 'x', 'b.js': 'y' });
  assert.equal(await t.refresher.recover(), false); assert.equal(t.reloads, 0);
});
test('offline, or without storage to remember the attempt, it leaves the page alone', async () => {
  assert.equal(await make({ 'a.js': 'old' }, {}).refresher.recover(), false);
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() {}, removeItem() {} };
  assert.equal(await createRefresher({ storage: blocked, reload: () => assert.fail('would loop'), loaded: () => ['a.js'], get: net({ 'a.js': 'old' }, { 'a.js': 'new' }) }).recover(), false);
});
test('once the city has loaded, a later update can be recovered from again', async () => {
  const t = make({ 'a.js': 'old' }, { 'a.js': 'new', 'b.js': 'same' });
  await t.refresher.recover(); t.refresher.settled();
  assert.equal(await t.refresher.recover(), true);
});
