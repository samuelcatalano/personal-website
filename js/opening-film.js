import { createRelief } from './opening-terrain.js';

const width = 1280,
  height = 800;
const longitudeScale = width / 142,
  latitudeScale = height / 111;
const project = (longitude, latitude) => [
  (longitude + 137) * longitudeScale,
  (85 - latitude) * latitudeScale,
];
const origin = project(-107, 67);
const sp = project(-46.633, -23.55),
  london = project(-0.127, 51.507),
  glasgow = project(-4.25, 55.86);
const green = '#1f8a4c',
  red = '#b51f27';
const routes = [
  { points: [sp, [sp[0], london[1] + london[0] - sp[0]], london], start: 0.34, end: 1.65, color: green },
  {
    points: [london, [london[0], glasgow[1] + 15], [london[0] - 15, glasgow[1]], glasgow],
    start: 1.85,
    end: 2.28,
    color: red,
  },
  {
    points: [glasgow, [glasgow[0], london[1] - 13], [glasgow[0] + 13, london[1]], london],
    start: 2.46,
    end: 2.88,
    color: red,
  },
];
const places = [
  { point: sp, city: 'sp', color: green, at: 0.12, dx: 15, dy: 11 },
  { point: london, city: 'ldn', color: red, at: 1.65, dx: 15, dy: 8, hub: true },
  { point: glasgow, city: 'gla', color: red, at: 2.28, dx: -14, dy: -11 },
];
const wide = { target: [origin[0] + 604, origin[1] + 440], offset: [-54, 1032, 381] };
const heading = { target: [origin[0] + 624, origin[1] + 395], offset: [-3, 1065, 440] };
const arrival = { target: sp, offset: [-86, 288, 236], targetHeight: 16 };
const blend = (a, b, p) => a + (b - a) * p;
const smooth = (n) => {
  const p = Math.min(1, Math.max(0, n));
  return p * p * (3 - 2 * p);
};
function blendView(from, to, p) {
  return {
    target: from.target.map((v, i) => blend(v, to.target[i], p)),
    offset: from.offset.map((v, i) => blend(v, to.offset[i], p)),
    targetHeight: blend(from.targetHeight ?? 0, to.targetHeight ?? 0, p),
  };
}

async function resource(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Opening map unavailable');
  return response;
}

export async function prepare(signal) {
  const [blob, buffer] = await Promise.all([
    resource('./assets/opening/atlas.webp?v=3', signal).then((response) => response.blob()),
    resource('./assets/opening/elevation.bin', signal).then((response) => response.arrayBuffer()),
    document.fonts.load('450 54px Newsreader'),
    document.fonts.load('italic 450 70px Newsreader'),
  ]);
  if (buffer.byteLength !== 421 * 321 * 2) throw new Error('Incomplete elevation grid');
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  try {
    await image.decode();
    signal.throwIfAborted();
    return { image, heights: new Int16Array(buffer) };
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

const typography = [
  { font: '450 54px Newsreader', tracking: '-.7px', baseline: 242, color: [54, 56, 46], delay: 0 },
  { font: 'italic 450 70px Newsreader', tracking: '-1.1px', baseline: 305, color: [43, 56, 47], delay: 0.1 },
];
function title(ctx, lines, t, profile) {
  const entrance = smooth((t - profile.titleIn) / 0.51);
  const departure = smooth((t - profile.titleOut) / 0.34);
  if (entrance === 0 || departure === 1) return;
  ctx.save();
  ctx.globalAlpha = entrance * (1 - departure);
  const shade = ctx.createRadialGradient(556, 304, 235, 556, 304, 760);
  shade.addColorStop(0, 'rgba(32,49,47,0)');
  shade.addColorStop(1, 'rgba(32,49,47,.21)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(blend(85, 0, entrance), 87);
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
    const style = typography[i],
      reveal = smooth((t - profile.titleIn - style.delay) / (0.51 - style.delay));
    if (!reveal) return;
    ctx.font = style.font;
    ctx.letterSpacing = style.tracking;
    const x = 374 + 6 * (1 - reveal),
      edge = x + reveal * (ctx.measureText(line).width + 82);
    const matte = ctx.createLinearGradient(edge - 66, 0, edge, 0);
    matte.addColorStop(0, 'rgba(' + style.color + ',1)');
    matte.addColorStop(1, 'rgba(' + style.color + ',0)');
    ctx.fillStyle = matte;
    ctx.globalAlpha = (0.56 + 0.44 * reveal) * (1 - departure);
    ctx.fillText(line, x, style.baseline + 8 * (1 - reveal) - 6 * departure);
  });
  ctx.restore();
}

export function createFilm(frame, assets, profile) {
  const overlay = document.createElement('canvas');
  overlay.width = width;
  overlay.height = height;
  const ctx = overlay.getContext('2d');
  if (!ctx) throw new Error('Opening captions unavailable');
  const relief = createRelief(
    assets.image,
    assets.heights,
    199 * longitudeScale,
    150 * latitudeScale,
    { width, height },
    routes,
    places,
  );
  frame.append(relief.canvas, overlay);
  function draw(t, copy) {
    const view = blendView(
      blendView(wide, heading, smooth(t / profile.titleIn)),
      arrival,
      smooth((t - profile.move) / 1.28),
    );
    const progress = routes.map((route) => smooth((t - route.start) / (route.end - route.start)));
    const fade = (at) => smooth((t - at) / 0.16);
    const active = [1 - fade(0.4) + fade(profile.titleOut), 1 - fade(1.92) + fade(2.88), 1 - fade(2.55)];
    const pins = places.map((place, i) => ({ rise: smooth((t - place.at) / 0.24), active: active[i] }));
    relief.render(view, progress, pins);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.font = '400 23px "Hammersmith One"';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = '#f8f6f1';
    ctx.fillStyle = '#302d29';
    places.forEach((place, i) => {
      const [x, y] = relief.screen(place.point, 17 * (0.2 + 0.8 * pins[i].rise));
      ctx.globalAlpha = smooth((t - place.at) / 0.18);
      ctx.textAlign = place.dx < 0 ? 'right' : 'left';
      const args = [copy.cities[place.city], x + place.dx, y + place.dy];
      ctx.strokeText(...args);
      ctx.fillText(...args);
    });
    ctx.restore();
    title(ctx, copy.opening.card, t, profile);
    const [x, y] = relief.screen(sp, 16);
    const pulse = smooth((t - profile.titleOut - 0.04) / 0.78);
    if (pulse > 0 && pulse < 1) {
      ctx.strokeStyle = 'rgba(31,138,76,' + 0.52 * Math.sin(pulse * Math.PI) + ')';
      ctx.beginPath();
      ctx.arc(x, y, 7 + 17 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (t >= profile.reveal) {
      const radius = 1092 * smooth((t - profile.reveal) / profile.fade);
      const center = `${x/width*100}% ${y/height*100}%`;
      const extent = `${(radius+1)/width*100}% ${(radius+1)/height*100}%`;
      frame.style.maskImage = `radial-gradient(ellipse ${extent} at ${center}, transparent calc(100% - 1px), black 100%)`;
    }
  }
  return {
    draw,
    dispose() {
      relief.dispose();
      relief.canvas.remove();
      overlay.remove();
      frame.style.maskImage = '';
    },
  };
}
