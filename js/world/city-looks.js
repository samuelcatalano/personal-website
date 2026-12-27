// Cinematic look per city: the one place to tune light, atmosphere, grade and depth of field.
// mood.js blends these tables by route progress (0.6-stop smoothstep at each border, then 3.5 s easing, snapped under
// reduced motion), so a timeline jump or a scroll back never pops. Night is a layer on top (sky.js NIGHT, NIGHT_GRADE
// below), never a per-city table. Colours are sRGB hex; triplets (gain, lift) are linear multipliers in display space.
// Fields: sun/hemi scale the key and sky-fill intensities, shadow = cast-shadow darkness, sunElev = key elevation (deg), golden = share of sunrise/sunset colour in the sun disc and horizon (default 0), nightElev = moon key elevation (default sunElev), lit = how far windows and street lights are on by day (default 0), dark = how far night has fallen by itself in the day theme (default 0),
// fogNear/fogFar in metres, clouds = extra cloud coverage on top of the visit's weather, rim = share of the key colour in the clouds' silver lining, exposure x the base, aerial = extra
// mid-distance haze (neural look); grade: sat, contrast, gain (per channel), lift (shadow tint), gamma, vig(nette), grain.
// Fog colour is not here on purpose: it is always the look's horizon colour (sky.js), so fog and sky can never disagree.
export const LOOKS = {
  entry: { // the intro plaza: São Paulo just after sunrise, peach key, lavender fill, mist between the far buildings
    zen: 0x5b8fd0, hor: 0xf4e6d6, cloud: 0xffdccb, light: 0xffb888, fill: 0xb6c8f6,
    sun: 3.0, hemi: 1.2, shadow: 0.84, sunElev: 18, nightElev: 14, golden: 0.32, fogNear: 80, fogFar: 560, cloudOp: .1, clouds: 0, rim: 0.5, rain: 0,
    exposure: 1.12, aerial: 0.26,
    sat: 1.08, contrast: 1.05, gain: [1.02, 1.0, 1.0], lift: [0.006, 0.004, 0.012], gamma: 1.0, vig: 0.16, grain: 0.03,
    rainy: { zen: 0x384d62, hor: 0x87949b, cloud: 0x8798a5, light: 0xc7c9bb, fill: 0xa9c4e6, gain: [1.03, 1.0, 0.95], sun: 0.45 }, // RAIN_LOOKS.sp without the lavender fill and most of the strong sunrise key
  },
  sp: { // clear morning: blue sky, high clean key, short crisp shadows, long view
    zen: 0x2878d2, hor: 0xd8e6f0, cloud: 0xffffff, light: 0xffecc0, fill: 0xaaccf4,
    sun: 1.9, hemi: 1.08, shadow: 0.88, sunElev: 32, nightElev: 13, golden: 0, fogNear: 130, fogFar: 760, cloudOp: .1, clouds: 0, rim: 0.5, rain: 0,
    exposure: 1.04, aerial: 0.1,
    sat: 1.13, contrast: 1.06, gain: [1.01, 1.0, 0.99], lift: [0.0, 0.002, 0.006], gamma: 1.0, vig: 0.14, grain: 0.03,
  },
  lon: { // outbound London (stops 7 to 10): late afternoon, gold key against a blue sky fill, so the long shadows read cool
    zen: 0x3f7cc4, hor: 0xf0dcc0, cloud: 0xffd2a4, light: 0xffb060, fill: 0x9fc0f0, // a pale hor with a near-neutral gain keeps the far buildings from turning orange
    sun: 2.0, hemi: 1.1, shadow: 0.88, sunElev: 15, nightElev: 17, fogNear: 100, fogFar: 640, cloudOp: .14, clouds: 0.04, rim: 0.5, rain: 0,
    exposure: 1.08, aerial: 0.17,
    sat: 1.12, contrast: 1.05, gain: [1.01, 1.0, 0.98], lift: [0.0, 0.002, 0.01], gamma: 1.0, vig: 0.17, grain: 0.03,
    rainy: { zen: 0x4b5d70, hor: 0xaeaba8, cloud: 0xa9a3a2, light: 0xffc080, fill: 0xb2c6da, gain: [0.99, 1.0, 1.01] }, // this look's own rain, instead of RAIN_LOOKS.lon: grey deck and haze, the gold stays in the key on the wet ground
  },
  gla: { // dusk: blue hour, the last peach light on the ground, windows and street lamps coming on
    zen: 0x2c3f80, hor: 0xb4b8d2, cloud: 0xd0aeb8, light: 0xffb488, fill: 0x8ba0e0,
    sun: 1.8, hemi: 0.8, shadow: 0.75, sunElev: 14, nightElev: 19, golden: 0.3, lit: 0.75, fogNear: 85, fogFar: 560, cloudOp: 0.2, clouds: 0.06, rim: 0.5, rain: 0,
    exposure: 1.0, aerial: 0.14,
    sat: 1.0, contrast: 1.03, gain: [0.99, 1.0, 1.02], lift: [0.004, 0.004, 0.014], gamma: 1.0, vig: 0.2, grain: 0.04,
    rainy: { zen: 0x33406a, hor: 0x8484a0, cloud: 0x8583a0, light: 0xa9bada, fill: 0x949fd8, sun: 0.35, hemi: 0.95 }, // what about 70% of visits see: violet haze, the warmth comes from the lit windows and their reflections
  },
  back: { // London after Glasgow (stops 13 to 19): night by itself (dark). These colours show only when the visitor asks for day here, cool overcast: grey-blue sky, contained saturation, softer shadows (lighter shadow intensity, not a weaker key)
    zen: 0x6f93bd, hor: 0xd3dae0, cloud: 0xf1f2f2, light: 0xffe6cc, fill: 0xb2c6da,
    sun: 1.15, hemi: 0.9, shadow: 0.72, sunElev: 17, dark: 1, fogNear: 110, fogFar: 640, cloudOp: .18, clouds: 0.14, rim: 0.5, rain: 0,
    exposure: 1.03, aerial: 0.12,
    sat: 0.95, contrast: 1.02, gain: [0.99, 1.0, 1.03], lift: [0.0, 0.004, 0.012], gamma: 1.0, vig: 0.16, grain: 0.03,
  },
};
// Phones (medium tier: under 768 px wide at load) keep the light from before the looks (owner call 2026-12-07; mobile work is paused).
// Before the looks: fog was 150/740 m x fogK, the key sat at about 23 deg, the hemisphere fill was fixed, the grade was the clear-day one.
const OLD = { fill: 0xb9d4ea, shadow: 0.9, sunElev: 23, clouds: 0, rim: 0, rain: 0, exposure: 1, aerial: 0.15, gamma: 1, vig: 0.16, grain: 0.03, sat: 1.08, contrast: 1.04 };
const old = (zen, hor, cloud, light, sun, hemi, fogK, cloudOp) => ({ ...OLD, zen, hor, cloud, light, sun, hemi, fogNear: 150 * fogK, fogFar: 740 * fogK, cloudOp, gain: [1.015, 1, 0.98], lift: [0, 0, 0] });
export const PHONE_LOOKS = {
  entry: { ...old(0x3d8ad6, 0xe3e5df, 0xfff0dc, 0xffdcae, 1.32, 1.0, 1.25, .1), golden: 0.32 },
  sp: { ...old(0x3a86d4, 0xe7e3d8, 0xfff1de, 0xffd9a8, 1.34, 0.98, 1.3, .1), golden: 0.32 },
  lon: old(0x4a8fd2, 0xdce3e7, 0xfff3e4, 0xffe0b8, 1.28, 1.02, 1.3, .08),
  gla: old(0x8a9db2, 0xc9ccce, 0xb3bcc6, 0xe2e6ee, 1.25, 1.02, 1.15, 0.2),
};
// Rain/overcast palettes per region; mood.js blends toward them by the visit's cloud cover and rain. A look's own `rainy` palette wins over these.
export const RAIN_LOOKS = {
  sp: { zen: 0x384d62, hor: 0x87949b, cloud: 0x8798a5, light: 0xc7c9bb },
  lon: { zen: 0x4b5d70, hor: 0x9aa8b3, cloud: 0xa3adb6, light: 0xc0cbd9 },
  gla: { zen: 0x43566b, hor: 0x91a0ad, cloud: 0x91a1b2, light: 0xbac9da },
};
export const RAIN_DULL = { sat: 0.05, contrast: 0.02 }; // grade taken off under full overcast or rain (the pre-look grade lost about this much)
// Night grade: what every city's grade fades to as the night toggle runs (the pre-look night values). cool/hot: night-only split toning,
// the tint of the shadows and of the highlights at unchanged luminance; the day looks have none on purpose (owner call 2026-12-27).
export const NIGHT_GRADE = { cool: [0.94, 0.99, 1.1], hot: [1.05, 1.0, 0.93], sat: 1.0, contrast: 1.015, gain: [1, 1, 1], lift: [0, 0, 0], gamma: 1.0, vig: 0.16, grain: 0.03, exposure: 1.0 };
export const NIGHT_FILL = 0xb9d4ea; // hemisphere sky colour at night (unchanged from before the looks)
// Shadow camera for the low sun. The ortho box follows the bus; U spans across the light, V along it (ground length = 2*halfV/sin(elev)).
// dist must exceed the farthest sunward caster whose shadow can reach the frame (40 m tower at 13 deg: ~150 m), far = dist + reach behind.
export const SHADOW = { dist: 200, far: 420, halfU: 80, halfV: 56, bias: -0.00015, normalBias: 0.06 };
// Depth of field for low, level shots only (high tier, needs the depth texture). Overhead shots must stay at zero: blur from above reads as a miniature.
// gate = smoothstep(pitchOff, pitchOn, pitch) * smoothstep(heightOff, heightOn, camera height above the subject).
// Today's shots: follow -19 deg / 29 m, hero -24 deg / 32 m, high -13.5 deg / 34 m, closing -9 deg / 11 m: all gate to 0.
export const DOF = { pitchOn: -10, pitchOff: -18, heightOn: 4, heightOff: 9, far: 0.9, farStart: 1.4, farEnd: 4 }; // far: max background blur (x the near blur radius); start/end: x focus distance
