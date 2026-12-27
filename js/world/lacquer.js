import { REALISM } from './textures.js';
import { UNMUTE_GLSL } from './landmark-env.js';
import { fxOn } from './fx.js';
// Clear lacquer over paint (cars, buses, phone boxes, pillar boxes): a second, smooth layer that mirrors the sky and the streets of
// landmark-env.js while the paint under it keeps its own soft finish. Desktop only, like the other realism terms; ?fx=-coat restores the old paint.
// The coat reads the map at full strength and with its true colours: materials keep a low environment weight and the map is muted towards
// beige for stone, and a mirror of that is a pale film, not gloss.
// glint: cap on the key light's own highlight, as a share of that light. Pieces with thin ledges (glazing bars are about 1 px from the follow
// camera) need a low one, or they sparkle in motion (tools/qa/look-probe.py MODE=flicker).
export function lacquer(material, { coat = 1, rough = 0.14, glint = 0.4 } = {}) {
  if (!REALISM || !fxOn('coat')) return material;
  Object.assign(material, { clearcoat: coat, clearcoatRoughness: rough });
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer);
    // Uncapped, the key light's highlight is a few pixels at 50x white, which bloom and sun rays turn into flares.
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#ifdef USE_ENVMAP
	clearcoatRadiance = ${UNMUTE_GLSL('clearcoatRadiance / max(envMapIntensity, 1e-4)')};
#endif
#if NUM_DIR_LIGHTS > 0
	clearcoatSpecularDirect = min(clearcoatSpecularDirect, directionalLights[0].color * ${glint.toFixed(2)});
#endif`);
  };
  material.customProgramCacheKey = () => key + '|lacquer-5-' + glint;
  return material;
}
