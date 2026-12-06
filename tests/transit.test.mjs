import test from 'node:test';
import assert from 'node:assert/strict';
import { stops, transitLine } from '../js/content.js';

test('the closing transit line follows where he lived, with the moves as interchanges', () => {
  for (const lang of ['en', 'pt']) {
    const line = transitLine(lang);
    assert.equal(line.length, stops.filter((s) => s.section === 'journey').length);
    assert.deepEqual(line.filter((s) => s.kind === 'interchange').map((s) => s.id), ['puc', 'move', 'toGlasgow', 'backLondon']);
    assert.ok(line.every((s) => s.year && (s.kind === 'interchange') === !!s.city), lang);
    assert.deepEqual(line.filter((s) => s.level === 1).map((s) => s.id), ['toGlasgow', 'glasgow', 'tribal']);
    assert.equal(line.filter((s) => s.kind === 'now').length, 1);
  }
  assert.equal(transitLine('pt').find((s) => s.id === 'backLondon').city, 'Londres');
});
