import { FRAME, REACH, slideAt, smooth, viewAt } from './opening-path.js';
import { createRelief } from './opening-terrain.js';

const { width, height } = FRAME;
const LABELS = [{ city: 'sp', dx: 15, dy: 11 }, { city: 'ldn', dx: 22, dy: 9 }, { city: 'gla', dx: -14, dy: -11 }];
const typography = [
  { font: '450 54px Newsreader', tracking: '-.7px', below: 0, color: [54, 56, 46], delay: 0 },
  { font: 'italic 450 70px Newsreader', tracking: '-1.1px', below: 63, color: [43, 56, 47], delay: 0.1 },
];
const breathe = () => new Promise((resolve) => setTimeout(resolve, 30)); // long enough for a frame, and for the GPU to take what it was given

async function resource(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Opening map unavailable');
  return response;
}
const plate = async (url, signal) => createImageBitmap(await (await resource(url, signal)).blob(), { imageOrientation: 'flipY' });

function title(ctx, lines, t, { titleIn, titleOut, titleAt }, shown) {
  const entrance = smooth((t - titleIn) / 0.51), departure = smooth((t - titleOut) / 0.34);
  if (entrance === 0 || departure === 1) return;
  ctx.save();
  const widest = Math.max(...lines.map((line, i) => { ctx.font = typography[i].font; ctx.letterSpacing = typography[i].tracking; return ctx.measureText(line).width; }));
  const margin = (width - shown) / 2 + 44, left = Math.max(margin, Math.min(titleAt[0], width - margin - widest));
  const top = titleAt[1] - Math.max(0, left - titleAt[0]) * 1.2; // pushed in by a narrow window, it also goes up, clear of Scotland
  ctx.globalAlpha = entrance * (1 - departure);
  const shade = ctx.createRadialGradient(left + 182, top + 62, 235, left + 182, top + 62, 760);
  shade.addColorStop(0, 'rgba(32,49,47,0)');
  shade.addColorStop(1, 'rgba(32,49,47,.21)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(left - 374, top - 155); // the light behind the words
  ctx.scale(1, 0.74);
  const light = ctx.createRadialGradient(542, 224, 36, 542, 224, 239);
  light.addColorStop(0, 'rgba(255,250,234,.48)');
  light.addColorStop(0.55, 'rgba(251,248,236,.34)');
  light.addColorStop(1, 'rgba(251,248,236,0)');
  ctx.fillStyle = light;
  ctx.fillRect(245, -20, 605, 525);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((line, i) => {
    const style = typography[i], reveal = smooth((t - titleIn - style.delay) / (0.51 - style.delay));
    if (!reveal) return;
    ctx.font = style.font;
    ctx.letterSpacing = style.tracking;
    const x = left + 6 * (1 - reveal), edge = x + reveal * (ctx.measureText(line).width + 82);
    const matte = ctx.createLinearGradient(edge - 66, 0, edge, 0);
    matte.addColorStop(0, 'rgba(' + style.color + ',1)');
    matte.addColorStop(1, 'rgba(' + style.color + ',0)');
    ctx.fillStyle = matte;
    ctx.globalAlpha = (0.56 + 0.44 * reveal) * (1 - departure);
    ctx.fillText(line, x, top + style.below + 8 * (1 - reveal) - 6 * departure);
  });
  ctx.restore();
}

// Loads and builds the whole film off screen, so its first frame is ready when the visitor boards.
export async function buildFilm(signal) {
  const [atlas, isles, buffer] = await Promise.all([
    plate('./assets/opening/atlas.webp?v=4', signal),
    plate('./assets/opening/isles.webp', signal),
    resource('./assets/opening/elevation.bin', signal).then((response) => response.arrayBuffer()),
    document.fonts.load('450 54px Newsreader'),
    document.fonts.load('italic 450 70px Newsreader'),
    document.fonts.load('500 64px Inter'),
  ]);
  if (buffer.byteLength !== 421 * 321 * 2) throw new Error('Incomplete elevation grid');
  const overlay = document.createElement('canvas'), ctx = overlay.getContext('2d');
  if (!ctx) throw new Error('Opening captions unavailable');
  signal.throwIfAborted();
  // The frame covers the window at 16:10 (css/cinema.css); both canvases use the screen's own pixels, up to two per CSS pixel.
  const size = () => ({ across: Math.max(innerWidth, (innerHeight * width) / height), ratio: Math.min(devicePixelRatio || 1, 2) });
  const relief = await createRelief({ atlas, isles, heights: new Int16Array(buffer) }, size(), breathe);
  let frame;

  // hero: where the city shows its vehicle, in window pixels. São Paulo comes down on that point and the circle opens there.
  function draw(t, copy, profile, hero) {
    const { across, ratio } = size(), pixels = Math.floor(across * ratio), shown = [(innerWidth * width) / across, (innerHeight * width) / across];
    relief.fit({ across, ratio });
    if (overlay.width !== pixels) { overlay.width = pixels; overlay.height = Math.floor((pixels * height) / width); }
    const { routes, titleOut, reveal } = profile;
    const landing = [width / 2, height / 2];
    if (hero) [innerWidth, innerHeight].forEach((extent, i) => {
      landing[i] += Math.min(REACH[i], Math.max(-REACH[i], hero[i] / extent - 0.5)) * shown[i];
    });
    const arrive = [routes[0][0] - 0.2, routes[0][1], routes[1][1]]; // when each city's pin rises
    const fade = (at) => smooth((t - at) / 0.16);
    const lit = [1 - fade(routes[0][0] + 0.06) + fade(titleOut), 1 - fade(routes[1][0] + 0.07) + fade(routes[2][1]), 1 - fade(routes[2][0] + 0.07)];
    const pins = arrive.map((at, i) => ({ rise: smooth((t - at) / 0.24), active: Math.min(1, lit[i]) }));
    relief.writeOcean(copy.opening.ocean);
    relief.render(viewAt(profile, t, shown), routes.map(([start, end]) => smooth((t - start) / (end - start))), pins, slideAt(profile, t, landing));

    ctx.setTransform(overlay.width / width, 0, 0, overlay.width / width, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.font = '400 23px "Hammersmith One"';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = '#f8f6f1';
    ctx.fillStyle = '#302d29';
    const leave = reveal === undefined ? 0 : smooth((t - reveal + 0.2) / 0.2); // the names go before the circle can cut them
    LABELS.forEach(({ city, dx, dy }, i) => {
      const [x, y] = relief.screen(city, 16 * (0.2 + 0.8 * pins[i].rise));
      ctx.globalAlpha = smooth((t - arrive[i]) / 0.18) * (1 - leave);
      ctx.textAlign = dx < 0 ? 'right' : 'left';
      ctx.strokeText(copy.cities[city], x + dx, y + dy);
      ctx.fillText(copy.cities[city], x + dx, y + dy);
    });
    ctx.restore();
    title(ctx, copy.opening.card, t, profile, shown[0]);
    if (t >= reveal) {
      const [x, y] = relief.screen('sp', 16);
      const corner = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)); // the circle reaches it as its time ends
      const radius = corner * smooth((t - reveal) / profile.fade);
      const extent = `${((radius + 1) / width) * 100}% ${((radius + 1) / height) * 100}%`;
      frame.style.maskImage = `radial-gradient(ellipse ${extent} at ${(x / width) * 100}% ${(y / height) * 100}%, transparent calc(100% - 1px), black 100%)`;
    }
  }
  return {
    draw,
    show(root) { frame = root; frame.append(relief.canvas, overlay); },
    dispose() {
      relief.dispose();
      relief.canvas.remove();
      overlay.remove();
      if (frame) frame.style.maskImage = '';
    },
  };
}
