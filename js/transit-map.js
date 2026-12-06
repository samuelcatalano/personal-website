// The closing transit diagram: at the last stop the drive just taken is drawn as one schematic line, top to bottom,
// on a card in the column right of Wembley's arch (the closing shot keeps its sky, arch and bus clear). Brazil in green,
// the UK in red, the move abroad dashed, Glasgow a branch to the side. Decoration only (aria-hidden): the panel holds
// the same facts. The line draws itself in through stroke-dashoffset (pathLength 1), set in CSS.
import { transitLine } from './content.js';

const W = 220, H = 520, PAD = 14, X = [16, 44], RUN = 28, LABEL = 66; // viewBox size, end margin, track x per level, 45° run, label column

// The line's geometry in viewBox units: the stations and the three tracks as SVG path data. The closing SVG and the
// ticket PNG (postcard.js, through Path2D) both draw from it.
export function transitGeometry(lang) {
  const line = transitLine(lang), step = (H - 2 * PAD) / (line.length - 1);
  const pts = line.map((s, i) => ({ ...s, x: X[s.level], y: PAD + i * step }));
  // Beck-style track: straight runs joined by 45° diagonals that end at the next station
  const track = (a, b) => (a.x === b.x ? `L${b.x} ${b.y}` : `L${a.x} ${b.y - RUN}L${b.x} ${b.y}`);
  const split = pts.findIndex((p) => p.country === 'UK'), br = pts.slice(0, split), uk = pts.slice(split);
  const path = (ps) => `M${ps[0].x} ${ps[0].y}` + ps.slice(1).map((p, i) => track(ps[i], p)).join('');
  return { w: W, h: H, label: LABEL, pts, br: path(br), uk: path(uk), gap: `M${br.at(-1).x} ${br.at(-1).y}L${uk[0].x} ${uk[0].y}` };
}

export function createTransitMap(root) {
  let lang = null;
  const render = (next) => {
    if (next === lang) return;
    lang = next;
    const g = transitGeometry(lang);
    const stations = g.pts.map((p, i) => {
      const mark = p.kind === 'station'
        ? `<path class="tick" d="M${p.x} ${p.y}h9"/>`
        : `<circle class="${p.kind}" cx="${p.x}" cy="${p.y}" r="${p.kind === 'now' ? 8 : 7}"/>`;
      const city = p.city ? ` <tspan class="city">${p.city}</tspan>` : '';
      return `<g class="st ${p.country.toLowerCase()}" style="--i:${i}">${mark}<text x="${LABEL}" y="${p.y}"><tspan class="yr">${p.year}</tspan>${city}</text></g>`;
    }).join('');
    root.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="presentation">
      <path class="track br" pathLength="1" d="${g.br}"/>
      <path class="track gap" d="${g.gap}"/>
      <path class="track uk" pathLength="1" d="${g.uk}"/>${stations}</svg>`;
  };
  return {
    show(on, nextLang) {
      if (on) render(nextLang);
      root.classList.toggle('on', on);
    },
  };
}
