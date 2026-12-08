import * as THREE from 'three';
// Shared shader anti-aliasing helpers (phase A of the 2026-12 look pass). One copy of the GLSL, imported by every shader that needs it.
// Tunables (all in one place):
export const AA = {
  specSigma2: 0.25, // Kaplanyan-Hoffman 2016: variance scale of the screen-space normal change
  specMaxKernel: 0.18, // cap on the added GGX alpha^2: near surfaces with magnified normal maps keep their gloss
  lineMinPx: 1.5, // painted lines narrower than this on screen fade by their pixel coverage instead of popping in and out between pixels
  mipAlpha: 0.25, // cut-out alpha boost per mip level (Golus): mipmapped leaves keep their coverage instead of thinning with distance
};
// Specular AA for custom shaders. n: the final normal (any space). Widens a GGX alpha^2 or a Blinn power by the normal's pixel footprint.
export const SPEC_AA_GLSL = `
float specAAKernel(vec3 n) { vec3 dx = dFdx(n), dy = dFdy(n); return min(2.0 * ${AA.specSigma2.toFixed(3)} * (dot(dx, dx) + dot(dy, dy)), ${AA.specMaxKernel.toFixed(3)}); }
float specAAPower(vec3 n, float power) { float a2 = 2.0 / (power + 2.0) + specAAKernel(n); return max(2.0 / a2 - 2.0, 1.0); }`;
// Hard pattern edges without stair-steps or moire: aaStep is a step() one pixel wide; aaFade goes to 0 as a pattern of `period` (in the
// units of x) shrinks under ~2 px, so callers mix toward the pattern's mean colour instead of letting it alias.
export const AA_STEP_GLSL = `
float aaStep(float edge, float x) { float w = max(fwidth(x), 1e-5); return clamp((x - edge) / w + 0.5, 0.0, 1.0); }
float aaFade(float x, float period) { return 1.0 - smoothstep(0.25, 0.5, fwidth(x) / period); }`;
// Thin painted lines: `across` runs -1..1 over the line's width, so 2 / fwidth(across) is its width in pixels. Below AA.lineMinPx the line
// keeps its colour and fades by coverage (needs a transparent material).
export const LINE_FADE_GLSL = `
float lineCoverage(float across) { return clamp(2.0 / max(fwidth(across), 1e-4) / ${AA.lineMinPx.toFixed(2)}, 0.0, 1.0); }`;
// Mipmapped alpha cut-outs (leaves): averaging lowers alpha in the small mips and canopies thin out; scaling it back by the mip level keeps
// their coverage, so the mip chain can stay on (no sparkle) and alpha-to-coverage smooths the edge. Insert after #include <map_fragment>.
export const MIP_ALPHA_GLSL = `
#ifdef USE_MAP
{ vec2 mipT = vMapUv * vec2(textureSize(map, 0)), mipDx = dFdx(mipT), mipDy = dFdy(mipT);
  diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(mipDx, mipDx), dot(mipDy, mipDy)))) * ${AA.mipAlpha.toFixed(3)}; }
#endif`;
// Every MeshStandard/MeshPhysical material: three r169 only widens roughness by the geometric normal (nonPerturbedNormal). Add the final,
// normal-mapped normal's variation too (Kaplanyan), so sub-pixel normal-map detail stops sparkling. Patched once, before any program links.
let installed = false;
export function installSpecularAA() {
  if (installed) return; installed = true;
  const chunk = THREE.ShaderChunk.lights_physical_fragment, anchor = 'material.roughness = min( material.roughness, 1.0 );';
  if (!chunk.includes(anchor)) return; // a three.js upgrade moved the line: skip rather than break every material
  THREE.ShaderChunk.lights_physical_fragment = chunk.replace(anchor, `{ vec3 aaDx = dFdx( normal ), aaDy = dFdy( normal ); // specular AA on the final normal
    float aaK = min( 2.0 * ${AA.specSigma2.toFixed(3)} * ( dot( aaDx, aaDx ) + dot( aaDy, aaDy ) ), ${AA.specMaxKernel.toFixed(3)} );
    material.roughness = sqrt( sqrt( pow2( pow2( material.roughness ) ) + aaK ) ); }
  ${anchor}`);
}
