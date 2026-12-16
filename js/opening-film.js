import { FRAME, REACH, ROUTES, slideAt, smooth, viewAt } from './opening-path.js';
import { stops } from './content.js';
import { createRelief, INK } from './opening-terrain.js';

const { width, height } = FRAME;
const yearOf = id => stops.find(stop => stop.id === id).year;
const london = yearOf('move'), returnLondon = london + ' · ' + yearOf('backLondon');
const labels = [
  { city: 'sp' },
  { city: 'ldn' },
  { city: 'gla', year: yearOf('toGlasgow') },
];
const yearFont = '600 13px Inter';
const seaFont = '500 17px Inter';
const titleFonts = ['500 37px Inter', '650 48px Inter'];
const ukPlaces = [
  [-8.15, 53.45, 'ireland', true],
  [-4.80, 54.88, 'irishSea', true],
  [-3.85, 58.25, 'scotland', true],
  [-1.02, 53.28, 'england', true],
  [2.18, 55.13, 'northSea', true],
  [-6.26, 53.35, 'dublin'],
  [-5.93, 54.60, 'belfast'],
  [-3.19, 55.95, 'edinburgh', false, -12],
  [-2.24, 53.48, 'manchester', false, -12],
  [-3.18, 51.48, 'cardiff'],
  [-1.61, 54.97, 'newcastle', false, -12],
];
const crossingPlaces = [
  [-94, 56.3, 'canada', true],
  [-94, 37.3, 'unitedStates', true],
  [-52, -6, 'brazil', true],
  [-4.2, 40.2, 'spain', true],
  [2.2, 27.8, 'algeria', true],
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
  ctx.letterSpacing = '-1.25px';
  const widest = Math.max(...lines.map((line, i) => {
    ctx.font = titleFonts[i];
    return ctx.measureText(line).width;
  }));
  const margin = (width - shown) / 2 + 44, left = Math.max(margin, Math.min(titleAt[0], width - margin - widest));
  const top = titleAt[1] - Math.max(0, left - titleAt[0]) * 1.2; // pushed in by a narrow window, it also goes up, clear of Scotland
  const opacity = entrance * (1 - departure);
  const inset = left + 2, baseline = top - 15;
  ctx.globalAlpha = opacity;
  const backdrop = ctx.createRadialGradient(inset + 150, baseline + 26, 106, inset + 150, baseline + 26, 340);
  backdrop.addColorStop(0, 'rgba(229,246,252,.81)');
  backdrop.addColorStop(1, 'rgba(229,246,252,0)');
  ctx.fillStyle = backdrop;
  ctx.fillRect(inset - 190, baseline - 310, 680, 680);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#18334c';
  lines.forEach((line, i) => {
    ctx.font = titleFonts[i];
    ctx.fillText(line, inset, baseline + i * 55 + 9 * (1 - entrance));
  });
  ctx.restore();
}

