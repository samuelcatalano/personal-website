// The live clock on a thread of its own: building the city holds the page still for seconds at a time, and the clock must not stop with it.
// In: init, ready, words, size, step, go, grab, drag, drop, leave. Out: drawn, at (the stop on top), arrived, left, failed.
import { framing } from './clock.js';
import { createPainter, loadWorld } from './painter.js';
import { createTurning } from './turning.js';

let canvas, painter, turning, size, words, places, mode = 'loading', index = -1, gone = 0, still = false;
const say = (type, more) => postMessage({ type, ...more });
const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map((key) => [key, a[key] + (b[key] - a[key]) * k]));
function resize() { canvas.width = Math.round(size.w * size.ratio); canvas.height = Math.round(size.h * size.ratio); }
function frame(now) {
  requestAnimationFrame(frame);
  if (gone && now - gone > 1000) return; // the film covers it by now
  const at = turning.at(now);
  painter.draw({ ...at, time: still ? 3 : now / 1000, ratio: size.ratio, view: mix(framing('rest', size.w, size.h), framing('film', size.w, size.h), at.out) });
  if (at.index !== index) say('at', { index: index = at.index });
  if (at.mode !== mode) { mode = at.mode; if (mode === 'free') say('arrived'); if (mode === 'gone') { gone = now; say('left'); } }
}
async function init(data) {
  ({ canvas, size, words, places, still } = data); turning = createTurning(data);
  const face = new FontFace('Hammersmith One', `url(${data.font})`), [world] = await Promise.all([loadWorld(data.base), face.load()]);
  self.fonts.add(face); resize(); painter = createPainter(canvas, world); painter.print(words, places);
  canvas.addEventListener('webglcontextlost', () => say('failed', { why: 'context lost' }));
  requestAnimationFrame((now) => { frame(now); say('drawn'); });
}
onmessage = ({ data }) => {
  if (data.type === 'init') init(data).catch((error) => say('failed', { why: String(error?.message ?? error) }));
  else if (data.type === 'size') { size = data.size; if (painter) resize(); }
  else if (data.type === 'words') { words = data.words; painter?.print(words, places); }
  else turning[data.type](data.value);
};
