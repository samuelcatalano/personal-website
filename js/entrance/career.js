// What is written on the dial: the stops the clock can stand on, and every year and city, straight from the career itself.
import { i18n, stops } from '../content.js';
import { routePoints } from '../world/layout.js';

const X = routePoints(stops.length).map((p) => p.x), at = (id) => stops.findIndex((s) => s.id === id), middle = (a, b) => (X[a] + X[b]) / 2;
export const FIRST = 1, LAST = at('backLondon'); // from the first job to the current one, as indexes of `stops`
export const places = X.slice(FIRST, LAST + 1);
export function dialWords(lang) { // x: along the route. y: below the rim. size: of the type, all in the city's own metres
  const { cities } = i18n[lang].ui, words = [];
  for (let i = FIRST, j; i <= LAST; i = j + 1) { for (j = i; j < LAST && stops[j + 1].year === stops[i].year; j++); words.push({ text: String(stops[i].year), x: middle(i, j), y: -41.6, size: 8.6 }); }
  const spans = [[cities.sp, FIRST, at('move') - 1], [cities.ldn, at('move'), at('toGlasgow') - 1], [cities.gla, at('toGlasgow'), at('glasgow')], [cities.ldn, at('tribal'), stops.length - 1]];
  return [...words, ...spans.map(([text, a, b]) => ({ text, x: middle(a, b), y: -60, size: 17 }))];
}