// Loads and builds the whole film off screen, so its first frame is ready when the visitor boards.
export async function buildFilm(signal) {
  const [atlas, isles, buffer] = await Promise.all([
    plate('./assets/opening/atlas.webp?v=6', signal),
    plate('./assets/opening/isles.webp?v=6', signal),
    resource('./assets/opening/elevation.bin', signal).then((response) => response.arrayBuffer()),
    document.fonts.load(titleFonts[0]),
    document.fonts.load(titleFonts[1]),
    document.fonts.load('620 18px Inter'),
  ]);
  if (buffer.byteLength !== 421 * 321 * 2) throw new Error('Incomplete elevation grid');
  const overlay = document.createElement('canvas'), ctx = overlay.getContext('2d');
  if (!ctx) throw new Error('Opening captions unavailable');
  signal.throwIfAborted();
  // Cover the window at 16:10. Supersample standard-density displays up to a 1920 px frame.
  const size = () => {
    const across = Math.max(innerWidth, (innerHeight * width) / height);
    const nativeRatio = Math.min(devicePixelRatio || 1, 2);
    return { across, ratio: Math.max(nativeRatio, Math.min(1.65, 1920 / across)) };
  };
  const relief = await createRelief({ atlas, isles, heights: new Int16Array(buffer) }, size(), breathe);
  let frame, copyMeasured, oceanWidth;
  const progress = [0, 0, 0], settled = [0, 0, 0];
  const point = { x: 0, y: 0 };
  const gap = (x, y, left, right, shown) => Math.min(
    x - left - (width - shown[0]) / 2, (width + shown[0]) / 2 - x - right,
    y - (height - shown[1]) / 2 - 15, (height + shown[1]) / 2 - y - 20);
  function annotations(copy, t, profile, shown) {
    const { routes, reveal } = profile;
    const uk = smooth((t - 1.08) / .68) * (1 - smooth((t - profile.titleOut + .03) / .32));
    const wide = 1 - smooth((t - .38) / .66);
    function placeLabels(places, opacity) {
      if (opacity < .015) return;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const [lon, lat, key, area, dy = 13] of places) {
        relief.place(lon, lat, point);
        const name = copy.opening.map[key];
        ctx.font = area ? '620 14px Inter' : '500 15px Inter';
        ctx.letterSpacing = area ? '1.3px' : '0px';
        const text = area ? name.toUpperCase() : name;
        const half = ctx.measureText(text).width / 2;
        if (gap(point.x, point.y, half, half, shown) < 2) continue;
        ctx.globalAlpha = opacity * (area ? .64 : .79);
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(241,249,245,.90)';
        ctx.fillStyle = area ? '#375e68' : '#314957';
        const baseline = point.y + (area ? 0 : dy);
        ctx.strokeText(text, point.x, baseline);
        ctx.fillText(text, point.x, baseline);
        if (!area) {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.letterSpacing = '0px';
    }
    const leave = reveal === undefined ? 1 : 1 - smooth((t - reveal + 0.22) / 0.22);
    ctx.save();
    if (copy !== copyMeasured) {
      ctx.font = seaFont;
      ctx.letterSpacing = '2px';
      oceanWidth = ctx.measureText(copy.opening.ocean).width / 2;
      copyMeasured = copy;
    }
    placeLabels(crossingPlaces, wide * leave);
    placeLabels(ukPlaces, uk * leave);
    relief.ocean(point);
    ctx.font = seaFont;
    ctx.letterSpacing = '2px';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#516a69';
    ctx.globalAlpha = .59 * wide * leave * smooth(gap(point.x, point.y, oceanWidth, oceanWidth, shown) / 48);
    ctx.fillText(copy.opening.ocean, point.x, point.y);
    ctx.letterSpacing = '0px';
    for (let i = 0; i < labels.length; i++) {
      const { city, year } = labels[i];
      relief.screen(city, point);
      const { x, y } = point;
      const arrive = i === 0 ? 1 : smooth((t - routes[i - 1][1] + .06) / .18);
      const hub = city === 'ldn';
      const origin = city === 'sp';
      const stationVisibility = origin && reveal !== undefined ? 1 - smooth((t - reveal) / .22) : leave;
      ctx.globalAlpha = (.57 + .43 * arrive) * stationVisibility;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x - 2, y - 6, x - 13, y - 13, x - 13, y - 22);
      ctx.bezierCurveTo(x - 13, y - 39, x + 13, y - 39, x + 13, y - 22);
      ctx.bezierCurveTo(x + 13, y - 13, x + 2, y - 6, x, y);
      ctx.closePath();
      ctx.fillStyle = INK[city];
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#fbfdff';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y - 22, 4.6, 0, Math.PI * 2);
      ctx.fillStyle = '#fbfdff';
      ctx.fill();

      ctx.font = hub || origin ? '650 20px Inter' : '620 18px Inter';
      ctx.letterSpacing = '0px';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const name = copy.cities[city];
      const date = hub ? (progress[2] === 1 ? returnLondon : london) : year;
      const box = Math.max(ctx.measureText(name).width, hub ? 83 : 0) + 22;
      const rightEdge = (width + shown[0]) / 2;
      const onLeft = city === 'gla' || x + box + 32 > rightEdge;
      const space = 19;
      const left = onLeft ? x - box - space : x + space;
      const top = y - (date ? 42 : 36);
      ctx.globalAlpha = stationVisibility * arrive * smooth(gap(left, top, 0, box, shown) / 20);
      ctx.beginPath();
      ctx.roundRect(left, top, box, date ? 44 : 32, 8);
      ctx.fillStyle = 'rgba(252,254,255,.97)';
      ctx.fill();
      ctx.lineWidth = 1.15;
      ctx.strokeStyle = 'rgba(61,112,144,.28)';
      ctx.stroke();
      ctx.fillStyle = '#203b51';
      ctx.fillText(name, left + 11, top + (date ? 14 : 16));
      if (date) {
        ctx.fillStyle = '#435a6c';
        ctx.font = yearFont;
        ctx.fillText(date, left + 11, top + 32);
      }
    }
    const active = progress.findIndex(value => value > 0 && value < 1);
    if (active >= 0) {
      const fraction = progress[active];
      relief.routePoint(active, fraction, point);
      ctx.globalAlpha = smooth(fraction / .018) * smooth((1 - fraction) / .018);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 7.6, 0, Math.PI * 2);
      ctx.fillStyle = INK[ROUTES[active].from];
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.45;
      ctx.stroke();
    }
    ctx.restore();
  }

  // hero: where the city shows its vehicle, in window pixels. São Paulo comes down on that point and the circle opens there.
  function draw(t, copy, profile, hero) {
    const { across, ratio } = size(), pixels = Math.floor(across * ratio), shown = [(innerWidth * width) / across, (innerHeight * width) / across];
    relief.fit({ across, ratio });
    if (overlay.width !== pixels) { overlay.width = pixels; overlay.height = Math.floor((pixels * height) / width); }
    const { routes, reveal } = profile;
    const landing = [width / 2, height / 2];
    if (hero) [innerWidth, innerHeight].forEach((extent, i) => {
      landing[i] += Math.min(REACH[i], Math.max(-REACH[i], hero[i] / extent - 0.5)) * shown[i];
    });
    routes.forEach(([start, end], i) => {
      progress[i] = smooth((t - start) / (end - start));
      const dryTime = Math.min(.22, (profile.settled ?? Infinity) - end);
      settled[i] = smooth((t - end) / dryTime);
    });
    relief.render(viewAt(profile, t, shown), progress, settled, slideAt(profile, t, landing));
    ctx.setTransform(overlay.width / width, 0, 0, overlay.width / width, 0, 0);
    ctx.clearRect(0, 0, width, height);
    annotations(copy, t, profile, shown);
    title(ctx, copy.opening.card, t, profile, shown[0]);
    if (t >= reveal) {
      const { x, y } = relief.screen('sp', point);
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
