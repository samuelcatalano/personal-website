import { REALISM } from './textures.js';
// Analytic sky/ground reflection: no scene capture, textures, transparency or extra pass.
// SKY_REFLECTION: the plain version, still used by phones and by water surfaces, where the city columns below the horizon only darkened it.
export const SKY_REFLECTION = /* glsl */`
vec3 glassReflection(vec3 r, float night) {
  // The miniature camera looks down, so most reflections point below the horizon: that half reads as deep
  // reflected blue (opposite towers and haze), not dark ground, with a bright haze band at the horizon.
  float sky = smoothstep(-0.55, 0.65, r.y);
  vec3 c = mix(vec3(0.05,0.12,0.24),vec3(0.24,0.47,0.78),sky);
  c += vec3(0.11,0.12,0.12) * exp(-abs(r.y + 0.04) * 8.0);
  float cloud = smoothstep(0.84,0.99,0.5+0.5*sin(r.x*7.0+r.z*5.0)) * smoothstep(0.0,0.35,r.y);
  c = mix(c,vec3(0.66,0.72,0.73),cloud*0.28);
  return mix(c,vec3(0.012,0.025,0.055),night*0.94);
}`;
// Desktop: the lower half reflects a city, not a flat blue: azimuth columns of opposite towers with their own heights and tones, a warm band
// where the horizon haze sits, and two broken cloud layers above. Same cost class: one function, no capture or texture.
const CITY = /* glsl */`
vec3 glassReflection(vec3 r, float night) {
  float sky = smoothstep(-0.2, 0.75, r.y);
  vec3 c = mix(vec3(0.3,0.52,0.78),vec3(0.05,0.2,0.58),sky);
  c = mix(c,vec3(0.74,0.66,0.58),exp(-abs(r.y - 0.02) * 10.0)*0.65);
  float a = atan(r.z, r.x);
  float band = sin(a*9.0 + r.y*14.0) * sin(a*4.0 - r.y*23.0 + 1.7) + 0.5*sin(a*21.0 + r.y*31.0);
  c = mix(c,vec3(0.86,0.84,0.82),smoothstep(0.35,1.1,band)*smoothstep(0.02,0.3,r.y)*0.55);
  float col = a*11.0, id = floor(col), h = fract(sin(id*91.7+3.1)*43758.5453);
  float top = -0.34 + 0.34*h;
  float aa = max(fwidth(r.y), 0.012);
  float tower = 1.0 - smoothstep(top - aa, top + aa, r.y);
  vec3 stone = mix(vec3(0.045,0.07,0.11),vec3(0.2,0.18,0.16),fract(h*7.3));
  stone *= 0.8 + 0.35*smoothstep(0.2,0.6,abs(fract(r.y*38.0 + h*5.0)-0.5));
  c = mix(c,stone,tower*0.82*(1.0-smoothstep(0.82,0.98,abs(fract(col)-0.5)*2.0)));
  c = mix(c,vec3(0.035,0.055,0.085),smoothstep(-0.45,-0.8,r.y));
  return mix(c,vec3(0.012,0.025,0.055),night*0.94);
}`;
export const GLASS_REFLECTION = REALISM ? CITY : SKY_REFLECTION;
