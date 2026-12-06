import test from 'node:test';
import assert from 'node:assert/strict';
import { stops, boardFor } from '../js/content.js';

const at = (id, lang = 'en') => boardFor(stops.find((s) => s.id === id), lang);

test('the hero bus board reads every stop in both languages and fits the sign', () => {
  for (const lang of ['en', 'pt']) for (const s of stops) {
    const [num, text] = boardFor(s, lang);
    assert.ok(num.length <= 3 && text && text.length <= 14, `${lang} ${s.id}: ${num} ${text}`);
  }
  assert.deepEqual(at('tribal'), ['24', 'Tribal']);
  assert.deepEqual(at('move', 'pt'), ['19', 'Londres']);
  assert.deepEqual(at('contact'), ['', 'NOW']);
});
