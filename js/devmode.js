// Developer view (key D, or the button in Credits): live telemetry of the 3D city in a card of the site's own, following
// day and night through the theme tokens. Desktop only; main.js loads it on first use. Every value is measured on this device
// while the card is open: world.stats() is read four times a second.
import { i18n } from './content.js';

const BUDGET = 1000 / 60; // ms: the 60 fps frame budget
// Frame-time summary over recent raw frame intervals (ms, oldest first). Idle when nothing has been drawn for a while:
// reduced motion draws on demand, a hidden tab draws nothing.
export function frameStats(ms, sinceLast = 0) {
  if (!ms.length || sinceLast > 600) return { fps: 0, p50: 0, p95: 0, status: 'idle' };
  let sum = 0, n = 0;
  for (let i = ms.length - 1; i >= 0 && sum < 999.9; i--) { sum += ms[i]; n++; } // about the last second
  const s = [...ms].sort((a, b) => a - b), q = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))], p95 = q(0.95);
  return { fps: Math.round((n * 1000) / sum), p50: q(0.5), p95, status: p95 <= BUDGET * 1.1 ? 'smooth' : p95 <= BUDGET * 2.1 ? 'steady' : 'heavy' };
}
// "ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Pro, Unspecified Version)" -> "Apple M3 Pro"
export function gpuLabel(s = '') {
  const m = s.match(/^ANGLE \([^,]*,\s*([^,]+)/);
  return (m ? m[1] : s).replace(/^ANGLE \w+ Renderer:\s*/, '').replace(/\s*\(0x[0-9a-f]+\).*$|\s+Direct3D.*$/i, '').trim();
}

const H = 50; // the graph's height in ms: slower frames clip at the top
const lang = () => (document.documentElement.lang.startsWith('pt') ? 'pt' : 'en');
const locale = (l) => (l === 'pt' ? 'pt-BR' : 'en-GB');
const mark = (name) => performance.getEntriesByName(name)[0]?.startTime; // set by main.js when the city is ready and settled
let root = null, timer = 0, world = null, shown = null;

// ponytail: innerHTML from static content.js only; measured values go in through textContent
const skeleton = (t) => `<header class="dev-head"><h2 id="dev-title">${t.title}</h2><span class="ticket-blind">${t.live}</span>
    <button type="button" class="dev-close" data-dev-close aria-label="${t.close}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
  <dl class="dev-grid">${['fps', 'frame', 'calls', 'tris', 'renderer', 'status'].map((k) => `<div><dt>${t[k]}</dt><dd data-k="${k}">–</dd></div>`).join('')}</dl>
  <svg class="dev-spark" viewBox="0 0 240 ${H}" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="240" y1="${H - BUDGET}" y2="${H - BUDGET}"/><polyline data-k="spark" points=""/></svg>
  <p class="dev-axis"><span>${t.graph}</span><span>${t.budget}</span></p>
  <ul class="dev-rows">${Object.entries(t.rows).map(([k, label]) => `<li><span>${label}</span><b data-k="${k}">–</b></li>`).join('')}</ul>
  <p class="dev-hint">${t.hint}</p>`;

function tick() {
  const l = lang(), t = i18n[l].ui.dev, nf = new Intl.NumberFormat(locale(l));
  if (shown !== l) { root.innerHTML = skeleton(t); shown = l; } // the language switch rebuilds the labels
  const s = world.stats(), f = frameStats(s.ms, s.sinceLast), idle = f.status === 'idle';
  const set = (k, v, cls = '') => { const el = root.querySelector(`[data-k="${k}"]`); el.textContent = v; el.className = cls; };
  const secs = (ms) => (ms === undefined ? '–' : `${new Intl.NumberFormat(locale(l), { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(ms / 1000)} s`);
  set('fps', idle ? '–' : nf.format(f.fps));
  set('frame', idle ? '–' : `${new Intl.NumberFormat(locale(l), { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(f.p50)} ms`);
  set('calls', nf.format(s.calls));
  set('tris', new Intl.NumberFormat(l === 'pt' ? 'pt-BR' : 'en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(s.triangles)); // 8.07M, 8,07 mi
  set('renderer', 'WebGL 2');
  set('status', t.state[f.status], f.status);
  root.querySelector('[data-k="spark"]').setAttribute('points', s.ms.map((v, i) => `${((i * 240) / Math.max(1, s.ms.length - 1)).toFixed(1)},${(H - Math.min(v, H)).toFixed(1)}`).join(' '));
  set('streaming', s.streaming ? t.building : t.idle, s.streaming ? 'busy' : '');
  set('chunks', t.chunksValue.replace('{near}', nf.format(s.near)).replace('{total}', nf.format(s.chunks)));
  set('detailed', nf.format(s.detailed));
  set('lods', nf.format(s.lods));
  set('shaders', nf.format(s.programs));
  set('buffers', `${nf.format(s.geometries)} · ${nf.format(s.textures)}`);
  set('gpu', gpuLabel(s.gpu) || '–');
  set('resolution', `${s.size[0]} × ${s.size[1]} · ${new Intl.NumberFormat(locale(l), { maximumFractionDigits: 2 }).format(s.ratio)}×`);
  set('ready', secs(mark('world-ready')));
  set('settled', secs(mark('world-settled')));
}

export function close() {
  clearInterval(timer); world?.setStats(false); root?.remove();
  root = null; shown = null; document.body.classList.remove('dev-on');
}
export function toggle(w) {
  if (root) { close(); return; }
  world = w; w.setStats(true);
  root = Object.assign(document.createElement('section'), { id: 'dev', className: 'dev' });
  root.setAttribute('aria-labelledby', 'dev-title');
  root.addEventListener('click', (e) => { if (e.target.closest('[data-dev-close]')) close(); });
  document.body.append(root); document.body.classList.add('dev-on');
  root.innerHTML = skeleton(i18n[lang()].ui.dev); shown = lang(); // values fill in on the first tick, once a few frames are in
  timer = setInterval(tick, 250);
}
