// Draws the career clock from three pictures (WORLD in clock.js): the sky, the buildings and the clock, each on its own distance and all seen through the
// film's camera. So the buildings rise from behind the trees as the clock turns, and its picture at rest can hand over to the film.
// Names and years are printed here, in the page's language. Nothing in it needs the DOM: it runs in a worker, and in tools/opening/clock.
import { CAMERA, DIAL, LEN, LINE, MINI_X, PICTURE, R, REST, WORLD, X0, axes } from './clock.js';

const f = (v) => v.toFixed(4), START = MINI_X - LEN / 2; // START: where the printed strip begins
export const FRAGMENT = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D uSky, uCity, uDial, uInk; uniform vec2 uAt, uSize; uniform vec3 uEye; uniform mat3 uAxes; uniform float uScale, uX, uInked, uTime, uSink;
const float LEN = ${f(LEN)}, R = ${f(R)};
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 display(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
// where the ray through one point of the picture meets the plane z, seen from the axis of the wheel: xy, distance from it, and place along the route
vec4 meet(vec2 p, float z){ vec3 d = uAxes * vec3(p, -1.), w = uEye + d * ((z - uEye.z) / d.z); vec2 v = vec2(w.x - ${f(MINI_X)}, w.y + R); return vec4(v, length(v), uX + atan(v.x, v.y) * R); }
// one of the two round pictures at that place, turned with the wheel. px: how much of the city one pixel covers there
vec4 piece(sampler2D t, vec4 q, float z, float px){
  float a = (uX - ${f(REST)}) / R, s = sin(a), c = cos(a), k = ${f((PICTURE.far - DIAL.z) / (PICTURE.half * 2))} / (${f(PICTURE.far)} - z); vec2 w = vec2(c * q.x + s * q.y, c * q.y - s * q.x) * k, e = step(abs(w), vec2(.4995));
  px *= k * .8; return textureGrad(t, vec2(.5 + w.x, .5 - w.y), vec2(px, 0.), vec2(0., px)) * e.x * e.y; }
vec3 scene(vec2 p){
  float u = 1. / uScale, deep = mix(${f(PICTURE.deep)}, ${f(PICTURE.settled)}, uSink); vec4 s = meet(p, -60.), b = meet(p, deep), d = meet(p, ${f(DIAL.z)}); // u: what one pixel covers at arm's length
  float alt = s.z - R; alt = alt > 156. ? 156. - abs(mod(alt - 60., 192.) - 96.) : alt; // the painted clouds end there: beyond them the sky folds back
  float far = u * (uEye.z + 60.); vec3 c = textureGrad(uSky, vec2((s.w - ${f(X0)}) / LEN, 1. - clamp(alt / ${f(PICTURE.alt)}, .002, .998)), vec2(far * R / s.z / LEN, 0.), vec2(0., far / ${f(PICTURE.alt)})).rgb;
  if (alt > 0.) { // stars, only where the sky is dark; they breathe a little
    float h = mod(s.w - 500., LEN), night = smoothstep(60., 170., h) * (1. - smoothstep(262., 330., h)) * smoothstep(8., 40., alt) * (1. - smoothstep(.02, .10, dot(c, vec3(.33)))); vec2 at = vec2(s.w, alt);
    if (night > 0.) for (int k = 0; k < 2; k++) { float cs = k == 0 ? 3. : 7.; vec2 cell = floor(at / cs), q = fract(at / cs) - .5; float n = hash(cell + float(k) * 17.), m = pow(hash(cell + 3.7), k == 0 ? 6. : 3.); vec2 away = vec2(hash(cell + 1.3), hash(cell + 2.1)) - .5; float r = length((q - away * .7) * cs), rad = max(k == 0 ? .15 : .2 + .12 * m, far * .55);
      c += step(k == 0 ? .62 : .8, n) * (k == 0 ? .22 + 1.4 * m : .8 + 3.6 * m) * (.82 + .18 * sin(uTime * (1. + 2. * n) + n * 40.)) * exp(-r * r / (rad * rad)) * mix(vec3(.75, .85, 1.), vec3(1., .86, .7), step(.7, hash(cell + 9.1))) * night; } }
  b.xy *= mix(1., 1.055, uSink) + uSink * 3. / b.z; vec4 k = piece(uCity, b, deep, u * (uEye.z - deep)); c = c * (1. - k.a) + k.rgb;
  float near = u * (uEye.z - ${f(DIAL.z)}); k = piece(uDial, d, ${f(DIAL.z)}, near);
  float y = d.z - R, whole = step(LEN - 1., uInked), ahead = smoothstep(-.7, .7, mod(d.w - ${f(X0)}, LEN) - uInked) * (1. - whole); vec2 l = vec2((d.w - ${f(START)}) / LEN, (${f(DIAL.top)} - y) / ${f(DIAL.depth)});
  vec2 ink = l.y > 0. && l.y < 1. ? textureGrad(uInk, l, vec2(near * R / max(d.z, 1.) / LEN * .8, 0.), vec2(0., near / ${f(DIAL.depth)} * .8)).rg : vec2(0.);
  float groove = smoothstep(${f(LINE.half)}, ${f(LINE.half - .55)}, abs(y - ${f(LINE.y)})) * ahead * (1. - ink.g); // the years still to come: a groove without its enamel, and pale names
  k.rgb = mix(k.rgb, vec3(.56, .49, .385) * (1. - .34 * smoothstep(.6, 2.2, y - ${f(LINE.y)})), groove); k.rgb = mix(k.rgb, k.rgb * vec3(.050, .044, .042) + vec3(.0035, .0028, .0026), ink.r * mix(1., .40, ahead));
  return c * (1. - k.a) + k.rgb; }
void main(){
  vec3 c = scene((gl_FragCoord.xy - uAt) / uScale);
  // the same finish as the film: a little more contrast and separation, darker corners
  float l = dot(c, vec3(.2126, .7152, .0722)); vec3 e = display(max(mix(vec3(l), c, 1.10), 0.)); e = mix(e, e * e * (3. - 2. * e), .20); e += vec3(.010, .004, -.006) * smoothstep(.35, .9, l) + vec3(-.006, -.001, .012) * (1. - smoothstep(0., .22, l));
  vec2 q = (gl_FragCoord.xy / uSize - .5) * vec2(1.25, 1.); o = vec4(e * (1. - .30 * smoothstep(.16, .62, dot(q, q))) + (hash(gl_FragCoord.xy) - .5) * .008, 1.); }`;
const VERTEX = '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';

export const loadWorld = (base) => Promise.all(Object.values(WORLD).map(async (path) => {
  const reply = await fetch(new URL(path, base)); if (!reply.ok) throw new Error(`${path}: ${reply.status}`);
  return createImageBitmap(await reply.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}));

export function createPainter(canvas, [sky, city, dial]) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no WebGL 2 here');
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s); }
  gl.bindAttribLocation(program, 0, 'p'); gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'the clock did not compile');
  gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(['uSky', 'uCity', 'uDial', 'uInk', 'uAt', 'uSize', 'uEye', 'uAxes', 'uScale', 'uX', 'uInked', 'uTime', 'uSink'].map((name) => [name, gl.getUniformLocation(program, name)])); ['uSky', 'uCity', 'uDial', 'uInk'].forEach((name, i) => gl.uniform1i(at[name], i));
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  const texture = (slot, picture, wrap, format) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, format, gl.RGBA, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [key, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, v);
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t;
  };
  texture(0, sky, gl.REPEAT, gl.SRGB8_ALPHA8); for (const [slot, picture] of [[1, city], [2, dial]]) texture(slot, picture, gl.CLAMP_TO_EDGE, gl.SRGB8_ALPHA8);
  for (const picture of [sky, city, dial]) picture.close?.();
  let printed = null;
  return {
    // red: what is written on the dial. green: the stops, which keep their gold while the line ahead of them is still empty
    print(words, places) {
      const W = 8192, k = W / LEN, strip = new OffscreenCanvas(W, Math.round(DIAL.depth * k)), g = strip.getContext('2d'); g.fillRect(0, 0, W, strip.height); g.globalCompositeOperation = 'lighter'; g.textAlign = 'center';
      const put = (x, y, colour, draw) => { g.fillStyle = colour; for (const turn of [-W, 0, W]) { g.save(); g.translate(((x - START) % LEN) * k + turn, (DIAL.top - y) * k); g.scale(R / (R + y), 1); draw(); g.restore(); } }; // stretched beforehand: the bend squeezes letters toward the centre
      for (const { text, x, y, size } of words) put(x, y, '#f00', () => { g.font = `${size * k}px "Hammersmith One"`; g.fillText(text, 0, 0); });
      for (const x of places) put(x, LINE.y, '#0f0', () => { g.beginPath(); g.arc(0, 0, LINE.stop * k, 0, 7); g.fill(); });
      if (printed) gl.deleteTexture(printed); printed = texture(3, strip, gl.REPEAT, gl.RGBA8);
    },
    // x: what stands on top. inked: how far the line is coloured, from X0. view: where the picture lies (framing), in CSS pixels. sink 0..1: the city settles to the film's height
    draw({ x, inked = LEN, time = 0, sink = 0, view, ratio = 1, camera = CAMERA }) {
      const { width, height } = canvas, a = axes(camera); gl.viewport(0, 0, width, height);
      gl.uniform2f(at.uAt, view.x * ratio, height - view.y * ratio); gl.uniform2f(at.uSize, width, height); gl.uniform1f(at.uScale, view.scale * ratio); gl.uniform3fv(at.uEye, camera.eye); gl.uniformMatrix3fv(at.uAxes, false, [...a.x, ...a.y, ...a.z]);
      gl.uniform1f(at.uX, x); gl.uniform1f(at.uInked, inked); gl.uniform1f(at.uTime, time); gl.uniform1f(at.uSink, sink); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
