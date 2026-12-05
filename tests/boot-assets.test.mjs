import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BOOT_ASSETS, TREES_URL, NPC_URL, preloadBootAssets } from '../js/boot-assets.js';

test('boot assets exist and carry a cache version', () => {
  for (const href of BOOT_ASSETS) {
    const url = new URL(href);
    assert.ok(url.searchParams.get('v'), href);
    url.search = '';
    assert.ok(existsSync(fileURLToPath(url)), href);
  }
});

test('the loaders request exactly the preloaded URLs, so each file downloads once', () => {
  for (const [file, name] of [['authored-trees.js', 'TREES_URL'], ['npc3d.js', 'NPC_URL']]) {
    const source = readFileSync(new URL('../js/world/' + file, import.meta.url), 'utf8');
    assert.match(source, new RegExp(`import \\{[^}]*\\b${name}\\b[^}]*\\} from '\\.\\./boot-assets.js'`), file);
    assert.doesNotMatch(source, /botanical-trees\.glb\?|npc_pack\.glb\?/, file);
  }
});

test('preload links match a same-origin fetch', () => {
  const links = [], doc = { createElement: () => ({}), head: { append: (link) => links.push(link) } };
  preloadBootAssets(doc);
  assert.deepEqual(links.map((l) => [l.rel, l.as, l.crossOrigin, l.href]), [TREES_URL, NPC_URL].map((href) => ['preload', 'fetch', 'anonymous', href]));
});
