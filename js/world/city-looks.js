// Cinematic look per city: the one place to tune light, atmosphere, grade and depth of field.
// mood.js blends these tables by route progress (0.6-stop smoothstep at each border, then 3.5 s easing, snapped under
// reduced motion), so a timeline jump or a scroll back never pops. Night is a layer on top (sky.js NIGHT, NIGHT_GRADE
// below), never a per-city table. Colours are sRGB hex; triplets (gain, lift) are linear multipliers in display space.
// Fields: sun/hemi scale the key and sky-fill intensities, shadow = cast-shadow darkness, sunElev = key elevation (deg),
// fogNear/fogFar in metres, clouds = extra cloud coverage on top of the visit's weather, rim = share of the key colour in the clouds' silver lining, exposure x the base, aerial = extra
// mid-distance haze (neural look); grade: sat, contrast, gain (per channel), lift (shadow tint), gamma, vig(nette), grain.
// Fog colour is not here on purpose: it is always the look's horizon colour (sky.js), so fog and sky can never disagree.
export const LOOKS = {
  entry: { // the intro plaza: São Paulo's light, slightly clearer air
    zen: 0x3d8ad6, hor: 0xe6dcc8, cloud: 0xfff0dc, light: 0xffcf98, fill: 0xa9c4e6,
    sun: 1.32, hemi: 1.0, shadow: 0.9, sunElev: 14, fogNear: 115, fogFar: 680, cloudOp: .1, clouds: 0, rim: 0.5, rain: 0,
    exposure: 1.04, aerial: 0.12,
    sat: 1.09, contrast: 1.05, gain: [1.04, 1.0, 0.94], lift: [0.006, 0.004, 0.0], gamma: 1.0, vig: 0.17, grain: 0.03,
  },
  sp: { // warm, dry, polluted haze: beige horizon, orange highlights, long hard shadows
    zen: 0x3a86d4, hor: 0xe8d6bb, cloud: 0xfff1de, light: 0xffc78a, fill: 0xa5c2e8,
    sun: 1.34, hemi: 0.98, shadow: 0.9, sunElev: 13, fogNear: 100, fogFar: 620, cloudOp: .1, clouds: 0, rim: 0.5, rain: 0,
    exposure: 1.04, aerial: 0.14,
    sat: 1.1, contrast: 1.06, gain: [1.05, 1.0, 0.92], lift: [0.008, 0.004, 0.0], gamma: 1.0, vig: 0.18, grain: 0.035,
  },
  lon: { // cool overcast: grey-blue sky, contained saturation, softer shadows (lighter shadow intensity, not a weaker key)
    zen: 0x6f93bd, hor: 0xd3dae0, cloud: 0xf1f2f2, light: 0xffe6cc, fill: 0xb2c6da,
    sun: 1.15, hemi: 0.9, shadow: 0.72, sunElev: 17, fogNear: 110, fogFar: 640, cloudOp: .18, clouds: 0.14, rim: 0.5, rain: 0,
    exposure: 1.03, aerial: 0.12,
    sat: 0.95, contrast: 1.02, gain: [0.99, 1.0, 1.03], lift: [0.0, 0.004, 0.012], gamma: 1.0, vig: 0.16, grain: 0.03,
  },
  gla: { // damp, low contrast, green-grey, densest fog; the rain itself comes from weather.js (about 70% of visits)
    zen: 0x8597a6, hor: 0xc6ccc6, cloud: 0xb6bfc2, light: 0xe2e8e0, fill: 0xb0c0b8,
    sun: 1.13, hemi: 0.9, shadow: 0.65, sunElev: 19, fogNear: 85, fogFar: 560, cloudOp: 0.2, clouds: 0.06, rim: 0.5, rain: 0,
    exposure: 1.02, aerial: 0.08,
    sat: 0.88, contrast: 0.96, gain: [0.98, 1.01, 0.99], lift: [0.012, 0.018, 0.014], gamma: 1.02, vig: 0.2, grain: 0.04,
  },
};
// Phones (medium tier: under 768 px wide at load) keep the light from before the looks (owner call 2026-12-07; mobile work is paused).
// Before the looks: fog was 150/740 m x fogK, the key sat at about 23 deg, the hemisphere fill was fixed, the grade was the clear-day one.
const OLD = { fill: 0xb9d4ea, shadow: 0.9, sunElev: 23, clouds: 0, rim: 0, rain: 0, exposure: 1, aerial: 0.15, gamma: 1, vig: 0.16, grain: 0.03, sat: 1.08, contrast: 1.04 };
const old = (zen, hor, cloud, light, sun, hemi, fogK, cloudOp) => ({ ...OLD, zen, hor, cloud, light, sun, hemi, fogNear: 150 * fogK, fogFar: 740 * fogK, cloudOp, gain: [1.015, 1, 0.98], lift: [0, 0, 0] });
export const PHONE_LOOKS = {
  entry: old(0x3d8ad6, 0xe3e5df, 0xfff0dc, 0xffdcae, 1.32, 1.0, 1.25, .1),
  sp: old(0x3a86d4, 0xe7e3d8, 0xfff1de, 0xffd9a8, 1.34, 0.98, 1.3, .1),
  lon: old(0x4a8fd2, 0xdce3e7, 0xfff3e4, 0xffe0b8, 1.28, 1.02, 1.3, .08),
  gla: old(0x8a9db2, 0xc9ccce, 0xb3bcc6, 0xe2e6ee, 1.25, 1.02, 1.15, 0.2),
};
// Rain/overcast palettes per region; mood.js blends toward them by the visit's cloud cover and rain.
export const RAIN_LOOKS = {
  sp: { zen: 0x384d62, hor: 0x87949b, cloud: 0x8798a5, light: 0xc7c9bb },
  lon: { zen: 0x4b5d70, hor: 0x9aa8b3, cloud: 0xa3adb6, light: 0xc0cbd9 },
  gla: { zen: 0x43566b, hor: 0x91a0ad, cloud: 0x91a1b2, light: 0xbac9da },
};
export const RAIN_DULL = { sat: 0.05, contrast: 0.02 }; // grade taken off under full overcast or rain (the pre-look grade lost about this much)
// Night grade: what every city's grade fades to as the night toggle runs (the pre-look night values).
export const NIGHT_GRADE = { sat: 1.0, contrast: 1.015, gain: [1, 1, 1], lift: [0, 0, 0], gamma: 1.0, vig: 0.16, grain: 0.03, exposure: 1.0 };
export const NIGHT_FILL = 0xb9d4ea; // hemisphere sky colour at night (unchanged from before the looks)
// Shadow camera for the low sun. The ortho box follows the bus; U spans across the light, V along it (ground length = 2*halfV/sin(elev)).
// dist must exceed the farthest sunward caster whose shadow can reach the frame (40 m tower at 13 deg: ~150 m), far = dist + reach behind.
export const SHADOW = { dist: 200, far: 420, halfU: 80, halfV: 56, bias: -0.00015, normalBias: 0.06 };
// Depth of field for low, level shots only (high tier, needs the depth texture). Overhead shots must stay at zero: blur from above reads as a miniature.
// gate = smoothstep(pitchOff, pitchOn, pitch) * smoothstep(heightOff, heightOn, camera height above the subject).
// Today's shots: follow -19 deg / 29 m, hero -24 deg / 32 m, high -13.5 deg / 34 m, closing -9 deg / 11 m: all gate to 0.
export const DOF = { pitchOn: -10, pitchOff: -18, heightOn: 4, heightOff: 9, far: 0.9, farStart: 1.4, farEnd: 4 }; // far: max background blur (x the near blur radius); start/end: x focus distance
