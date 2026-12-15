import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stops, stack, stackGroups, toolStops, toolSpan, i18n } from '../js/content.js';

test('toolSpan: first year and stop count come from the stops that mention the tool', () => {
  for (const g of stackGroups) for (const tool of g.items) {
    const ids = toolStops[tool], span = toolSpan(tool);
    if (!ids.length) { assert.equal(span, null, tool); continue; }
    const years = ids.map(id => +stops.find(s => s.id === id).year);
    assert.deepEqual(span, { since: Math.min(...years), count: ids.length }, tool);
  }
});
test('a tool links to every stop whose copy names it, with no exception kept by hand', () => {
  for (const tool of stack) {
    const named = stops.filter(s => s.section === 'journey' && `${i18n.en.stops[s.id].role} ${i18n.en.stops[s.id].body}`.includes(tool)).map(s => s.id);
    assert.deepEqual(toolStops[tool], named, tool);
  }
  assert.deepEqual(toolStops['AWS Lambda'], ['xdesign']);
});
test('a tool carries no version: its ticket says since when, and "Java 17 · since 2011" is wrong', () => {
  for (const tool of stack) assert.doesNotMatch(tool, /\d/, tool);
});
test('toolSpan: a tool the copy never names has no ticket', () => {
  assert.equal(toolSpan('JUnit · Mockito'), null);
  assert.equal(toolSpan('not a tool'), null);
});
test('ticket labels use their placeholders in both languages', () => {
  for (const lang of ['en', 'pt']) {
    const u = i18n[lang].ui;
    assert.match(u.ticketSince, /\{year\}/, lang);
    assert.match(u.ticketStops, /\{n\}/, lang);
  }
});
// Night lines are lightened in the stylesheet; both cards are 92% opaque, so a black and a white scene behind them are the two worst cases.
test('every stack line reads at 3:1 or more on the day and the night card', () => {
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  const keep = Number(css.match(/body\.theme-night \.line[^{]*\{[^}]*color-mix\(in srgb, var\(--c\) (\d+)%, #fff\)/)?.[1] ?? 100) / 100;
  const rgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, k) => a.map((v, i) => v * k + b[i] * (1 - k));
  const lum = (c) => c.map(v => v / 255).map(v => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  for (const [theme, card, k] of [['day', [248, 246, 241], 1], ['night', [35, 39, 42], keep]]) for (const g of stackGroups) for (const scene of [0, 255]) {
    const got = ratio(mix(rgb(g.color), [255, 255, 255], k), mix(card, [scene, scene, scene], .92));
    assert.ok(got >= 3, `${g.id}, ${theme}: ${got.toFixed(2)}:1`);
  }
});
