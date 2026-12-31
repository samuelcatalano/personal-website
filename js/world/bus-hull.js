import * as THREE from 'three';
// Paint and glass of a built bus (bus-skins.js) in one material: the skin's own drawing is the paint, its mask says where the windows are.
// Behind a window the shader traces an empty saloon. By day it is smoked glass: a dark room, the daylight of the windows across the aisle and the sky on
// the pane. At night it is the frosted white light the buses always had here. No seats and no people: the owner declined them (2026-12-29).
const texture = (canvas, colorSpace) => Object.assign(new THREE.CanvasTexture(canvas), { colorSpace, anisotropy: 8 });
export const skinMap = (skin) => skin.map ??= texture(skin.paint, THREE.SRGBColorSpace);
export function glaze(material, skin, night) {
  const caio = skin.name === 'sao-paulo', before = material.onBeforeCompile, key = material.customProgramCacheKey();
  const uniforms = {
    uBusMask: { value: skin.maskMap ??= texture(skin.mask, THREE.NoColorSpace) }, uBusNight: night,
    uRoom: { value: new THREE.Vector2(...skin.room) }, uMid: { value: skin.mid }, uTint: { value: caio ? 1 : 0 },
    uDeck: { value: new THREE.Vector4(...skin.deck) }, uDeckNight: { value: new THREE.Vector4(...skin.deckNight) },
    uFar: { value: new THREE.Vector4(skin.far.off, skin.far.kerb, skin.far.k, skin.far.top) }, uFarY: { value: skin.far.ky },
  };
  material.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    const varyings = 'varying vec3 vBusPane, vBusEye;\n';
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vBusPane = position;
      vBusEye = transpose(mat3(modelViewMatrix)) * -(modelViewMatrix * vec4(position, 1.0)).xyz;`);
    shader.fragmentShader = varyings + `uniform sampler2D uBusMask; uniform float uBusNight, uMid, uTint, uFarY; uniform vec2 uRoom; uniform vec4 uDeck, uDeckNight, uFar;
      float busLeave(vec3 p, vec3 inv, vec3 lo, vec3 hi) { vec3 far = max((lo - p) * inv, (hi - p) * inv); return min(min(far.x, far.y), far.z); }
      float busWindow(float x, float y, float side) { return texture2D(uBusMask, vec2((side > 0.0 ? x - uFar.x : uFar.y - x) * uFar.z, 1.0 - (uFar.w - y) * uFarY)).r; }
      ` + shader.fragmentShader
      .replace('#include <color_fragment>', `vec4 busMask = texture2D(uBusMask, vMapUv);
        if (busMask.b > 0.5) discard; // wheel arch
        float pane = busMask.r;
        #include <color_fragment>`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.07, pane);')
      .replace('#include <opaque_fragment>', `if (pane > 0.004) {
        vec3 view = normalize(vViewPosition), ray = -normalize(vBusEye), p = vBusPane, inv = mix(vec3(-1.0), vec3(1.0), step(0.0, ray)) / max(abs(ray), vec3(0.0001));
        vec4 deck = mix(uDeck, uDeckNight, uBusNight);
        vec2 room = busMask.g > 0.5 ? deck.xw : p.y > uMid ? deck.zw : deck.xy;
        vec3 hit = p + ray * max(0.12, busLeave(p, inv, vec3(uRoom.x, room.x, -1.18), vec3(uRoom.y, room.y, 1.18)));
        float rise = smoothstep(room.x + 0.03, room.x + 0.52, hit.y), wall = smoothstep(1.05, 1.16, abs(hit.z)), ground = 1.0 - smoothstep(0.01, 0.06, hit.y - room.x);
        // day: the windows opposite, and what they throw on the floor near each side
        float across = wall * busWindow(hit.x, hit.y, hit.z);
        float pool = ground * smoothstep(0.1, 1.1, abs(hit.z)) * busWindow(hit.x, room.x + 1.45, hit.z);
        vec3 day = vec3(0.9, 1.0, 1.05) * (0.006 + 0.011 * rise + 0.025 * pool) + across * vec3(0.026, 0.034, 0.039);
        // night: the light of the earlier buses, its dark foot kept at the sill of these windows
        float lamp = smoothstep(room.y - 0.09, room.y - 0.02, hit.y) * (1.0 - smoothstep(0.055, 0.16, abs(abs(hit.z) - 0.52)));
        vec3 lit = mix(mix(vec3(0.05, 0.055, 0.06), vec3(0.25, 0.26, 0.27), rise), mix(vec3(0.035, 0.07, 0.09), vec3(0.16, 0.23, 0.25), rise), uTint) + lamp * vec3(0.60, 0.62, 0.64);
        float grazing = pow(1.0 - clamp(dot(normal, view), 0.0, 1.0), 3.0);
        vec3 up = inverseTransformDirection(reflect(-view, normal), viewMatrix);
        vec3 sky = mix(vec3(0.09, 0.12, 0.14), vec3(0.33, 0.49, 0.61), smoothstep(-0.08, 0.62, up.y)) * mix(1.0, 0.22, uBusNight);
        outgoingLight = mix(outgoingLight, mix(mix(day, lit, uBusNight), sky, mix(0.05, 0.14, uBusNight) + mix(0.3, 0.45, uBusNight) * grazing) + min(outgoingLight, vec3(3.0)) * mix(0.28, 0.2, uBusNight), pane); // capped: the sun on a smooth pane is hundreds of times white, a flare after bloom
      }
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => key + '|bus-glass-v1';
  return material;
}
