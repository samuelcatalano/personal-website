import test from 'node:test';
import assert from 'node:assert/strict';
import { stops, transitLine } from '../js/content.js';
import { transitGeometry } from '../js/transit-map.js';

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

test('the closing SVG and the ticket PNG draw the same transit geometry', () => {
  const g = transitGeometry('en'), line = transitLine('en'), firstUk = g.pts.find((p) => p.country === 'UK');
  assert.deepEqual(g.pts.map((p) => p.id), line.map((s) => s.id));
  assert.ok(g.pts.every((p, i) => p.x >= 0 && p.x <= g.w && p.y >= 0 && p.y <= g.h && (i === 0 || p.y > g.pts[i - 1].y)), 'top to bottom, inside the box');
  assert.equal(new Set(g.pts.filter((p) => p.level === 1).map((p) => p.x)).size, 1, 'the Glasgow branch is one column');
  assert.notEqual(g.pts.find((p) => p.level === 1).x, g.pts[0].x);
  assert.ok(g.br.startsWith(`M${g.pts[0].x} ${g.pts[0].y}`) && g.uk.startsWith(`M${firstUk.x} ${firstUk.y}`));
  assert.match(g.gap, /^M[\d.]+ [\d.]+L[\d.]+ [\d.]+$/);
});
