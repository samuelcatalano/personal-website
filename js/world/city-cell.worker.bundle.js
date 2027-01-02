import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js";
import { BufferAttribute, BufferGeometry } from "https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js";
// \0cdn:three/addons/utils/BufferGeometryUtils.js
/**
* @param  {Array<BufferGeometry>} geometries
* @param  {Boolean} useGroups
* @return {BufferGeometry}
*/
function mergeGeometries(geometries, useGroups = false) {
	const isIndexed = geometries[0].index !== null;
	const attributesUsed = new Set(Object.keys(geometries[0].attributes));
	const morphAttributesUsed = new Set(Object.keys(geometries[0].morphAttributes));
	const attributes = {};
	const morphAttributes = {};
	const morphTargetsRelative = geometries[0].morphTargetsRelative;
	const mergedGeometry = new BufferGeometry();
	let offset = 0;
	for (let i = 0; i < geometries.length; ++i) {
		const geometry = geometries[i];
		let attributesCount = 0;
		if (isIndexed !== (geometry.index !== null)) {
			console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.");
			return null;
		}
		for (const name in geometry.attributes) {
			if (!attributesUsed.has(name)) {
				console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". All geometries must have compatible attributes; make sure \"" + name + "\" attribute exists among all geometries, or in none of them.");
				return null;
			}
			if (attributes[name] === void 0) attributes[name] = [];
			attributes[name].push(geometry.attributes[name]);
			attributesCount++;
		}
		if (attributesCount !== attributesUsed.size) {
			console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". Make sure all geometries have the same number of attributes.");
			return null;
		}
		if (morphTargetsRelative !== geometry.morphTargetsRelative) {
			console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". .morphTargetsRelative must be consistent throughout all geometries.");
			return null;
		}
		for (const name in geometry.morphAttributes) {
			if (!morphAttributesUsed.has(name)) {
				console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ".  .morphAttributes must be consistent throughout all geometries.");
				return null;
			}
			if (morphAttributes[name] === void 0) morphAttributes[name] = [];
			morphAttributes[name].push(geometry.morphAttributes[name]);
		}
		if (useGroups) {
			let count;
			if (isIndexed) count = geometry.index.count;
			else if (geometry.attributes.position !== void 0) count = geometry.attributes.position.count;
			else {
				console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". The geometry must have either an index or a position attribute");
				return null;
			}
			mergedGeometry.addGroup(offset, count, i);
			offset += count;
		}
	}
	if (isIndexed) {
		let indexOffset = 0;
		const mergedIndex = [];
		for (let i = 0; i < geometries.length; ++i) {
			const index = geometries[i].index;
			for (let j = 0; j < index.count; ++j) mergedIndex.push(index.getX(j) + indexOffset);
			indexOffset += geometries[i].attributes.position.count;
		}
		mergedGeometry.setIndex(mergedIndex);
	}
	for (const name in attributes) {
		const mergedAttribute = mergeAttributes(attributes[name]);
		if (!mergedAttribute) {
			console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " + name + " attribute.");
			return null;
		}
		mergedGeometry.setAttribute(name, mergedAttribute);
	}
	for (const name in morphAttributes) {
		const numMorphTargets = morphAttributes[name][0].length;
		if (numMorphTargets === 0) break;
		mergedGeometry.morphAttributes = mergedGeometry.morphAttributes || {};
		mergedGeometry.morphAttributes[name] = [];
		for (let i = 0; i < numMorphTargets; ++i) {
			const morphAttributesToMerge = [];
			for (let j = 0; j < morphAttributes[name].length; ++j) morphAttributesToMerge.push(morphAttributes[name][j][i]);
			const mergedMorphAttribute = mergeAttributes(morphAttributesToMerge);
			if (!mergedMorphAttribute) {
				console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " + name + " morphAttribute.");
				return null;
			}
			mergedGeometry.morphAttributes[name].push(mergedMorphAttribute);
		}
	}
	return mergedGeometry;
}
/**
* @param {Array<BufferAttribute>} attributes
* @return {BufferAttribute}
*/
function mergeAttributes(attributes) {
	let TypedArray;
	let itemSize;
	let normalized;
	let gpuType = -1;
	let arrayLength = 0;
	for (let i = 0; i < attributes.length; ++i) {
		const attribute = attributes[i];
		if (TypedArray === void 0) TypedArray = attribute.array.constructor;
		if (TypedArray !== attribute.array.constructor) {
			console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.");
			return null;
		}
		if (itemSize === void 0) itemSize = attribute.itemSize;
		if (itemSize !== attribute.itemSize) {
			console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.");
			return null;
		}
		if (normalized === void 0) normalized = attribute.normalized;
		if (normalized !== attribute.normalized) {
			console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.");
			return null;
		}
		if (gpuType === -1) gpuType = attribute.gpuType;
		if (gpuType !== attribute.gpuType) {
			console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.");
			return null;
		}
		arrayLength += attribute.count * itemSize;
	}
	const array = new TypedArray(arrayLength);
	const result = new BufferAttribute(array, itemSize, normalized);
	let offset = 0;
	for (let i = 0; i < attributes.length; ++i) {
		const attribute = attributes[i];
		if (attribute.isInterleavedBufferAttribute) {
			const tupleOffset = offset / itemSize;
			for (let j = 0, l = attribute.count; j < l; j++) for (let c = 0; c < itemSize; c++) {
				const value = attribute.getComponent(j, c);
				result.setComponent(j + tupleOffset, c, value);
			}
		} else array.set(attribute.array, offset);
		offset += attribute.count * itemSize;
	}
	if (gpuType !== void 0) result.gpuType = gpuType;
	return result;
}
// js/world/building-atlas.js
const SURFACE = Object.freeze({
	plaster: 0,
	brick: 1,
	roof: 2,
	trim: 3,
	stone: 4,
	litGlass: 5,
	glass: 6,
	door: 7
});
const hash$2 = (x, y) => {
	let n = Math.imul(x + 131, 374761393) ^ Math.imul(y + 719, 668265263);
	n = Math.imul(n ^ n >>> 13, 0x4bf19f61);
	return (n >>> 0) / 0xffffffff;
};
const mod = (x, n) => (x % n + n) % n;
const palette = [
	[
		220,
		211,
		191
	],
	[
		160,
		96,
		73
	],
	[
		68,
		80,
		94
	],
	[
		230,
		221,
		201
	],
	[
		196,
		186,
		164
	],
	[
		65,
		94,
		112
	],
	[
		65,
		94,
		112
	],
	[
		52,
		67,
		69
	]
];
function grain(u, v, columns, rows) {
	const x = u * columns, y = v * rows, ix = Math.floor(x), iy = Math.floor(y);
	const fx = x - ix, fy = y - iy, s = fx * fx * (3 - 2 * fx), t = fy * fy * (3 - 2 * fy);
	const h = (dx, dy) => hash$2(mod(ix + dx, columns), mod(iy + dy, rows));
	return (h(0, 0) * (1 - s) + h(1, 0) * s) * (1 - t) + (h(0, 1) * (1 - s) + h(1, 1) * s) * t;
}
function texel(surface, x, y, quality = false) {
	const u = mod(x - 4, 120) / 120, v = mod(y - 4, 248) / 248;
	const fine = hash$2(Math.floor(u * 120), Math.floor(v * 248)) - .5;
	let color = palette[surface], shade = 1 + fine * .012, height = fine * 8e-5, rough = .84, metal = 0;
	if (surface === SURFACE.brick || surface === SURFACE.stone) {
		const brick = surface === SURFACE.brick, rows = brick ? 24 : 8, columns = brick ? 4 : 2;
		const row = Math.floor(v * rows), column = Math.floor(u * columns + row % 2 * .5);
		const bx = mod(u * columns + row % 2 * .5, 1), by = mod(v * rows, 1);
		const joint = Math.min(bx, 1 - bx) < .018 || Math.min(by, 1 - by) < .045;
		const tone = hash$2(mod(column, columns), row) - .5;
		color = joint ? brick ? [
			168,
			150,
			128
		] : [
			169,
			159,
			141
		] : color.map((c, i) => c + tone * (brick ? [
			26,
			16,
			12
		] : [
			12,
			10,
			8
		])[i]);
		shade = 1 + fine * .02;
		height = joint ? -8e-4 : fine * 2e-4;
		rough = joint ? .95 : (brick ? .86 : .78) + tone * .05;
	} else if (surface === SURFACE.roof) {
		const row = Math.floor(v * 6), column = Math.floor(u * 4 + row % 2 * .5);
		const rx = mod(u * 4 + row % 2 * .5, 1), ry = mod(v * 6, 1);
		const tone = hash$2(mod(column, 4), row) - .5;
		shade = .96 + tone * .09 + fine * .012;
		if (rx < .018 || ry < .03) shade *= .87;
		height = ry < .03 ? -6e-4 : 6e-4 * (1 - ry);
		rough = .79 + tone * .06;
	} else if (surface === SURFACE.glass || surface === SURFACE.litGlass) {
		color = [
			65,
			94,
			112
		];
		shade = .95 + (hash$2(Math.floor(u * 8), Math.floor(v * 16)) - .5) * .04;
		height = 0;
		rough = .24;
	} else if (surface === SURFACE.trim) {
		height = fine * 4e-5;
		rough = .64;
		metal = 0;
		shade = 1 + fine * .01;
	} else if (surface === SURFACE.door) {
		const edge = Math.min(mod(u * 2, 1), 1 - mod(u * 2, 1), mod(v * 3, 1), 1 - mod(v * 3, 1));
		shade = edge < .07 ? .81 : 1 + fine * .012;
		height = edge < .07 ? -.001 : 0;
		rough = .69;
	} else {
		const micro = grain(u, v, 30, 62) - .5, soft = grain(u, v, 2, 4) - .5;
		shade = 1 + soft * .05 + micro * .02 + fine * .008;
		height = micro * 15e-5 + fine * 4e-5;
		rough = .83 + soft * .06 + micro * .03;
	}
	if (quality) {
		const pores = grain(u, v, 80, 160) - .5, mineral = grain(u, v, 12, 24) - .5;
		if (surface === SURFACE.brick || surface === SURFACE.stone) {
			const brick = surface === SURFACE.brick, rows = brick ? 24 : 8, columns = brick ? 4 : 2;
			const row = Math.floor(v * rows), bx = mod(u * columns + row % 2 * .5, 1), by = mod(v * rows, 1);
			const edge = Math.min(bx, 1 - bx, by * .65, (1 - by) * .65);
			const lip = Math.min(1, Math.max(0, edge / (brick ? .035 : .025)));
			height = surface === SURFACE.brick ? -.0016 * (1 - lip) + pores * 35e-5 : -.0012 * (1 - lip) + mineral * 7e-4 + pores * 25e-5;
			shade *= .98 + lip * .02 + mineral * .035 + pores * .025;
			rough = Math.min(.98, rough + pores * .1 + mineral * .05);
		} else if (surface === SURFACE.roof) {
			const row = Math.floor(v * 6), ry = mod(v * 6, 1), rx = mod(u * 4 + row % 2 * .5, 1);
			height = .002 * (1 - ry) - .0015 * (ry < .025 ? 1 : 0) + pores * 3e-4;
			shade *= .97 + mineral * .04 + pores * .025 + Math.min(1, rx / .025) * .03;
			rough = .76 + mineral * .1 + pores * .05;
		} else if (surface === SURFACE.plaster) {
			height = pores * 8e-5 + mineral * 2e-5;
			shade = 1 + pores * .009 + mineral * .006;
			rough = .86 + pores * .08;
		} else if (surface === SURFACE.trim) {
			height = pores * 4e-5;
			rough = .57 + mineral * .06;
		}
	}
	const emission = surface === SURFACE.litGlass ? .68 : 0;
	return {
		rgb: color.map((c) => Math.max(0, Math.min(255, c * shade))),
		height,
		rough,
		metal,
		emission
	};
}
function makeAtlasPixels(quality = false) {
	const factor = quality ? 2 : 1, size = 512 * factor;
	const data = Array.from({ length: 4 }, () => new Uint8ClampedArray(size * size * 4));
	for (let surface = 0; surface < 8; surface++) for (let y = 0; y < 256 * factor; y++) for (let x = 0; x < 128 * factor; x++) {
		const px = x / factor, py = y / factor, p = texel(surface, px, py, quality), hx = texel(surface, px + 1 / factor, py, quality).height - texel(surface, px - 1 / factor, py, quality).height, hy = texel(surface, px, py + 1 / factor, quality).height - texel(surface, px, py - 1 / factor, quality).height;
		const nx = -hx * 220 * factor, ny = hy * 220 * factor, scale = 1 / Math.sqrt(nx * nx + ny * ny + 1);
		const normal = {
			x: nx * scale,
			y: ny * scale,
			z: scale
		};
		const i = (((1 - Math.floor(surface / 4)) * 256 * factor + y) * size + surface % 4 * 128 * factor + x) * 4;
		const emission = [
			162,
			123,
			77
		].map((c) => c * p.emission);
		[
			[...p.rgb, 255],
			[
				(normal.x * .5 + .5) * 255,
				(normal.y * .5 + .5) * 255,
				(normal.z * .5 + .5) * 255,
				255
			],
			[
				255,
				p.rough * 255,
				p.metal * 255,
				255
			],
			[...emission, 255]
		].forEach((rgba, k) => data[k].set(rgba, i));
	}
	return data;
}
function atlasLayers(pixels) {
	const size = Math.sqrt(pixels.length / 4), k = size / 512, width = 120 * k, height = 248 * k, depth = 8;
	const data = new Uint8Array(width * height * depth * 4);
	for (let s = 0; s < depth; s++) for (let y = 0; y < height; y++) {
		const from = (((1 - (s >> 2)) * 256 * k + 252 * k - 1 - y) * size + (s % 4 * 128 + 4) * k) * 4;
		data.set(pixels.subarray(from, from + width * 4), (s * height + y) * width * 4);
	}
	return {
		data,
		width,
		height,
		depth
	};
}
// js/world/building-room.js
const ROOM_SHAPES = `
float roomRect(vec2 p,vec2 lo,vec2 hi) {
  vec2 aa=max(fwidth(p),vec2(.001));
  vec2 mask=smoothstep(lo-aa,lo+aa,p)*(1.0-smoothstep(hi-aa,hi+aa,p));
  return mask.x*mask.y;
}`;
const ROOM_INTERIOR = `
  vec2 roomPixel = fwidth(vRoom.xy);
  float roomFade = (1.0 - smoothstep(100.0, 180.0, length(vViewPosition)))
    * (1.0 - smoothstep(0.14, 0.30, max(roomPixel.x, roomPixel.y))) * step(0.01, vRoom.w);
  if (roomFade > 0.001) {
    vec3 viewer = inverseTransformDirection(glassView, viewMatrix);
    vec3 wallNormal = inverseTransformDirection(normal, viewMatrix);
    vec3 across = normalize(cross(vec3(0.0, 1.0, 0.0), wallNormal));
    vec3 ray = vec3(-dot(viewer, across) / (4.0 * vRoom.w), -viewer.y, max(dot(viewer, wallNormal), 0.06));
    vec2 entry = clamp(vRoom.xy, 0.0001, 0.9999);
    vec2 sides = mix(entry, 1.0 - entry, step(0.0, ray.xy)) / max(abs(ray.xy), vec2(0.0001));
    float roomSeed=vRoom.z, depth=.65+roomSeed*.65;
    float back=depth/ray.z, distanceToWall=min(min(sides.x,sides.y),back);
    vec3 roomHit=vec3(entry,0.0)+ray*distanceToWall;
    float rear=step(back,min(sides.x,sides.y));
    float floorHit=(1.0-rear)*step(sides.y,sides.x)*(1.0-step(0.0,ray.y));
    float ceiling=(1.0-rear)*step(sides.y,sides.x)*step(0.0,ray.y);
    float wallShade=mix(.72,1.0,rear)*(1.0-.36*floorHit)+ceiling*.18;
    float lamp=fract(roomSeed*7.13+.37);
    float occupied=litWindow*uGlassNight*(lamp>.86?.08:lamp>.70?.46:1.0);
    if(vBuilding.w>.1)occupied=vBuilding.z*uGlassNight;
    vec3 daylight=mix(vec3(.13,.15,.15),vec3(.30,.27,.22),roomSeed);
    vec3 light=mix(vec3(.92,.59,.30),vec3(.64,.73,.85),step(.80,roomSeed));
    if(vBuilding.w>.1)light=mix(vec3(.92,.63,.36),vec3(.67,.76,.88),step(.9,vBuilding.w));
    vec3 illumination=daylight*(1.0-.86*uGlassNight)+light*occupied*.76;
    vec3 roomColor=illumination*wallShade;
    float baseboard=1.0-smoothstep(.025,.055,roomHit.y);
    roomColor*=1.0-.20*baseboard*(1.0-floorHit);
    // Floor grain/rug is projected onto the floor, never baked onto the pane.
    float boardAA=1.0-smoothstep(.08,.25,fwidth(roomHit.x)*8.0);
    float boards=.88+.12*smoothstep(.02,.08,fract(roomHit.x*8.0));
    vec3 floorColor=illumination*vec3(.58,.47,.36)*mix(1.0,boards,boardAA);
    float rug=roomRect(roomHit.xz,vec2(.18,.16),vec2(.82,depth*.78));
    roomColor=mix(roomColor,mix(floorColor,floorColor*vec3(.65,.90,1.15),rug*.7),floorHit);
    // Every room hangs its own picture, or none: place, size and colours come from the room's seed (one fixed frame repeated across whole offices).
    vec4 hang=fract(roomSeed*vec4(17.31,41.7,7.77,53.9)+vRoom.xyxy*vec2(3.1,5.7).xyxy);
    vec2 artAt=vec2(mix(.26,.74,hang.x),mix(.55,.67,hang.y)),artHalf=vec2(mix(.06,.20,hang.z),mix(.07,.14,fract(hang.z*9.7)));
    float hung=step(.36,hang.w);
    float picture=roomRect(roomHit.xy,artAt-artHalf,artAt+artHalf)*rear*hung;
    float art=roomRect(roomHit.xy,artAt-artHalf+.022,artAt+artHalf-.022)*rear*hung;
    roomColor=mix(roomColor,illumination*vec3(.24,.22,.19),picture);
    roomColor=mix(roomColor,illumination*(hang.w>.82?vec3(.80,.80,.76):mix(hang.x>.5?vec3(.62,.45,.30):vec3(.66,.60,.42),vec3(.32,.49,.57),hang.y)),art);
    // One depth layer catches parallax before the rear wall, clipped by the room box.
    float layerDepth=depth*(.48+.15*roomSeed), layerT=layerDepth/ray.z;
    vec2 furniture=entry+ray.xy*layerT;
    float furnitureVisible=1.0-step(distanceToWall,layerT);
    float furnishing=roomSeed<.48
      ? roomRect(furniture,vec2(.12,.04),vec2(.82,.26))
      : roomRect(furniture,vec2(.16,.22),vec2(.85,.26))
        +roomRect(furniture,vec2(.20,.03),vec2(.23,.22))
        +roomRect(furniture,vec2(.77,.03),vec2(.80,.22));
    vec3 furnitureColor=illumination*mix(vec3(.35,.44,.42),vec3(.42,.29,.20),roomSeed);
    roomColor=mix(roomColor,furnitureColor,clamp(furnishing*furnitureVisible,0.0,1.0));
    float shelf=roomRect(furniture,vec2(.78,.04),vec2(.94,.65))*step(.48,roomSeed)*furnitureVisible;
    float shelfLine=.58+.42*smoothstep(.02,.055,fract(furniture.y*7.0));
    roomColor=mix(roomColor,illumination*vec3(.33,.27,.20)*shelfLine,shelf);
    float stem=roomRect(furniture,vec2(.64,.26),vec2(.655,.52));
    float shade=roomRect(furniture,vec2(.59,.49),vec2(.71,.57));
    roomColor=mix(roomColor,illumination*vec3(.6,.5,.35),stem*furnitureVisible);
    roomColor=mix(roomColor,illumination*.8+light*occupied*.25,shade*furnitureVisible);
    vec2 shadePoint=entry+ray.xy*min(distanceToWall,.10/ray.z);
    float blind=smoothstep(.52,.58,shadePoint.y+(roomSeed-.6)*.4);
    float curtain=1.0-smoothstep(.17,.23,min(shadePoint.x,1.0-shadePoint.x));
    float covered=roomSeed<.32?curtain:roomSeed>.65?blind:0.0;
    float fabricAA=1.0-smoothstep(.025,.08,max(roomPixel.x,roomPixel.y));
    float pleats=.88+.12*cos(shadePoint.x*62.83),slats=.90+.10*cos(shadePoint.y*100.53);
    vec3 fabric=(vec3(.25,.23,.19)*(1.0-.72*uGlassNight)+light*occupied*.24)
      *mix(1.0,roomSeed<.32?pleats:slats,fabricAA);
    roomColor=mix(roomColor,fabric,covered);
    float edge=min(min(entry.x,1.0-entry.x)*(4.0*vRoom.w),min(entry.y,1.0-entry.y));
    float revealShadow=smoothstep(0.0,.065,edge);
    roomColor*=mix(.44,1.0,revealShadow);
    outgoingLight=mix(outgoingLight,roomColor,roomFade*(1.0-.35*grazing));
    reflectionWeight=mix(reflectionWeight,(.24+.58*grazing)*mix(.60,1.0,revealShadow),roomFade);
  }`;
// js/world/streetscape-state.js
const streetEnvironment = {
	time: { value: 0 },
	regions: { value: new Float32Array([
		0,
		1e6,
		1e6 + 1
	]) }
};
const STREET_WIND = `
float streetGust(float t, vec2 anchor) {
  float envelope = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * 0.27), 2.0);
  return envelope * (sin(t * 1.15 - dot(anchor, vec2(0.045, 0.018))) + 0.18 * sin(t * 2.7));
}`;
// js/world/palette.js
const PALETTE = {
	cream: "#e6dcc4",
	stone: "#9b9b99",
	taupe: "#7d7468",
	roof: "#5a4f4a",
	grass: "#678449",
	pave: "#c2b9a8",
	patch: "#83936a",
	road: "#353b40",
	glass: "#6fb4e0",
	lit: "#f0d99a",
	arch: "#f7f1e2",
	eyeRim: "#d4e8ff",
	eyePod: "#ffe4a8",
	leaf: "#3c8a22",
	trunk: "#6b4f33",
	red: "#d02028",
	dirt: "#86603e",
	oak: "#a27b4c",
	brick: "#a8442f",
	sandstone: "#e0c880",
	concrete: "#c4c4c2",
	gilt: "#b39a64",
	masp: "#c8102e",
	steel: "#6f8fa3",
	ink: "#46505b",
	white: "#f4f1ea",
	sand: "#d4a548",
	sandd: "#b88a35",
	slate: "#3f5a8a",
	navy: "#0f1d4a",
	pearl: "#dfe3e9",
	maroon: "#6b1f2a",
	terracotta: "#c8735a",
	ochre: "#d6a756",
	mint: "#9cc7a8",
	salmon: "#e3a08a",
	skyBlue: "#9bbbd4",
	offWhite: "#ece6da",
	concreteDark: "#8f918d",
	concreteMid: "#aeb0ac",
	redBrown: "#8e3b2e",
	londonStock: "#c9a96b",
	pinkStucco: "#e8b4b8",
	blueStucco: "#a9c4dc",
	mintStucco: "#b9d8c2",
	lemonStucco: "#efe0a0",
	teal: "#5a9aa0",
	bronze: "#8a7356",
	field: "#698655",
	field2: "#8a9a60",
	crop: "#c9b550",
	redSand: "#b5603f",
	hill: "#6d9a4a",
	hedge: "#496a38",
	gravel: "#d8cfb8",
	iron: "#23262b",
	tulip: "#f0c030",
	violet: "#8e5ab8",
	verdigris: "#a6d5c4",
	tileCream: "#ece1c6",
	tileTerra: "#b9704e",
	tileWarm: "#e3d7bb",
	tileStone: "#e9e0cb",
	bloomPink: "#e8559a",
	paverWarm: "#b9ad98"
};
// js/world/fx.js
const off = new Set((typeof location === "undefined" ? "" : new URLSearchParams(location.search).get("fx") ?? "").split(",").filter((s) => s.startsWith("-")).map((s) => s.slice(1)));
const fxOn = (name) => !off.has(name);
!globalThis.matchMedia || globalThis.matchMedia("(min-width: 768px)").matches;
PALETTE.stone, PALETTE.taupe, PALETTE.concrete, PALETTE.tileCream, PALETTE.tileWarm, PALETTE.tileStone;
PALETTE.grass, PALETTE.patch, PALETTE.hill;
const REALISM = !globalThis.matchMedia || globalThis.matchMedia("(min-width: 768px)").matches;
const GROUND_BOUNCE = "vec3(.092, .080, .064)";
const GLASS_REFLECTION = REALISM ? `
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
}` : `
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
// js/world/building-slice-materials.js
let shared;
let landmarkSet;
let legacyMaps;
function makeMaps(quality = false) {
	const factor = quality ? 2 : 1, size = 512 * factor;
	return makeAtlasPixels(quality).map((pixels, i) => {
		const srgb = i === 0 || i === 3 ? THREE.SRGBColorSpace : THREE.NoColorSpace;
		const canvas = document.createElement("canvas");
		canvas.width = canvas.height = size;
		canvas.getContext("2d").putImageData(new ImageData(pixels, size, size), 0, 0);
		const image = i === 3 ? document.createElement("canvas") : canvas;
		if (i === 3) {
			image.width = image.height = 256 * factor;
			image.getContext("2d").drawImage(canvas, 0, 0, image.width, image.height);
		}
		const texture = new THREE.CanvasTexture(image);
		texture.name = [
			"slice-albedo",
			"slice-normal",
			"slice-orm",
			"slice-emissive"
		][i];
		texture.colorSpace = srgb;
		texture.anisotropy = 16;
		if (REALISM) {
			const { data: layerPixels, width, height, depth } = atlasLayers(pixels), layers = new THREE.DataArrayTexture(layerPixels, width, height, depth);
			Object.assign(layers, {
				name: texture.name + "-layers",
				colorSpace: srgb,
				wrapS: THREE.RepeatWrapping,
				wrapT: THREE.RepeatWrapping,
				minFilter: THREE.LinearMipmapLinearFilter,
				magFilter: THREE.LinearFilter,
				generateMipmaps: true,
				anisotropy: 16,
				needsUpdate: true
			});
			texture.userData.layers = layers;
		}
		return texture;
	});
}
const FLOOD_MAX = 8;
const flood = {
	count: { value: 0 },
	box: { value: Array.from({ length: FLOOD_MAX }, () => new THREE.Vector4()) },
	y: { value: Array.from({ length: FLOOD_MAX }, () => new THREE.Vector2()) },
	tone: { value: Array.from({ length: FLOOD_MAX }, () => new THREE.Vector4()) }
};
const FLOOD_GLSL = `uniform int uFloodCount; uniform vec4 uFloodBox[${FLOOD_MAX}]; uniform vec2 uFloodY[${FLOOD_MAX}]; uniform vec4 uFloodTone[${FLOOD_MAX}]; uniform float uFloodNight; varying vec3 vFloodP;
  float floodHash(vec3 c){ return fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  vec3 floodlight(vec3 albedo, vec3 n, bool glass){
    vec3 e = vec3(0.0);
    for (int i = 0; i < ${FLOOD_MAX}; i++) {
      if (i >= uFloodCount) break;
      vec4 b = uFloodBox[i]; if (vFloodP.x < b.x || vFloodP.x > b.y || vFloodP.z < b.z || vFloodP.z > b.w || vFloodP.y > uFloodY[i].y + 0.5) continue;
      vec4 t = uFloodTone[i]; float h = clamp((vFloodP.y - uFloodY[i].x) / max(1.0, uFloodY[i].y - uFloodY[i].x), 0.0, 1.0);
      if (t.w < 0.5) { float face = 0.22 + 0.78 * pow(max(0.0, dot(n, normalize(vec3(0.25, 0.25, 1.0)))), 1.3); // lamps on the street side, below
        e += albedo * t.rgb * (1.0 - 0.8 * smoothstep(0.0, 1.0, h)) * (1.0 + 0.8 * (1.0 - smoothstep(0.0, 0.12, h))) * face * (glass ? 0.3 : 1.0); }
      else if (glass) { float y = vFloodP.y - uFloodY[i].x, base = 1.0 - step(3.2, y), gridY = y - 3.2 * (1.0 - base);
        vec2 bay = vec2(floor((vFloodP.x - b.x) / 1.5), floor(gridY / 3.0)), pane = vec2(fract((vFloodP.x - b.x) / 1.5), fract(gridY / 3.0));
        float side = step(0.0, n.z), r = floodHash(vec3(bay, side)), window = step(0.14, pane.x) * (1.0 - step(0.86, pane.x)) * step(0.18, pane.y) * (1.0 - step(0.78, pane.y));
        e += t.rgb * (window * step(3.2, y) * step(0.58, r) * (0.34 + 0.2 * floodHash(vec3(bay + 7.0, side))) + window * base * step(0.98, r) * 0.08); }
    }
    return e * uFloodNight;
  }`;
function floodShader(shader, glass) {
	Object.assign(shader.uniforms, {
		uFloodCount: flood.count,
		uFloodBox: flood.box,
		uFloodY: flood.y,
		uFloodTone: flood.tone,
		uFloodNight: night
	});
	shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFloodP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFloodP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
	shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\n" + FLOOD_GLSL).replace("#include <opaque_fragment>", `outgoingLight += floodlight(diffuseColor.rgb, inverseTransformDirection(normal, viewMatrix), ${glass});\n#include <opaque_fragment>`);
}
const night = { value: 0 };
const OFFICE_RECESS = `float recessTop=smoothstep(0.76,1.0,vPane.y);
        float recessSide=min(1.0,(1.0-smoothstep(0.0,0.14,vPane.x))+(1.0-smoothstep(0.0,0.14,1.0-vPane.x)));
        outgoingLight*=mix((1.0-0.5*recessTop-0.26*recessSide)*(1.0+(vPane.z-0.5)*0.12),1.0,litWindow*uGlassNight);`;
const FACADE_GRIME = 1;
const FACADE_VARIATION = .07;
const FACADE_DETAIL_NEAR = 14;
const FACADE_GLSL = `
  float sliceHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float sliceNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(sliceHash(i), sliceHash(i + vec2(1.0, 0.0)), f.x), mix(sliceHash(i + vec2(0.0, 1.0)), sliceHash(i + vec2(1.0)), f.x), f.y); }`;
const facadeWeather = (cityWalls, quality) => `
  vec3 facadeN = inverseTransformDirection(normalize(vNormal), viewMatrix);
  float facadeSeed = ${quality ? "vBuilding.w > .1 ? vBuilding.x : " : ""}sliceNoise(vFloodP.xz / 13.0);
  float facadeSeed2 = ${quality ? "vBuilding.w > .1 ? fract(vBuilding.x * 17.31) : " : ""}sliceNoise(vFloodP.xz / 13.0 + 17.3);
  float facadeAlong = dot(vFloodP.xz, normalize(vec2(-facadeN.z, facadeN.x) + 1e-4)); // metres along the wall
  float facadeWall = (1.0 - step(4.5, vSliceSurface)) * step(0.1, abs(vSliceSurface - 2.0)); // plaster/brick/trim/stone, not roof
  ${cityWalls ? "float facadeMoisture = 0.0;" : ""}
  ${quality ? `
    vec2 masonryUV=vec2(facadeAlong,vFloodP.y);
    float brick=1.0-step(.25,abs(vSliceSurface-1.0)), stone=1.0-step(.25,abs(vSliceSurface-4.0));
    float row=floor(masonryUV.y*(brick>0.5?12.0:4.0));
    vec2 unit=vec2(floor(masonryUV.x*(brick>0.5?4.0:2.0)+mod(row,2.0)*.5),row);
    float mineral=sliceHash(unit+vec2(facadeN.x*19.0,facadeN.z*23.0));
    // Subpixel masonry colour noise otherwise shimmers even when geometry has MSAA.
    vec2 mineralFootprint=fwidth(masonryUV*vec2(brick>0.5?4.0:2.0,brick>0.5?12.0:4.0));
    float mineralDetail=1.0-smoothstep(.35,1.0,max(mineralFootprint.x,mineralFootprint.y));
    diffuseColor.rgb*=1.0+(mineral-.5)*(.10*brick+.045*stone)*mineralDetail;
  ` : ""}
  if (facadeWall > 0.5) {
    float v = (facadeSeed - 0.5) * ${FACADE_VARIATION.toFixed(3)}, w = (facadeSeed2 - 0.5) * ${FACADE_VARIATION.toFixed(3)};
    diffuseColor.rgb *= (1.0 + v) * vec3(1.0 + w, 1.0, 1.0 - w);
    float dirt = ${FACADE_GRIME.toFixed(2)} * ${quality ? "(vBuilding.w > .1 ? .35 + vBuilding.y * .9 : .55 + .9 * facadeSeed2)" : "(0.55 + 0.9 * facadeSeed2)"};
    float base = 1.0 - smoothstep(0.0, 2.6, vFloodP.y), damp = 1.0 - smoothstep(0.0, 0.7, vFloodP.y);
    float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum) * vec3(0.93, 0.91, 0.87), 0.22 * base * dirt);
    diffuseColor.rgb *= (1.0 - 0.08 * base * dirt) * mix(vec3(1.0), vec3(0.92, 0.97, 0.89), damp * dirt * 0.5);
    diffuseColor.rgb *= 1.0 - 0.14 * dirt * smoothstep(0.55, 0.95, facadeN.y); // soot on sills, ledges, cornice tops
    ${cityWalls ? "diffuseColor.rgb *= 1.0 - 0.18 * smoothstep(0.35, 0.85, -facadeN.y);" : ""} // recessed undersides and overhangs
    float vertical = 1.0 - smoothstep(0.25, 0.5, abs(facadeN.y));
    float sx = facadeAlong * 1.2, aa = 1.0 - smoothstep(0.25, 0.6, fwidth(sx)); // fade before streaks alias (no shimmer at range)
    float runoff = sliceNoise(vec2(sx, vFloodP.y * 0.09 + facadeSeed * 9.0));
    float streak = smoothstep(0.62, 0.9, runoff);
    float storey = fract((vFloodP.y - 0.85) / 3.0);
    float belowSill = ${cityWalls ? "smoothstep(0.18, 0.86, storey) * (1.0 - smoothstep(0.90, 1.0, storey))" : "1.0 - storey"};
    diffuseColor.rgb *= 1.0 - ${cityWalls ? "0.06" : "0.14"} * dirt * streak * belowSill * vertical * aa * step(0.35, facadeSeed2 + 0.25);
    ${cityWalls ? `
      float dampPatch = smoothstep(0.35, 0.83, runoff) * aa;
      float risingDamp = 1.0 - smoothstep(0.12, 0.45 + dampPatch * 1.2, vFloodP.y);
      float porous = step(0.25, abs(vSliceSurface - 3.0));
      facadeMoisture = clamp((risingDamp * 0.75 + dampPatch * belowSill * 0.12) * vertical * porous, 0.0, 1.0);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.79, 0.78), facadeMoisture);
    ` : ""}
    ${quality && REALISM ? `
    if (vBuilding.w > .6) { // mid/high-rise only (usage .75/1): townhouses (.25) and shops (.5) keep the approved finish
      float ageSeed = fract(vBuilding.x * 31.7);
      vec3 ageStone = vec3(dot(diffuseColor.rgb, vec3(.299, .587, .114))) * mix(vec3(1.04, 1.0, .91), vec3(.97, 1.0, 1.03), ageSeed); // London stock or Portland stone, per lot
      diffuseColor.rgb = mix(diffuseColor.rgb, ageStone, .18 + .08 * facadeSeed2); // chroma pulled 18-26% toward stone
      diffuseColor.rgb *= 1.0 - .15 * (1.0 - smoothstep(.0, 2.8 + 2.4 * ageSeed, vFloodP.y)) * dirt / ${FACADE_GRIME.toFixed(2)}; // dark street-level band
      diffuseColor.rgb *= 1.0 - .10 * smoothstep(.5, .85, runoff) * belowSill * vertical * aa; // rain streaks under every sill
    }` : ""}
  }`;
const FACADE_RELIEF = `
  float masonry = 1.0 - step(0.25, min(abs(vSliceSurface - 1.0), abs(vSliceSurface - 4.0)));
  float plaster = 1.0 - step(0.25, abs(vSliceSurface));
  float relief = 0.75 * masonry + 0.15 * plaster;
  if (relief > 0.0) normal = normalize(normal + (normal - nonPerturbedNormal) * relief);`;
const facadeDetail = (quality) => `
  if (facadeWall > 0.5) {
    float near = 1.0 - smoothstep(${((quality ? 80 : FACADE_DETAIL_NEAR) * .45).toFixed(1)}, ${(quality ? 80 : FACADE_DETAIL_NEAR).toFixed(1)}, length(vViewPosition));
    vec2 q = vec2(facadeAlong, vFloodP.y) * 14.0;
    near *= 1.0 - smoothstep(0.4, 0.9, fwidth(q.x) + fwidth(q.y));
    if (near > 0.0) { float a = sliceNoise(q), b = sliceNoise(q.yx + 5.3);
      vec3 grainT = normalize(cross(facadeN, abs(facadeN.y) < 0.999 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0)));
      vec3 grainB = cross(grainT, facadeN);
      vec3 grain = grainT * (a - 0.5) + grainB * (b - 0.5);
      normal = normalize(normal + (viewMatrix * vec4(grain, 0.0)).xyz * ${quality ? "0.035" : "0.16"} * near); }
  }`;
function metricAtlas(material, cityWalls = false, quality = false) {
	if (quality) material.defaultAttributeValues = {
		...material.defaultAttributeValues,
		aBuilding: [
			0,
			0,
			0,
			0
		]
	};
	material.customProgramCacheKey = () => material.name + (REALISM ? "-layers" : "") + (quality && REALISM && material.name.startsWith("slice-glass") ? "-pane-var-v3" : "") + (cityWalls || material.name === "slice-glass-city" ? "-metric-atlas-v11" : "-metric-atlas-v8") + (quality ? "-construction-v5-entries" : "") + (material.name === "slice-architecture" ? "-world-grain-v1" + (quality && REALISM ? "-age-v1-bounce-v1" : "") : "");
	material.onBeforeCompile = (shader) => {
		if (quality) {
			shader.vertexShader = "attribute vec4 aBuilding; varying vec4 vBuilding;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvBuilding = aBuilding;");
			shader.fragmentShader = "varying vec4 vBuilding;\n" + shader.fragmentShader;
		}
		shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aSurface; varying float vSliceSurface; varying float vSliceY;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSliceSurface = aSurface; vSliceY = (modelMatrix * vec4(position,1.0)).y;");
		shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying float vSliceSurface; varying float vSliceY;
      ${REALISM ? `uniform highp sampler2DArray uSlice_map,uSlice_normalMap,uSlice_roughnessMap,uSlice_metalnessMap,uSlice_emissiveMap;
      vec4 sliceSample(highp sampler2DArray tex,vec2 uv){ return texture(tex,vec3(uv.x,uv.y*.5,floor(vSliceSurface+.5))); }` : `vec4 sliceSample(sampler2D tex,vec2 uv){
        vec2 tile=vec2(mod(vSliceSurface,4.0),floor(vSliceSurface/4.0));
        vec2 scale=vec2(120.0/512.0,124.0/512.0);
        vec2 p=(tile*vec2(128.0,256.0)+4.0+fract(uv/vec2(1.0,2.0))*vec2(120.0,248.0))/512.0;
        return textureGrad(tex,p,dFdx(uv)*scale,dFdy(uv)*scale);
      }`}
      ${FACADE_GLSL}`);
		if (REALISM) {
			for (const slot of [
				"map",
				"normalMap",
				"roughnessMap",
				"metalnessMap",
				"emissiveMap"
			]) if (material[slot]) shader.uniforms["uSlice_" + slot] = { value: material[slot].userData.layers };
		}
		const architecture = material.name === "slice-architecture";
		if (architecture) {
			material.defaultAttributeValues = {
				...material.defaultAttributeValues,
				aFlutter: [0]
			};
			shader.uniforms.uStreetTime = streetEnvironment.time;
			shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute float aFlutter; uniform float uStreetTime;\n" + STREET_WIND).replace("#include <begin_vertex>", `#include <begin_vertex>
          if (aFlutter > 0.0) {
          vec2 anchor = (modelMatrix * vec4(position, 1.0)).xz;
          transformed.y += aFlutter * 0.012 * streetGust(uStreetTime, anchor);
          transformed.x += aFlutter * 0.006 * streetGust(uStreetTime, anchor); }`);
		}
		for (const chunk of [
			"map_fragment",
			"normal_fragment_maps",
			"roughnessmap_fragment",
			"metalnessmap_fragment",
			"emissivemap_fragment"
		]) {
			const code = THREE.ShaderChunk[chunk].replace(/texture2D\(\s*(map|normalMap|roughnessMap|metalnessMap|emissiveMap)\s*,\s*(v\w+Uv)\s*\)/g, REALISM ? "sliceSample( uSlice_$1, $2 )" : "sliceSample( $1, $2 )");
			let finish = "";
			if (architecture && chunk === "normal_fragment_maps") finish = (cityWalls ? FACADE_RELIEF : "") + facadeDetail(quality);
			if (quality && cityWalls && chunk === "map_fragment") finish = `
        float spandrel=(1.0-step(.25,abs(vSliceSurface-2.0)))*(1.0-smoothstep(.25,.6,abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.058,.080,.112),spandrel);`;
			if (cityWalls && chunk === "roughnessmap_fragment") finish = "\nroughnessFactor *= 1.0 - 0.23 * facadeMoisture;" + (quality ? `
        float frameFinish=(1.0-step(.25,abs(vSliceSurface-3.0)))*(1.0-smoothstep(.24,.65,dot(vColor.rgb,vec3(.2126,.7152,.0722))));
        roughnessFactor=mix(roughnessFactor,.42,spandrel);
        roughnessFactor=mix(roughnessFactor,.30,frameFinish);` : "");
			if (quality && cityWalls && chunk === "metalnessmap_fragment") finish = "\nmetalnessFactor=mix(metalnessFactor,.35,spandrel);metalnessFactor=mix(metalnessFactor,.48,frameFinish);";
			if (quality && material.name.startsWith("slice-glass") && chunk === "roughnessmap_fragment") finish = `
        roughnessFactor*=mix(.82,1.16,vBuilding.w>.1?vBuilding.y:sliceHash(floor(vFloodP.xz/9.0)+floor(vSliceY/3.0)));`;
			if (chunk === "emissivemap_fragment" && material.name.startsWith("slice-glass") && material.name !== "slice-glass-landmark") finish = `
        { vec2 cell = floor(vMapUv / vec2(1.0, 2.0));
          float h = fract(sin(dot(cell + floor(vFloodP.xz / 13.0), vec2(12.9898, 78.233))) * 43758.5453);
          ${material.name === "slice-glass-city" ? "if (vRoom.w > 0.0) h = vRoom.z;" : ""}
          float k = fract(h * 7.13 + 0.37);
          vec3 tone = mix(vec3(1.0, 0.88, 0.76), vec3(0.89, 0.94, 1.0), smoothstep(0.76, 0.96, h));
          totalEmissiveRadiance *= tone * (k > 0.86 ? 0.1 : k > 0.7 ? 0.6 : 1.0) * smoothstep(0.12 + 0.22 * h, 0.42 + 0.22 * h, uGlassNight); }`;
			if (quality && material.name.startsWith("slice-glass") && chunk === "emissivemap_fragment") finish += `
        if(vBuilding.w>.1){
          vec3 propertyLight=mix(vec3(.72,.50,.27),vec3(.55,.64,.78),step(.9,vBuilding.w));
          float towerLit=1.0;
          if(${REALISM}&&vBuilding.w>.9){ // offices/towers: per-window tone and ~30% of occupied cells dark, so lit floors break into Copan-like scattered windows
            float wh=fract(sin(dot(floor(vMapUv/vec2(1.0,2.0))+vBuilding.x*97.0,vec2(41.3,17.9)))*43758.5453);
            ${material.name === "slice-glass-city" ? "if(vRoom.w>0.0)wh=fract(vRoom.z*91.7+vBuilding.x*13.1);" : ""} // batched city panes carry local UVs: use their world-anchored pane seed
            float wk=fract(wh*7.13+.37);
            propertyLight=wk<.45?vec3(.76,.54,.30):wk<.8?vec3(.58,.63,.72):vec3(.82,.46,.20); // warm task light, cool LED, amber blind
            towerLit=step(.3,wh)*(.55+.6*fract(wh*13.7));
          }
          totalEmissiveRadiance=propertyLight*vBuilding.z*.7*towerLit*smoothstep(.15,.55,uGlassNight);
        }`;
			shader.fragmentShader = shader.fragmentShader.replace(`#include <${chunk}>`, code + finish);
		}
		if (architecture) shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      ${facadeWeather(cityWalls, quality)}`);
		if (cityWalls) {
			shader.uniforms.uEntryNight = night;
			shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uEntryNight;").replace("#include <opaque_fragment>", `
          float entry = (1.0 - step(0.25, abs(vSliceSurface - 7.0))) * (1.0 - smoothstep(2.0, 2.8, vFloodP.y));
          outgoingLight += vec3(0.10, 0.055, 0.025) * entry * smoothstep(0.3, 0.7, uEntryNight) * step(0.45, facadeSeed);
          #include <opaque_fragment>`).replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(mix(8.0, 0.05, smoothstep(0.3, 0.7, uEntryNight))));");
		}
		if (material.name === "slice-glass-office") shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aPane; varying vec3 vPane;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPane = aPane;");
		if (material.name.startsWith("slice-glass")) {
			const office = material.name === "slice-glass-office";
			const rooms = material.name === "slice-glass-city" || office;
			const cityLighting = material.name !== "slice-glass-landmark";
			if (rooms) shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aRoom; varying vec4 vRoom;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRoom = aRoom;");
			shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { vec2 c=floor(vMapUv/vec2(1.0,2.0)); float h=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);
          ${rooms ? "if (vRoom.w > 0.0) h = vRoom.z;" : ""}
          float k=fract(h*7.13+0.37), curtain=fract(h*13.7+0.11);
          vec3 tone=curtain<0.5?vec3(1.0,0.97+0.06*h,0.92+0.14*h):curtain<0.75?vec3(1.0,0.86,0.7):curtain<0.9?vec3(0.86,0.92,1.0):vec3(1.0,0.8,0.78); // warm, amber blind, cool TV/LED, rose curtain
          totalEmissiveRadiance*=(0.88+0.24*h)*tone*(k>0.86?0.1:k>0.7?0.6:1.0); }`);
			shader.uniforms.uGlassNight = night;
			shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
uniform float uGlassNight;
${office ? "varying vec3 vPane;" : ""}
${rooms ? "varying vec4 vRoom;" + ROOM_SHAPES : ""}
${GLASS_REFLECTION}`);
			shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
        vec3 glassView=normalize(vViewPosition);
        float grazing=pow(1.0-clamp(dot(normal,glassView),0.0,1.0),2.8);
        vec3 reflected=inverseTransformDirection(reflect(-glassView,normal),viewMatrix);
        float litWindow=${quality ? "vBuilding.w>.1?smoothstep(.08,.3,vBuilding.z):" : ""}1.0-step(0.25,abs(vSliceSurface-5.0));
        float reflectionWeight=(0.38+grazing*0.36)*(1.0-uGlassNight*litWindow*${cityLighting ? "0.68" : "0.82"})*(0.8+0.4*sliceNoise(vFloodP.xz/13.0+31.0)); // per-building glass reflectivity
        vec3 paneTint=vColor.rgb/max(dot(vColor.rgb,vec3(.3333)),.01); // per-lot glass family tints the sky reflection too
        ${rooms ? ROOM_INTERIOR : ""}
        float frameContact=1.0;
        ${rooms && quality ? `
        if(vRoom.w>.01&&vBuilding.w>.1){
          float edge=min(min(vRoom.x,1.0-vRoom.x)*4.0*vRoom.w,min(vRoom.y,1.0-vRoom.y));
          float readable=1.0-smoothstep(.04,.12,max(fwidth(vRoom.x),fwidth(vRoom.y)));
          frameContact=1.0-.20*(1.0-smoothstep(.012,.07,edge))*readable;
        }` : ""}
        // Day variety without touching shape: each building reflects a slightly different sky (teal, blue, warm grey) and each pane catches a little more or less light.
        float glassBld=sliceNoise(vFloodP.xz/13.0+57.0);
        float glassPane=fract(sin(dot(floor(vMapUv/vec2(1.0,2.0)),vec2(41.3,17.9)))*43758.5453);
        vec3 glassVar=mix(vec3(.80,.97,1.05),vec3(1.10,1.0,.86),glassBld)*(.88+.24*glassPane);
        outgoingLight=mix(outgoingLight,glassReflection(reflected,uGlassNight)*mix(vec3(1.0),paneTint,.85)*frameContact*glassVar,reflectionWeight);${quality && REALISM ? `
        if(vBuilding.w>.6){ // mid/high-rise glass only (townhouse panes keep the approved look): per-pane value and hue, a sky gradient up the facade, a few blinds and open sashes
          float gSeed=${rooms ? "vRoom.w>0.0?fract(vRoom.z*57.3+.21):" : ""}glassPane; // batched city panes have local UVs, so use their world-anchored seed
          float gp=fract(gSeed*31.7+.13),gq=fract(gSeed*7.7+.41);
          outgoingLight*=mix(vec3(.9,1.0,1.08),vec3(1.08,1.0,.88),gp)*(.74+.44*gq)*(.88+.2*smoothstep(0.0,60.0,vFloodP.y));
          float blind=step(.86,gp)*(1.0-uGlassNight)*(1.0-litWindow*uGlassNight);
          outgoingLight=mix(outgoingLight,vec3(dot(outgoingLight,vec3(.3333)))*vec3(1.18,1.06,.88),blind*.7);
          outgoingLight*=1.0-.5*step(.975,gq)*(1.0-uGlassNight);
        }` : ""}
        // Grid variety per building (stable hash of its 13 m column, no per-instance id): about half carry opaque spandrel floors, a third carry solid piers, and the mullion width differs, so towers stop sharing one window grid.
        {
          vec2 gCell=floor(vMapUv/vec2(1.0,2.0)), gLocal=fract(vMapUv/vec2(1.0,2.0));
          float gA=fract(glassBld*57.3), gB=fract(glassBld*23.7+.31), gC=fract(glassBld*91.1+.77);
          float bandN=3.0+floor(gA*4.0), pierN=3.0+floor(gB*3.0);
          float spandrel=step(.5,gB)*step(bandN-1.0,mod(gCell.y+floor(gC*7.0),bandN));
          float pier=step(.66,gC)*step(pierN-1.0,mod(gCell.x+floor(gA*9.0),pierN));
          float mull=.02+.1*gA*gA, frame=1.0-smoothstep(mull,mull+.035,min(min(gLocal.x,1.0-gLocal.x)*1.6,min(gLocal.y,1.0-gLocal.y)));
          float gSolid=max(spandrel,pier)*(1.0-litWindow*uGlassNight*.85);
          vec3 panel=outgoingLight*vec3(.62,.6,.58)+vec3(.02,.018,.016);
          outgoingLight=mix(outgoingLight,panel,gSolid*.8);
          outgoingLight*=1.0-frame*(.18+.2*gB);
        }
        ${office ? OFFICE_RECESS : ""}
        #include <opaque_fragment>`);
		}
		if (architecture && quality && REALISM) shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
      #if NUM_DIR_LIGHTS > 0
      if(vBuilding.w>.6) outgoingLight+=diffuseColor.rgb*directionalLights[0].color*${GROUND_BOUNCE}*(.5-.5*inverseTransformDirection(normal,viewMatrix).y);
      #endif
      #include <opaque_fragment>`);
		floodShader(shader, material.name.startsWith("slice-glass"));
	};
	return material;
}
function materialSet(landmark, quality = !landmark) {
	if (typeof document === "undefined") return {
		architecture: {
			name: "slice-architecture",
			userData: {}
		},
		glass: {
			name: landmark ? "slice-glass-landmark" : "slice-glass",
			userData: {}
		}
	};
	const [map, normalMap, orm, emissiveMap] = quality ? makeMaps(true) : legacyMaps ??= makeMaps();
	const architecture = metricAtlas(new THREE.MeshStandardMaterial({
		name: "slice-architecture",
		vertexColors: true,
		map,
		normalMap,
		normalScale: new THREE.Vector2(.65, .65),
		roughnessMap: orm,
		metalnessMap: orm,
		roughness: 1,
		metalness: 1
	}), !landmark, quality);
	const glass = metricAtlas(new THREE.MeshStandardMaterial({
		name: landmark ? "slice-glass-landmark" : "slice-glass",
		vertexColors: true,
		map,
		roughness: .24,
		metalness: 0,
		emissiveMap
	}), false, quality);
	glass.userData = {
		analyticReflection: true,
		glow: true,
		glowColor: new THREE.Color("#fff2dc"),
		glowK: REALISM ? landmark && fxOn("chambers") ? 6 : 1.3 : 1.05,
		uNight: night
	};
	return {
		architecture,
		glass
	};
}
function townhouseMaterials({ landmark = false } = {}) {
	if (landmark) return landmarkSet ??= materialSet(true);
	return shared ??= materialSet(false);
}
const hash3 = (x, y, z) => {
	const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
	return n - Math.floor(n);
};
function addRoomCoordinates(geometry, worldX, worldZ) {
	const { position, normal } = geometry.attributes;
	const packed = new Uint16Array(position.count * 4), max = 65535;
	for (let q = 0; !geometry.index && q + 5 < position.count; q += 6) {
		if (Math.abs(normal.getY(q)) > .04) continue;
		const nx = normal.getX(q), nz = normal.getZ(q), n = Math.hypot(nx, nz);
		if (n < .99) continue;
		const ax = nz / n, az = -nx / n, plane = nx * position.getX(q) + nz * position.getZ(q);
		let left = 1e400, right = -1e400, bottom = 1e400, top = -1e400, planar = true;
		for (let i = q; i < q + 6; i++) {
			const x = position.getX(i), y = position.getY(i), z = position.getZ(i), u = ax * x + az * z;
			planar &&= Math.abs(nx * x + nz * z - plane) < .003;
			left = Math.min(left, u);
			right = Math.max(right, u);
			bottom = Math.min(bottom, y);
			top = Math.max(top, y);
		}
		const w = right - left, h = top - bottom;
		if (!planar || w < .2 || h < .2) continue;
		const center = (left + right) * .5;
		const seed = hash3(Math.round((worldX + ax * center + nx * plane) * 4), Math.round((bottom + top) * 2), Math.round((worldZ + az * center + nz * plane) * 4));
		const aspect = THREE.MathUtils.clamp(w / h, .25, 4) * max / 4;
		let corners = 0;
		for (let i = q; i < q + 6; i++) {
			const u = (ax * position.getX(i) + az * position.getZ(i) - left) / w, v = (position.getY(i) - bottom) / h;
			if (Math.max(Math.min(u, 1 - u), Math.min(v, 1 - v)) > .015) {
				corners = 0;
				break;
			}
			corners |= 1 << Math.round(u) + 2 * Math.round(v);
			packed[i * 4] = Math.round(u * max);
			packed[i * 4 + 1] = Math.round(v * max);
			packed[i * 4 + 2] = Math.round(seed * max);
			packed[i * 4 + 3] = Math.round(aspect);
		}
		if (corners !== 15) packed.fill(0, q * 4, (q + 6) * 4);
	}
	geometry.setAttribute("aRoom", new THREE.BufferAttribute(packed, 4, true));
}
// js/world/building-character.js
const hash$1 = (id) => {
	let n = 0x811c9dc5;
	for (const c of id) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
	return n;
};
const regionalStoneTints = {
	paulista: [
		[
			1.12,
			1.04,
			.91
		],
		[
			1.02,
			1.03,
			1
		],
		[
			.94,
			.92,
			.85
		]
	],
	london: [
		[
			1.03,
			1,
			.94
		],
		[
			.92,
			.94,
			.96
		],
		[
			1.08,
			1.04,
			.98
		]
	],
	countryside: [
		[
			1,
			1.05,
			.95
		],
		[
			.93,
			.97,
			.9
		],
		[
			.88,
			.91,
			.88
		]
	],
	glasgow: [
		[
			1.1,
			1.05,
			.93
		],
		[
			.98,
			.96,
			.87
		],
		[
			.91,
			.93,
			.9
		],
		[
			1.14,
			1.09,
			.97
		]
	]
};
function regionalStoneTint(region, seed = 0) {
	const palette = regionalStoneTints[region];
	return palette ? palette[Math.abs(Math.floor(seed / 11)) % palette.length] : [
		1,
		1,
		1
	];
}
function buildingCharacter(plot, kind, region = "london") {
	const id = hash$1(plot.id), seed = (id % 65534 + 1) / 65535;
	const frames = {
		paulista: [
			.86,
			.85,
			.78
		],
		london: [
			.78,
			.76,
			.7
		],
		glasgow: [
			.84,
			.75,
			.62
		],
		countryside: [
			.72,
			.77,
			.73
		]
	};
	const doors = [
		[
			.54,
			.85,
			1.18
		],
		[
			.58,
			1.12,
			.74
		],
		[
			1.25,
			.57,
			.44
		],
		[
			.72,
			.72,
			.75
		]
	];
	return {
		seed,
		wear: .2 + id % 101 / 100 * .6,
		usage: kind === "townhouse" || kind === "terrace" ? .25 : kind === "shop" ? .5 : kind === "office" || kind === "tower" ? 1 : .75,
		frame: frames[region] ?? frames.london,
		door: doors[Math.floor(id / 7) % doors.length],
		roofVariant: Math.floor(id / 17) % 3,
		display: Math.floor(id / 23) % 3,
		curtain: Math.floor(id / 31) % 3
	};
}
function windowOccupation(character, along, y, face = 0) {
	if (character.usage === .5 && y < 3) return [
		.55,
		.72,
		.85
	][character.display];
	const floor = Math.floor((y - .2) / 3.2), office = character.usage === 1;
	const room = office ? 0 : Math.floor(along / 2.8);
	const key = `${Math.round(character.seed * 65535)}:${floor}:${room}`;
	const n = hash$1(office ? key : `${key}:${face}`) % 100;
	const [dark, dim, warm] = office ? [
		48,
		65,
		88
	] : [
		22,
		50,
		80
	];
	return n < dark ? .04 : n < dim ? .22 : n < warm ? .55 : .8;
}
function exposedFaces(plot, neighbors = []) {
	const faces = {
		west: true,
		east: true,
		back: true,
		front: true
	};
	for (const q of neighbors) {
		if (q.id === plot.id) continue;
		if (Math.abs(q.z - plot.z) < (q.depth + plot.depth) / 2 - .05) {
			if (Math.abs(q.x - q.width / 2 - (plot.x + plot.width / 2)) < .5) faces.east = false;
			if (Math.abs(q.x + q.width / 2 - (plot.x - plot.width / 2)) < .5) faces.west = false;
		}
		if (Math.abs(q.x - plot.x) < (q.width + plot.width) / 2 - .05) {
			if (Math.abs(q.z - q.depth / 2 - (plot.z + plot.depth / 2)) < .5) faces.front = false;
			if (Math.abs(q.z + q.depth / 2 - (plot.z - plot.depth / 2)) < .5) faces.back = false;
		}
	}
	return faces;
}
// js/content.js
const stops = [
	{
		id: "hero",
		section: "hero",
		year: "HELLO",
		country: "BR"
	},
	{
		id: "puc",
		section: "journey",
		year: "2003",
		country: "BR",
		brand: {
			initials: "PUC",
			color: "#1e3a8a"
		}
	},
	{
		id: "arizona",
		section: "journey",
		year: "2011",
		country: "BR",
		brand: {
			initials: "AP",
			color: "#b91c1c"
		}
	},
	{
		id: "insane",
		section: "journey",
		year: "2012",
		country: "BR",
		brand: {
			initials: "IG",
			color: "#7b2cbf"
		}
	},
	{
		id: "taqtile",
		section: "journey",
		year: "2014",
		country: "BR",
		brand: {
			initials: "TQ",
			color: "#0e7490"
		}
	},
	{
		id: "mira",
		section: "journey",
		year: "2017",
		country: "BR",
		brand: {
			initials: "ME",
			color: "#c2410c"
		}
	},
	{
		id: "reclame",
		section: "journey",
		year: "2017",
		country: "BR",
		brand: {
			initials: "RA",
			color: "#15803d"
		}
	},
	{
		id: "move",
		section: "journey",
		year: "2019",
		country: "UK"
	},
	{
		id: "millimetric",
		section: "journey",
		year: "2020",
		country: "UK",
		brand: {
			initials: "MM",
			color: "#2b59c3"
		}
	},
	{
		id: "xdesign",
		section: "journey",
		year: "2020",
		country: "UK",
		brand: {
			initials: "XD",
			color: "#be123c"
		}
	},
	{
		id: "olm",
		section: "journey",
		year: "2021",
		country: "UK",
		brand: {
			initials: "OLM",
			color: "#0f766e"
		}
	},
	{
		id: "toGlasgow",
		section: "journey",
		year: "2023",
		country: "UK",
		milestone: true
	},
	{
		id: "glasgow",
		section: "journey",
		year: "2023",
		country: "UK",
		brand: {
			initials: "OLM",
			color: "#0f766e"
		}
	},
	{
		id: "tribal",
		section: "journey",
		year: "2024",
		current: true,
		country: "UK",
		brand: {
			initials: "TW",
			color: "#e2001a"
		}
	},
	{
		id: "backLondon",
		section: "journey",
		year: "2024",
		country: "UK",
		milestone: true
	},
	{
		id: "stack",
		section: "stack",
		year: "STACK",
		country: "UK"
	},
	{
		id: "articles",
		section: "articles",
		year: "WRITE",
		country: "UK"
	},
	{
		id: "repos",
		section: "repos",
		year: "CODE",
		country: "UK"
	},
	{
		id: "recs",
		section: "recs",
		year: "KIND",
		country: "UK"
	},
	{
		id: "contact",
		section: "contact",
		year: "NOW",
		country: "UK"
	}
];
const LANG_COLOR = {
	Java: "#b07219",
	Kotlin: "#a97bff",
	Go: "#00add8",
	Groovy: "#4298b8"
};
[{
	name: "quarkus-fault-tolerance",
	lang: "Java · Quarkus"
}, {
	name: "kerno-kotlin-challenge",
	lang: "Kotlin · Quarkus · Kafka"
}].map((r) => ({
	...r,
	url: `https://github.com/samuelcatalano/${r.name}`,
	color: LANG_COLOR[r.lang.split(" · ")[0]]
}));
const stack = [
	{
		id: "core",
		color: "#d4352e",
		items: [
			"Java",
			"Spring Boot",
			"Quarkus",
			"JUnit · Mockito"
		]
	},
	{
		id: "messaging",
		color: "#1f3fbf",
		items: [
			"Kafka",
			"Debezium",
			"ActiveMQ",
			"SNS/SQS"
		]
	},
	{
		id: "cloud",
		color: "#0c7a3d",
		items: [
			"AWS Lambda",
			"Docker",
			"Kubernetes",
			"Terraform"
		]
	},
	{
		id: "data",
		color: "#4a4640",
		items: [
			"PostgreSQL",
			"MySQL",
			"MongoDB",
			"Cassandra"
		]
	}
].flatMap((g) => g.items);
const i18n = {
	en: {
		ui: {
			nav: {
				journey: "Journey",
				stack: "Stack",
				articles: "Writing",
				repos: "Code",
				recs: "Recommendations",
				contact: "Contact"
			},
			controlAuto: "Guided Tour",
			controlQuick: "Auto Ride",
			controlOptions: "Options",
			controlHide: "Hide the Interface",
			more: "More",
			controlPhoto: "Save Postcard",
			controlSound: "City Sound",
			controlMusic: "Music",
			music: "Music: an original score that follows the journey",
			controlVoice: "Stop Announcements",
			theme: "Switch Between Day and Night",
			auto: "Guided tour: stops at each career stop for a few seconds, then drives on",
			sound: "Sound: city, weather and traffic",
			photo: "Save a postcard of this view",
			progressEmpty: "Start with the first stop · auto ride ≈ {quick} s",
			nextStop: "Next stop",
			ticketSince: "since {year}",
			ticketStops: "{n} stops",
			ticketStopOne: "{n} stop",
			voice: "Voice: announce each stop",
			speak: "Now arriving at {title}. Please mind the gap.",
			svcAll: "Good service on all lines",
			speakTour: "Now arriving at {title}. {role}. {dates}. Please mind the gap.",
			speakChange: "Change here for {place}.",
			speakEnd: "This vehicle terminates here. All change, please.",
			dateTo: "to",
			tabWaiting: "{route} · Waiting at {place}",
			speakStart: "Hold tight, please!",
			speakEndNight: "This N83 terminates here. Last vehicle of the night: all change.",
			speakLang: "This vehicle now speaks English.",
			speakRain: "Delays due to rain.",
			greetMorning: "Good morning.",
			greetAfternoon: "Good afternoon.",
			greetEvening: "Good evening.",
			stopRequest: "Request Stop",
			speakCalling: "This is the {route}, calling at {a}, {b} and {c}.",
			quickProgress: "Auto ride: {count}/{total} main stops",
			reset: "Start the Route Again",
			resetConfirm: "Clear your progress for this visit?",
			foundHint: {
				hide: "Press H to hide the panel.",
				postcard: "Save a postcard of this view."
			},
			recap: {
				title: "Return ticket",
				stops: "Stops",
				cities: "Cities",
				tools: "Tools seen",
				found: "Found",
				skipped: "Skipped the ride? The {total} career stops are waiting.",
				route: "Career route stops",
				visited: "Visited",
				notVisited: "Not visited"
			},
			found: {
				hide: "Found it: the city without the panel.",
				postcard: "Found it: a postcard for the passport."
			},
			lang: "Switch Language",
			zones: {
				br: "Brazil",
				uk: "United Kingdom"
			},
			cities: {
				sp: "São Paulo",
				ldn: "London",
				gla: "Glasgow"
			},
			ongoing: "now",
			arriving: "Now arriving",
			quick: "Auto ride: one steady drive through the whole route, with no stops",
			hide: "Hide the interface and see the city",
			hideShort: "Hide the Interface",
			show: "Show the Interface",
			passport: "Passport",
			progress: "{count} of {total} career stops visited",
			finalStop: "Final stop",
			finishComplete: "You visited all {total} career stops. Thanks for riding.",
			finishContinue: "You visited {count} of {total} career stops. The full route is in Journey.",
			credits: {
				link: "Credits and How It Was Made",
				title: "Credits",
				intro: "Third-party 3D models, used under their licences and converted, merged and compressed for the web.",
				built: "How it was made",
				items: [
					"Plain HTML, CSS and ES modules, bundled for static hosting by Vite.",
					"Three.js draws the city: instanced buildings that gain detail up close, and authored landmarks.",
					"Automated tests run on every push.",
					"The buses, buildings and landmarks are original work; people use CC0 base meshes."
				],
				close: "Close"
			},
			led: {
				welcomeBack: "Welcome back",
				notInService: "Not in service",
				warm: "Engine warming up",
				allAboard: "All aboard",
				eta: "{place} · ~{min} min",
				gap: "Mind the gap",
				rain: "Delayed: rain",
				end: "All change",
				stop: "Stop requested",
				horn: "Beep beep",
				final: "Final stop. Thanks for riding",
				count: "Stops {count}/{total}",
				found: "Found something"
			},
			clock: "London right now",
			photoSaved: "Postcard saved",
			ticket: {
				save: "Save Ticket",
				saved: "Ticket saved"
			},
			dev: {
				title: "Journey engine",
				live: "Live",
				close: "Close the developer view",
				open: "Open the developer view (D)",
				fps: "FPS",
				frame: "Frame time",
				calls: "Draw calls",
				tris: "Triangles",
				renderer: "Renderer",
				status: "Status",
				state: {
					smooth: "Smooth",
					steady: "Steady",
					heavy: "Heavy",
					idle: "Idle"
				},
				graph: "Recent frames",
				budget: "60 fps budget",
				rows: {
					streaming: "City streaming",
					chunks: "City chunks",
					detailed: "Detailed cells",
					lods: "Landmark LODs",
					shaders: "Shader programs",
					buffers: "Geometries · textures on GPU",
					gpu: "GPU",
					resolution: "Render size",
					ready: "City ready",
					settled: "All assets loaded"
				},
				building: "Building",
				idle: "Idle",
				chunksValue: "{near} near · {total} total",
				hint: "Measured live on this device. Press D to close."
			},
			loading: "Warming up the vehicle…",
			intro: {
				owner: "Samuel Catalano",
				ticket: "Travel ticket",
				ticketReturn: "Return ticket",
				validated: "Validated {time}",
				routeLabel: "Career route",
				ticketNumber: "Ticket No. 0083",
				passenger: "Passenger: you",
				stages: {
					vehicles: "Painting the buses…",
					landmarks: "Raising the landmarks…",
					npc: "Sending the crowd out…",
					buildings: "Building the skyline…",
					vegetation: "Planting the trees…",
					city: "Setting the scene…",
					facades: "Finishing the facades…"
				},
				photo: "Photographing {city}…",
				touches: "Final touches…",
				tips: [
					"Press H to hide the panel and see the city.",
					"Choose Guided tour and the bus drives itself.",
					"Auto ride drives the whole route in one steady pass, with no stops.",
					"Click a year on the line to jump straight there.",
					"Every stop has a button to save a postcard of the view."
				],
				ready: "All aboard",
				start: "Start the Journey",
				loadingBtn: "Preparing your journey…",
				loadingProgress: "Loading {stage} · {percent}%",
				firstVisit: "First journey",
				finishing: "Getting ready to depart…",
				loaded: "Ready to depart.",
				greet: {
					morning: "Good morning",
					afternoon: "Good afternoon",
					evening: "Good evening"
				},
				eyebrow: "The career journey",
				direct: "Professional profile",
				skipCv: "Skip to CV / Summary",
				turn: "Scroll to turn the years",
				t_turn: "Drag to turn the years",
				resume: "Resume",
				from: "From",
				via: "Via",
				to: "To",
				cv: "CV",
				title: "Every career has a journey",
				sub: "Senior backend & platform engineer, 17+ years: from São Paulo to the UK.",
				hint: "Scroll down to move forward, up to go back.",
				keyboardHint: "Or use {←} {→}",
				t_hint: "Swipe to drive",
				skip: "Skip",
				d1: "São Paulo",
				d2: "London",
				d3: "Glasgow"
			},
			scrollHint: {
				page: "Page",
				pageAction: "Scroll to move the bus",
				panel: "Panel",
				panelAction: "Scroll to read"
			},
			navLabel: "Sections",
			beforeLondon: "Before London",
			present: "Present",
			skip: "Skip to content",
			footer: "Designed and built by Samuel Catalano.",
			signpost: {
				saoPaulo: "São Paulo",
				london: "London",
				km: "9,480 km"
			},
			controlHowTo: "How to use this site",
			opening: {
				card: ["Every career", "has a journey"],
				skip: "Skip intro"
			},
			onboarding: {
				boardGroup: "Passenger guide",
				guide: "Show me around",
				explore: "Explore on my own",
				brand: "Passenger Guide",
				region: "Route 83 passenger guide",
				step: "Step {n} of {total}",
				next: "Next",
				last: "Finish",
				back: "Back",
				skip: "Skip tour",
				gotIt: "Got it",
				closeTip: "Dismiss tip",
				done: "Done",
				steps: {
					move: {
						title: "Let’s get moving",
						body: "Scroll to drive forward, scroll back to reverse. The arrow keys work too.",
						cue: "Scroll down or press →"
					},
					stops: {
						title: "Every stop tells a story",
						body: "Each stop is a chapter of my career. Open Journey to meet the first one."
					},
					time: {
						title: "Travel through time",
						body: "Pick any chapter to jump straight to it. The counter beside Journey tracks the stops you have seen."
					},
					ride: {
						title: "Enjoy the ride",
						body: "Let the bus drive with one of these, or keep driving yourself. Try one, or press Next.",
						modes: [[
							"auto",
							"Auto Ride",
							"one steady pass, no stops"
						], [
							"guided",
							"Guided Tour",
							"stops at every chapter"
						]]
					},
					city: {
						title: "Enjoy the city",
						body: "Press H to hide the interface and watch the city. Press H or Esc to bring it back.",
						bodyHidden: "The city is yours. Press H, Esc or this button to bring the interface back."
					}
				},
				pass: {
					title: "Route 83 — Passenger Pass",
					stamp: "Ready to explore",
					line: "Orientation complete.",
					route: "{stops} stops. Three cities. One career journey.",
					tools: "Options holds postcards, city sound and announcements. Day or night and language sit beside it.",
					cv: "Download CV",
					go: "Continue my journey"
				},
				tips: {
					stopRequest: "Press B to request the next stop.",
					postcard: "Like this view? Options → Save Postcard keeps it.",
					night: "Prefer the night bus? Switch day and night here.",
					weather: "The weather is drawn at random on every visit. Chance of rain: 25% in São Paulo, 45% in London, 70% in Glasgow.",
					lang: "This site also speaks Portuguese.",
					stack: "Pick a tool to see where I used it.",
					writing: "Articles open on Medium in a new tab.",
					code: "Repositories open on GitHub in a new tab.",
					contact: "Pick a reason and your mail app opens with a draft."
				}
			}
		},
		sections: {
			hero: {
				title: "Samuel Catalano",
				role: "Senior Software Engineer",
				value: "Backend engineer for systems that keep working after launch.",
				proof: "Samuel is a committed, serious and extremely responsible professional.",
				tagline: "Ranked #1 Software Engineer in the world according to my parents.",
				availability: "Now boarding: backend and platform conversations. Plenty of seats upstairs.",
				facts: [
					{
						label: "Experience",
						value: "17+ years building software"
					},
					{
						label: "Stack",
						value: "Java · Spring Boot · Quarkus · SQL · NoSQL · AWS · AI"
					},
					{
						label: "London",
						value: "Moved in 2019 · Glasgow 2023⁠–⁠24"
					}
				]
			},
			journey: {
				title: "Journey",
				intro: "Each stop is a degree, a job or a move."
			},
			stack: {
				title: "Stack",
				intro: "The tools I reach for when a system has to keep working after launch.",
				groups: {
					core: "Core",
					messaging: "Messaging",
					cloud: "Cloud",
					data: "Data"
				}
			},
			articles: {
				title: "Writing",
				intro: "Practical engineering notes on Medium.",
				more: "All Articles",
				src: "Medium"
			},
			repos: {
				title: "Code",
				intro: "This site first, then two repositories.",
				more: "All Repositories",
				featured: {
					title: "This site",
					lead: "A 3D city that drives through my career as you scroll.",
					points: [
						"Three.js on native ES modules: no framework, static files on GitHub Pages.",
						"Buildings are generated from lot data and batched; city cells are prepared in a Web Worker and swapped by distance.",
						"The text is plain HTML and stands on its own, with reduced-motion support. Tests run on every push."
					],
					source: "Source on GitHub",
					dev: "Developer view (D)"
				},
				descriptions: {
					"quarkus-fault-tolerance": "Timeouts, retries, fallbacks and a circuit breaker against a deliberately slow API.",
					"kerno-kotlin-challenge": "A Kafka consumer in Kotlin and Quarkus that stores workloads in PostgreSQL."
				}
			},
			recs: {
				title: "Recommendations",
				intro: "What people I worked with say."
			},
			contact: {
				title: "Last stop: Wembley",
				intro: "Always glad to talk about backend and platform work.",
				summary: "From a Computer Science degree to senior backend and platform engineering: 17+ years building software.",
				email: "Email",
				subject: "Stop requested: let's talk",
				why: "What brings you here?",
				reasons: [
					{
						label: "Hiring a senior backend engineer",
						subject: "Hiring: senior backend engineer",
						body: "Hi Samuel,\n\nI am hiring for a senior backend engineer and your site caught my eye. Could we talk?\n\nCompany:\nRole or link:\n"
					},
					{
						label: "Backend or platform advice",
						subject: "Question about backend or platform work",
						body: "Hi Samuel,\n\nI have a question about backend or platform work:\n\n"
					},
					{
						label: "Just saying hi",
						subject: "Hello from the vehicle",
						body: "Hi Samuel,\n\nJust stopping by to say hi from the vehicle.\n"
					}
				],
				linkedin: "LinkedIn",
				github: "GitHub",
				cv: "Download CV"
			}
		},
		stops: {
			puc: {
				title: "PUC-SP",
				role: "BSc Computer Science",
				dates: "2003 – 2008",
				place: "São Paulo",
				body: "Computer Science degree with a specialisation in software development."
			},
			arizona: {
				title: "Arizona Premedia",
				role: "Java Web Developer",
				dates: "May 2011 – Feb 2012",
				place: "São Paulo",
				body: "Built Arizona.Retail, which creates and lays out tabloids for large Brazilian retailers and sends them to print."
			},
			insane: {
				title: "Insane Games",
				role: "Mobile Application Developer",
				dates: "Mar 2012 – Oct 2013",
				place: "São Paulo",
				body: "Built iOS and Android apps with Appcelerator Titanium and managed them in the stores."
			},
			taqtile: {
				title: "Taqtile",
				role: "Mobile Software Engineer",
				dates: "Jan 2014 – Feb 2016",
				place: "São Paulo",
				body: "Operations team for US clients: fixes, improvements and new features in shipped iOS and Android apps."
			},
			mira: {
				title: "Mira Educação",
				role: "Software Engineer",
				dates: "Jan 2017 – Aug 2017",
				place: "São Paulo",
				body: "Built APIs for the mobile team of a public-education platform. My first microservices with Spring Boot."
			},
			reclame: {
				title: "Reclame AQUI",
				role: "Software Engineer",
				dates: "Dec 2017 – Apr 2020",
				place: "São Paulo",
				body: "Backend for Brazil's largest consumer-complaint platform: public complaints that never expose the consumer, alerts to companies and automated rankings. Java 11, Spring Boot, Keycloak."
			},
			move: {
				title: "Moved to London",
				role: "Relocation",
				dates: "2019",
				place: "London",
				body: "Left São Paulo for London, starting the next chapter of my career."
			},
			millimetric: {
				title: "Millimetric.ai",
				role: "Senior Java Engineer",
				dates: "Apr 2020 – Nov 2020",
				place: "London",
				body: "A platform that analyses business metrics around the clock and shows, in real time, when, where and why something is unusual. Spring Boot, Cassandra."
			},
			xdesign: {
				title: "xDesign",
				role: "Senior Java Software Engineer",
				dates: "Nov 2020 – May 2021",
				place: "London",
				body: "Integrated Onfido document upload into FanDuel's US onboarding, with the extracted data cross-checked against the application form to verify identity. AWS Lambda, SNS/SQS, Terraform."
			},
			olm: {
				title: "OLM Systems — London",
				role: "Software Developer III",
				dates: "Jul 2021 – Dec 2022",
				place: "London",
				body: "CP-IS helps health and social care protect vulnerable children by sharing information securely. I built its APIs in Quarkus, integrated with Kafka, Debezium, PostgreSQL and SFTP."
			},
			glasgow: {
				title: "OLM Systems — Glasgow",
				role: "Software Developer III",
				dates: "Jan 2023 – Feb 2024",
				place: "Glasgow",
				body: "Moved to Glasgow for the next phase of CP-IS. I lived in Glasgow from 2023 until October 2024, when I moved back to London. Quarkus, Kafka, Debezium."
			},
			toGlasgow: {
				title: "Moved to Glasgow",
				role: "Relocation",
				dates: "2023",
				place: "Glasgow",
				body: "Left London for Glasgow, starting the next phase of CP-IS."
			},
			backLondon: {
				title: "Moved back to London",
				role: "Relocation",
				dates: "Oct 2024",
				place: "London",
				body: "Moved back to London in October 2024, and kept working at Tribal Worldwide."
			},
			tribal: {
				title: "Tribal Worldwide London",
				role: "Senior Software Developer",
				dates: "Jun 2024 – Present",
				place: "London",
				body: "Since June 2024 I've been part of the team leading AI implementation, structuring new AI-enabled microservices: agent instructions, reusable skills and MCP integrations. I also build the APIs that import, archive and export Volkswagen's vehicle stock data. Spring Boot, MongoDB, ActiveMQ."
			}
		},
		recs: [{
			name: "Romeu Ivolela Neto",
			role: "Product Manager at UOL",
			quote: "Samuel is a committed, serious and extremely responsible professional. Always strive for excellence in your work, improving the project with your technical talent and colleagues with your friendliness and ease of relationship."
		}, {
			name: "Decio di Napoli",
			role: "Architect at Estudio Arquitetural",
			quote: "Samuel is the kind of professional whose knowledge and performance result in extreme quality. Reliable and very serious."
		}]
	},
	pt: {
		ui: {
			nav: {
				journey: "Trajetória",
				stack: "Stack",
				articles: "Artigos",
				repos: "Código",
				recs: "Recomendações",
				contact: "Contato"
			},
			controlAuto: "Tour guiado",
			controlQuick: "Automático",
			controlOptions: "Opções",
			controlHide: "Esconder a interface",
			more: "Mais",
			controlPhoto: "Salvar cartão-postal",
			controlSound: "Sons da cidade",
			controlMusic: "Música",
			music: "Música: trilha original que acompanha a jornada",
			controlVoice: "Anúncios das paradas",
			theme: "Alternar entre dia e noite",
			auto: "Tour guiado: para em cada parada da carreira por alguns segundos e segue",
			sound: "Som: cidade, clima e trânsito",
			photo: "Salvar um cartão-postal desta vista",
			progressEmpty: "Comece pela primeira parada · passeio automático ≈ {quick} s",
			nextStop: "Próxima parada",
			ticketSince: "desde {year}",
			ticketStops: "{n} paradas",
			ticketStopOne: "{n} parada",
			voice: "Voz: anunciar cada parada",
			speak: "Chegando em {title}. Cuidado com o vão.",
			svcAll: "Serviço normal em todas as linhas",
			speakTour: "Chegando em {title}. {role}. {dates}. Cuidado com o vão.",
			speakChange: "Baldeação aqui para {place}.",
			speakEnd: "Esta é a parada final. Todos desembarcam, por favor.",
			dateTo: "até",
			tabWaiting: "{route} · Esperando em {place}",
			speakStart: "Segurem-se, por favor!",
			speakEndNight: "Este N83 termina aqui. Último veículo da noite: todos desembarcam.",
			speakLang: "Este veículo agora fala português.",
			speakRain: "Atrasos por causa da chuva.",
			greetMorning: "Bom dia.",
			greetAfternoon: "Boa tarde.",
			greetEvening: "Boa noite.",
			stopRequest: "Pedir parada",
			speakCalling: "Este é o {route}, com paradas em {a}, {b} e {c}.",
			quickProgress: "Passeio automático: {count}/{total} paradas principais",
			reset: "Recomeçar o percurso",
			resetConfirm: "Apagar o progresso desta visita?",
			foundHint: {
				hide: "Tecla H esconde o painel.",
				postcard: "Salve um cartão-postal desta vista."
			},
			recap: {
				title: "Bilhete de volta",
				stops: "Paradas",
				cities: "Cidades",
				tools: "Ferramentas vistas",
				found: "Achados",
				skipped: "Pulou a viagem? As {total} paradas da carreira estão esperando.",
				route: "Paradas da rota da carreira",
				visited: "Visitada",
				notVisited: "Não visitada"
			},
			found: {
				hide: "Achado: a cidade sem o painel.",
				postcard: "Achado: um cartão-postal para o passaporte."
			},
			lang: "Trocar idioma",
			zones: {
				br: "Brasil",
				uk: "Reino Unido"
			},
			cities: {
				sp: "São Paulo",
				ldn: "Londres",
				gla: "Glasgow"
			},
			ongoing: "hoje",
			arriving: "Chegando em",
			quick: "Passeio automático: uma viagem contínua pela rota inteira, sem paradas",
			hide: "Esconder a interface e ver a cidade",
			hideShort: "Esconder a interface",
			show: "Mostrar a interface",
			passport: "Passaporte",
			progress: "{count} de {total} paradas da carreira visitadas",
			finalStop: "Fim da linha",
			finishComplete: "Você visitou todas as {total} paradas da carreira. Obrigado pela viagem.",
			finishContinue: "Você visitou {count} de {total} paradas da carreira. O percurso completo está em Trajetória.",
			credits: {
				link: "Créditos e como foi feito",
				title: "Créditos",
				intro: "Modelos 3D de terceiros, usados sob suas licenças e convertidos, unidos e comprimidos para a web.",
				built: "Como foi feito",
				items: [
					"HTML, CSS e módulos ES, compilados pelo Vite para hospedagem estática.",
					"O Three.js desenha a cidade: prédios instanciados que ganham detalhe de perto e marcos autorais.",
					"Testes automatizados rodam a cada push.",
					"Os ônibus, prédios e marcos são trabalho original; as pessoas usam malhas-base CC0."
				],
				close: "Fechar"
			},
			led: {
				welcomeBack: "Bem-vindo de volta",
				notInService: "Fora de serviço",
				warm: "Motor aquecendo",
				allAboard: "Todos a bordo",
				eta: "{place} · ~{min} min",
				gap: "Atenção ao vão",
				rain: "Atraso: chuva",
				end: "Fim de linha",
				stop: "Parada pedida",
				horn: "Pi pi",
				final: "Fim de linha. Obrigado pela viagem",
				count: "Paradas {count}/{total}",
				found: "Achado encontrado"
			},
			clock: "Agora em Londres",
			photoSaved: "Cartão-postal salvo",
			ticket: {
				save: "Salvar bilhete",
				saved: "Bilhete salvo"
			},
			dev: {
				title: "Motor da jornada",
				live: "Ao vivo",
				close: "Fechar a visão de desenvolvedor",
				open: "Abrir a visão de desenvolvedor (D)",
				fps: "FPS",
				frame: "Quadro",
				calls: "Draw calls",
				tris: "Triângulos",
				renderer: "Renderer",
				status: "Status",
				state: {
					smooth: "Fluido",
					steady: "Estável",
					heavy: "Pesado",
					idle: "Em repouso"
				},
				graph: "Quadros recentes",
				budget: "Meta de 60 fps",
				rows: {
					streaming: "Streaming da cidade",
					chunks: "Chunks da cidade",
					detailed: "Células detalhadas",
					lods: "LODs dos marcos",
					shaders: "Programas de shader",
					buffers: "Geometrias · texturas na GPU",
					gpu: "GPU",
					resolution: "Tamanho do render",
					ready: "Cidade pronta",
					settled: "Tudo carregado"
				},
				building: "Construindo",
				idle: "Ocioso",
				chunksValue: "{near} perto · {total} no total",
				hint: "Medido ao vivo neste aparelho. Aperte D para fechar."
			},
			loading: "Esquentando o veículo…",
			intro: {
				owner: "Samuel Catalano",
				ticket: "Bilhete de viagem",
				ticketReturn: "Bilhete de volta",
				validated: "Validado {time}",
				routeLabel: "Rota da carreira",
				ticketNumber: "Bilhete nº 0083",
				passenger: "Passageiro: você",
				stages: {
					vehicles: "Pintando os ônibus…",
					landmarks: "Erguendo os marcos…",
					npc: "Colocando o povo na rua…",
					buildings: "Erguendo os prédios…",
					vegetation: "Plantando as árvores…",
					city: "Montando o cenário…",
					facades: "Dando acabamento às fachadas…"
				},
				photo: "Fotografando {city}…",
				touches: "Últimos retoques…",
				tips: [
					"Aperte H para esconder o painel e ver a cidade.",
					"Escolha Tour guiado e o ônibus anda sozinho.",
					"O Passeio automático percorre a rota inteira, sem paradas.",
					"Clique num ano da linha para ir direto até ele.",
					"Cada parada tem um botão para salvar um cartão-postal da vista."
				],
				ready: "Todos a bordo",
				start: "Começar a viagem",
				loadingBtn: "Preparando sua viagem…",
				loadingProgress: "Carregando {stage} · {percent}%",
				firstVisit: "Primeira viagem",
				finishing: "Preparando a partida…",
				loaded: "Tudo pronto para partir.",
				greet: {
					morning: "Bom dia",
					afternoon: "Boa tarde",
					evening: "Boa noite"
				},
				eyebrow: "A jornada de uma carreira",
				direct: "Perfil profissional",
				skipCv: "Pular para o CV / Ver Currículo",
				turn: "Role para girar os anos",
				t_turn: "Arraste para girar os anos",
				resume: "Currículo",
				from: "De",
				via: "Via",
				to: "Para",
				cv: "CV",
				title: "Toda carreira é uma jornada",
				sub: "Engenheiro sênior de backend e plataforma, 17+ anos: de São Paulo ao Reino Unido.",
				hint: "Role para baixo para avançar e para cima para voltar.",
				keyboardHint: "Ou use {←} {→}",
				t_hint: "Deslize para dirigir",
				skip: "Pular",
				d1: "São Paulo",
				d2: "Londres",
				d3: "Glasgow"
			},
			scrollHint: {
				page: "Página",
				pageAction: "Role para mover o ônibus",
				panel: "Painel",
				panelAction: "Role para ler"
			},
			navLabel: "Seções",
			beforeLondon: "Antes de Londres",
			present: "Atual",
			skip: "Pular para o conteúdo",
			footer: "Projetado e construído por Samuel Catalano.",
			signpost: {
				saoPaulo: "São Paulo",
				london: "Londres",
				km: "9.480 km"
			},
			controlHowTo: "Como usar este site",
			opening: {
				card: ["Toda carreira", "é uma jornada"],
				skip: "Pular abertura"
			},
			onboarding: {
				boardGroup: "Guia do passageiro",
				guide: "Mostre-me o caminho",
				explore: "Explorar sozinho",
				brand: "Guia do passageiro",
				region: "Guia do passageiro da linha 83",
				step: "Etapa {n} de {total}",
				next: "Próxima",
				last: "Concluir",
				back: "Voltar",
				skip: "Pular guia",
				gotIt: "Entendi",
				closeTip: "Dispensar dica",
				done: "Pronto",
				steps: {
					move: {
						title: "Vamos nos mover",
						body: "Role para avançar e role de volta para voltar. As setas do teclado também funcionam.",
						cue: "Role para baixo ou aperte →"
					},
					stops: {
						title: "Cada parada conta uma história",
						body: "Cada parada é um capítulo da minha carreira. Abra Journey para conhecer a primeira."
					},
					time: {
						title: "Viaje no tempo",
						body: "Escolha um capítulo para ir direto a ele. O contador ao lado de Journey mostra as paradas que você já viu."
					},
					ride: {
						title: "Aproveite o passeio",
						body: "Deixe o ônibus dirigir com um destes ou continue dirigindo você. Experimente um ou aperte Próxima.",
						modes: [[
							"auto",
							"Automático",
							"um trajeto contínuo, sem paradas"
						], [
							"guided",
							"Tour guiado",
							"para em cada capítulo"
						]]
					},
					city: {
						title: "Aproveite a cidade",
						body: "Aperte H para esconder a interface e ver a cidade. Aperte H ou Esc para trazê-la de volta.",
						bodyHidden: "A cidade é sua. Aperte H, Esc ou este botão para trazer a interface de volta."
					}
				},
				pass: {
					title: "Linha 83 — Passe do passageiro",
					stamp: "Pronto para explorar",
					line: "Orientação concluída.",
					route: "{stops} paradas. Três cidades. Uma jornada de carreira.",
					tools: "Opções reúne cartão-postal, sons da cidade e anúncios das paradas. Dia ou noite e idioma ficam ao lado.",
					cv: "Baixar CV",
					go: "Continuar minha viagem"
				},
				tips: {
					stopRequest: "Aperte B para pedir a próxima parada.",
					postcard: "Gostou da vista? Opções → Salvar cartão-postal guarda a imagem.",
					night: "Prefere o ônibus da noite? Alterne dia e noite aqui.",
					weather: "O clima é sorteado a cada visita. Chance de chuva: 25% em São Paulo, 45% em Londres, 70% em Glasgow.",
					lang: "Este site também fala inglês.",
					stack: "Escolha uma ferramenta para ver onde a usei.",
					writing: "Os artigos abrem no Medium em uma nova aba.",
					code: "Os repositórios abrem no GitHub em uma nova aba.",
					contact: "Escolha um motivo e seu app de e-mail abre com um rascunho."
				}
			}
		},
		sections: {
			hero: {
				title: "Samuel Catalano",
				role: "Engenheiro de Software Sênior",
				value: "Engenheiro backend para sistemas que continuam funcionando depois do lançamento.",
				proof: "Samuel é um profissional comprometido, sério e extremamente responsável.",
				tagline: "Engenheiro de software nº 1 do mundo, segundo meus pais.",
				availability: "Embarque aberto: conversas sobre backend e plataforma. Ainda tem lugar no andar de cima.",
				facts: [
					{
						label: "Experiência",
						value: "17+ anos construindo software"
					},
					{
						label: "Stack",
						value: "Java · Spring Boot · Quarkus · SQL · NoSQL · AWS · AI"
					},
					{
						label: "Londres",
						value: "Mudou em 2019 · Glasgow 2023⁠–⁠24"
					}
				]
			},
			journey: {
				title: "Trajetória",
				intro: "Cada parada é um curso, um emprego ou uma mudança."
			},
			stack: {
				title: "Stack",
				intro: "As ferramentas que uso quando um sistema precisa continuar funcionando depois do lançamento.",
				groups: {
					core: "Base",
					messaging: "Mensageria",
					cloud: "Nuvem",
					data: "Dados"
				}
			},
			articles: {
				title: "Artigos",
				intro: "Notas práticas de engenharia no Medium.",
				more: "Todos os artigos",
				src: "Medium"
			},
			repos: {
				title: "Código",
				intro: "Primeiro este site, depois dois repositórios.",
				more: "Todos os repositórios",
				featured: {
					title: "Este site",
					lead: "Uma cidade 3D que percorre minha carreira enquanto você rola a página.",
					points: [
						"Three.js em módulos ES nativos: sem framework, em arquivos estáticos no GitHub Pages.",
						"Os prédios são gerados a partir de dados dos lotes e agrupados; as células da cidade são preparadas num Web Worker e trocadas pela distância.",
						"O texto é HTML puro e funciona sozinho, com suporte a movimento reduzido. Os testes rodam a cada push."
					],
					source: "Código no GitHub",
					dev: "Visão de desenvolvedor (D)"
				},
				descriptions: {
					"quarkus-fault-tolerance": "Timeouts, retries, fallbacks e circuit breaker contra uma API propositalmente lenta.",
					"kerno-kotlin-challenge": "Um consumidor Kafka em Kotlin e Quarkus que grava workloads no PostgreSQL."
				}
			},
			recs: {
				title: "Recomendações",
				intro: "O que dizem pessoas que trabalharam comigo."
			},
			contact: {
				title: "Última parada: Wembley",
				intro: "Sempre feliz em conversar sobre backend e plataforma.",
				summary: "Da graduação em Ciência da Computação à engenharia backend e de plataforma sênior: mais de 17 anos construindo software.",
				email: "E-mail",
				subject: "Parada solicitada: vamos conversar",
				why: "O que te traz aqui?",
				reasons: [
					{
						label: "Contratar um backend sênior",
						subject: "Vaga: engenheiro backend sênior",
						body: "Oi, Samuel,\n\nEstou contratando um engenheiro backend sênior e seu site chamou minha atenção. Podemos conversar?\n\nEmpresa:\nVaga ou link:\n"
					},
					{
						label: "Conselho sobre backend ou plataforma",
						subject: "Pergunta sobre backend ou plataforma",
						body: "Oi, Samuel,\n\nTenho uma pergunta sobre backend ou plataforma:\n\n"
					},
					{
						label: "Só dizer oi",
						subject: "Um oi do veículo",
						body: "Oi, Samuel,\n\nPassando só para dar um oi do veículo.\n"
					}
				],
				linkedin: "LinkedIn",
				github: "GitHub",
				cv: "Baixar CV"
			}
		},
		stops: {
			puc: {
				title: "PUC-SP",
				role: "Bacharelado em Ciência da Computação",
				dates: "2003 – 2008",
				place: "São Paulo",
				body: "Ciência da Computação com especialização em desenvolvimento de software."
			},
			arizona: {
				title: "Arizona Premedia",
				role: "Desenvolvedor Java Web",
				dates: "mai 2011 – fev 2012",
				place: "São Paulo",
				body: "Construí o Arizona.Retail, que cria e diagrama tabloides para grandes varejistas e envia para a gráfica."
			},
			insane: {
				title: "Insane Games",
				role: "Desenvolvedor Mobile",
				dates: "mar 2012 – out 2013",
				place: "São Paulo",
				body: "Apps iOS e Android com Appcelerator Titanium, publicados e mantidos nas lojas."
			},
			taqtile: {
				title: "Taqtile",
				role: "Engenheiro de Software Mobile",
				dates: "jan 2014 – fev 2016",
				place: "São Paulo",
				body: "Time de operações para clientes dos EUA: correções, melhorias e novas funcionalidades em apps iOS e Android já publicados."
			},
			mira: {
				title: "Mira Educação",
				role: "Engenheiro de Software",
				dates: "jan 2017 – ago 2017",
				place: "São Paulo",
				body: "APIs para o time mobile de uma plataforma de educação pública. Meus primeiros microsserviços com Spring Boot."
			},
			reclame: {
				title: "Reclame AQUI",
				role: "Engenheiro de Software",
				dates: "dez 2017 – abr 2020",
				place: "São Paulo",
				body: "Backend da maior plataforma de reclamações de consumidores do Brasil: queixas públicas sem expor o consumidor, aviso às empresas e rankings automáticos. Java 11, Spring Boot, Keycloak."
			},
			move: {
				title: "Mudança para Londres",
				role: "Mudança",
				dates: "2019",
				place: "Londres",
				body: "Deixei São Paulo rumo a Londres, começando o próximo capítulo da minha carreira."
			},
			millimetric: {
				title: "Millimetric.ai",
				role: "Engenheiro Java Sênior",
				dates: "abr 2020 – nov 2020",
				place: "Londres",
				body: "Plataforma que analisa métricas de negócio 24 horas por dia e aponta, em tempo real, quando, onde e por que algo foge do normal. Spring Boot, Cassandra."
			},
			xdesign: {
				title: "xDesign",
				role: "Engenheiro de Software Java Sênior",
				dates: "nov 2020 – mai 2021",
				place: "Londres",
				body: "Integrei o envio de documentos via Onfido ao cadastro da FanDuel nos EUA, com os dados extraídos cruzados com o formulário para verificar a identidade. AWS Lambda, SNS/SQS, Terraform."
			},
			olm: {
				title: "OLM Systems — Londres",
				role: "Desenvolvedor de Software III",
				dates: "jul 2021 – dez 2022",
				place: "Londres",
				body: "CP-IS: ajuda a saúde e a assistência social a proteger crianças vulneráveis, compartilhando informações com segurança. Construí as APIs em Quarkus, integradas a Kafka, Debezium, PostgreSQL e SFTP."
			},
			glasgow: {
				title: "OLM Systems — Glasgow",
				role: "Desenvolvedor de Software III",
				dates: "jan 2023 – fev 2024",
				place: "Glasgow",
				body: "Mudei para Glasgow em 2023 para a próxima fase do CP-IS e morei em Glasgow de 2023 até outubro de 2024, quando voltei para Londres. Quarkus, Kafka, Debezium."
			},
			toGlasgow: {
				title: "Mudança para Glasgow",
				role: "Mudança",
				dates: "2023",
				place: "Glasgow",
				body: "Deixei Londres rumo a Glasgow, para a próxima fase do CP-IS."
			},
			backLondon: {
				title: "Volta para Londres",
				role: "Mudança",
				dates: "out 2024",
				place: "Londres",
				body: "Voltei para Londres em outubro de 2024 e continuei na Tribal Worldwide."
			},
			tribal: {
				title: "Tribal Worldwide London",
				role: "Desenvolvedor de Software Sênior",
				dates: "jun 2024 – atual",
				place: "Londres",
				body: "Desde junho de 2024, faço parte do time que lidera a implementação de IA, estruturando novos microsserviços: instruções para agentes, skills reutilizáveis e integrações MCP. Também construo as APIs que importam, arquivam e exportam o estoque de veículos da Volkswagen. Spring Boot, MongoDB, ActiveMQ."
			}
		},
		recs: [{
			name: "Romeu Ivolela Neto",
			role: "Product Manager na UOL",
			quote: "Samuel é um profissional comprometido, sério e extremamente responsável. Sempre busca a excelência em seu trabalho, melhorando o projeto com seu talento técnico e os colegas com sua simpatia e facilidade de relacionamento."
		}, {
			name: "Decio di Napoli",
			role: "Arquiteto no Estudio Arquitetural",
			quote: "Samuel é o tipo de profissional cujo conhecimento e desempenho resultam em qualidade extrema. Confiável e muito sério."
		}]
	}
};
Object.fromEntries(stack.map((tool) => {
	const re = new RegExp(`\\b${tool}\\b`, "i");
	return [tool, stops.filter((st) => st.section === "journey" && re.test(`${i18n.en.stops[st.id].role} ${i18n.en.stops[st.id].body}`)).map((st) => st.id)];
}));
Object.freeze({
	lane: 1.75,
	edge: 3.85,
	half: 6.55,
	curb: 6.775,
	padIn: 7,
	padOut: 8.9,
	furniture: 8.75,
	bay: 2.7,
	bayMid: 5.2
});
Object.freeze({
	nudge: [-7, -4.25],
	end: 33,
	base: 6.5
});
const WEMBLEY_LEGACY = Object.freeze({
	x0: 660,
	x1: 880,
	z0: -113,
	z1: -25
});
const GAPS = [...[
	{
		after: 4,
		size: 60
	},
	{
		after: 10,
		size: 300
	},
	{
		after: 11,
		size: 180
	}
], {
	after: 6,
	size: 40
}];
const LIVE_GAPS = [
	{
		after: 4,
		size: 60
	},
	{
		after: 10,
		size: 270
	},
	{
		after: 12,
		size: 180
	},
	{
		after: 13,
		size: -15
	},
	{
		after: 14,
		size: -15
	},
	...[{
		after: 6,
		size: 40
	}]
];
const MILESTONE_AT = [11, 14];
GAPS.reduce((a, g) => a + g.size, 0);
const east = (x) => x > 0 ? x + 40 : x;
Object.freeze({
	...WEMBLEY_LEGACY,
	x0: east(WEMBLEY_LEGACY.x0),
	x1: east(WEMBLEY_LEGACY.x1)
});
const zLegacy = (k) => Math.round(12 * Math.sin(k * .7));
const routePoints = (n, gaps = n === 18 ? GAPS : LIVE_GAPS) => {
	const ms = n === 18 ? [] : MILESTONE_AT;
	const legacyIndex = (i) => i - ms.filter((m) => m < i).length;
	const xs = Array.from({ length: n }, (_, i) => (i - 8.5) * 30 + gaps.reduce((a, g) => a + (i > g.after ? g.size : 0), 0));
	return xs.map((x, i) => {
		if (!ms.includes(i)) return {
			x,
			z: zLegacy(legacyIndex(i))
		};
		const [a, b] = [i - 1, i + 1].map((j) => ({
			x: xs[j],
			z: zLegacy(legacyIndex(j))
		}));
		return {
			x,
			z: a.z + (b.z - a.z) * (x - a.x) / (b.x - a.x)
		};
	});
};
const LANDMARKS = {
	bigben: "xdesign",
	eye: "olm",
	glasgow: "glasgow",
	masp: "taqtile",
	se: "puc",
	estaiada: "reclame",
	wembley: "contact"
};
LANDMARKS.bigben, LANDMARKS.eye, LANDMARKS.eye, LANDMARKS.wembley, LANDMARKS.glasgow, LANDMARKS.glasgow, LANDMARKS.glasgow, LANDMARKS.glasgow, LANDMARKS.masp, LANDMARKS.se, LANDMARKS.estaiada;
const stopIndex = (stops, id) => stops.findIndex((s) => s.id === id);
const regions = (stops, pts) => {
	const X = (id) => pts[stopIndex(stops, id)].x, [a, g, t] = [
		LANDMARKS.eye,
		LANDMARKS.glasgow,
		"tribal"
	].map(X), w = a + 60;
	return [{
		sub: [w + 25, w + 55],
		ctry: [w + 55, g - 110],
		scot: [g - 110, g - 25]
	}, {
		scot: [g + 25, g + 55],
		ctry: [g + 55, t - 55],
		sub: [t - 55, t - 25]
	}];
};
const inRegion = (rgs, key, x, e = 0) => rgs.some((r) => x >= r[key][0] - e && x < r[key][1] + e);
const ukStart = (stops) => stops.findIndex((s) => s.country === "UK");
Object.freeze({
	ahead: 2.9,
	half: 8,
	ramp: 18.1,
	width: 6
});
// js/world/lot-tint.js
const route = routePoints(stops.length);
const bands = regions(stops, route);
const ukX = route[ukStart(stops)].x;
const REGION_SALT = {
	paulista: 0,
	london: 1,
	countryside: 2,
	glasgow: 3
};
function regionForPlot(p) {
	if (p.region && REGION_SALT[p.region] !== void 0) return p.region;
	if (p.id.startsWith("paulista-") || p.x < ukX) return "paulista";
	if (p.id.startsWith("glasgow-") || inRegion(bands, "scot", p.x)) return "glasgow";
	if (p.id.startsWith("country-") || inRegion(bands, "ctry", p.x)) return "countryside";
	return "london";
}
const walls = [
	[
		1.12,
		1.14,
		1.16
	],
	[
		.4,
		.74,
		1.18
	],
	[
		.48,
		.96,
		.55
	],
	[
		1.24,
		.77,
		.28
	],
	[
		1.2,
		.55,
		.65
	],
	[
		.48,
		.57,
		.68
	],
	[
		1.14,
		1.05,
		.76
	],
	[
		.82,
		.7,
		.56
	],
	[
		1.22,
		.94,
		.46
	],
	[
		.53,
		.97,
		.83
	],
	[
		1.12,
		.4,
		.29
	],
	[
		.95,
		.83,
		1.1
	],
	[
		1.19,
		1.1,
		.94
	],
	[
		.52,
		.72,
		.49
	],
	[
		1.2,
		.76,
		.73
	],
	[
		.7,
		.89,
		1.12
	],
	[
		.72,
		1.04,
		.84
	],
	[
		1.22,
		1.1,
		.65
	],
	[
		.78,
		.82,
		.87
	],
	[
		1.2,
		.69,
		.47
	]
];
const glassTints = [
	[
		.82,
		1.03,
		1.25
	],
	[
		.79,
		1.1,
		.94
	],
	[
		1.35,
		1.08,
		.82
	],
	[
		1.24,
		1.16,
		1.07
	],
	[
		.58,
		.64,
		.7
	]
];
const glassPick = {
	london: [
		0,
		3,
		4,
		0,
		3,
		2
	],
	paulista: [
		1,
		2,
		3,
		1,
		0,
		4
	],
	countryside: [
		0,
		3,
		4,
		1,
		2,
		0
	],
	glasgow: [
		3,
		4,
		0,
		3,
		2,
		1
	],
	none: [
		0,
		1,
		3,
		2,
		4,
		0
	]
};
const roofBase = [
	68,
	80,
	94
];
const lin = (t, b) => Math.pow(t / b, 2.2);
const roofFor = (t) => t.map((c, i) => lin(c, roofBase[i]));
const roofs = {
	pitched: {
		london: [
			[
				88,
				94,
				104
			],
			[
				88,
				94,
				104
			],
			[
				120,
				118,
				116
			],
			[
				110,
				82,
				66
			]
		],
		countryside: [
			[
				120,
				118,
				116
			],
			[
				110,
				112,
				116
			],
			[
				145,
				112,
				82
			],
			[
				88,
				94,
				104
			]
		],
		glasgow: [
			[
				88,
				94,
				104
			],
			[
				110,
				112,
				116
			],
			[
				88,
				94,
				104
			],
			[
				120,
				100,
				90
			]
		],
		paulista: [
			[
				168,
				92,
				66
			],
			[
				184,
				110,
				80
			],
			[
				130,
				128,
				124
			],
			[
				168,
				92,
				66
			]
		],
		none: [
			[
				88,
				94,
				104
			],
			[
				168,
				92,
				66
			],
			[
				120,
				118,
				116
			],
			[
				110,
				82,
				66
			]
		]
	},
	flat: [
		[
			176,
			178,
			176
		],
		[
			168,
			156,
			132
		],
		[
			128,
			136,
			142
		],
		[
			176,
			178,
			176
		],
		[
			168,
			156,
			132
		],
		[
			96,
			120,
			72
		],
		[
			128,
			136,
			142
		],
		[
			88,
			94,
			104
		]
	]
};
const sandstones = [
	[
		1.2,
		1,
		.7
	],
	[
		1.12,
		.94,
		.68
	],
	[
		1.14,
		.62,
		.46
	],
	[
		1.24,
		1.06,
		.8
	],
	[
		1.02,
		.56,
		.42
	]
];
const bricks = [
	[
		1.05,
		.7,
		.5
	],
	[
		.58,
		.64,
		.74
	],
	[
		1.12,
		1.06,
		.86
	],
	[
		.72,
		.85,
		.74
	],
	[
		1.2,
		.66,
		.55
	],
	[
		.68,
		.54,
		.47
	],
	[
		.92,
		.48,
		.4
	],
	[
		1,
		.92,
		.7
	]
];
function tint(g, p, { walls: wallStrength = 1 } = {}) {
	const wallK = wallStrength === true ? 1 : wallStrength === false ? 0 : wallStrength, wallsOn = wallK > 0;
	const region = regionForPlot(p), seed = hash$1(p.id) + REGION_SALT[region], wall = walls[seed % walls.length], stone = region === "glasgow" && (p.kind === "terrace" || p.kind === "midrise") ? sandstones[Math.floor(seed / 11) % 5] : regionalStoneTint(region, seed), roof = [
		[
			1,
			1,
			1
		],
		[
			.72,
			.82,
			.93
		],
		[
			1.08,
			.76,
			.62
		],
		[
			.58,
			.58,
			.64
		],
		[
			1.2,
			.62,
			.45
		]
	][Math.floor(seed / 5) % 5];
	const pickWall = (list) => walls[list[seed % list.length]], regionalWall = region === "glasgow" ? pickWall([
		6,
		8,
		12,
		17
	]) : region === "paulista" ? pickWall([
		0,
		6,
		12,
		3,
		9,
		10,
		19,
		14
	]) : region === "london" ? pickWall([
		6,
		7,
		12,
		7,
		6,
		17,
		12,
		7,
		14,
		15
	]) : region === "countryside" ? pickWall([
		1,
		5,
		9,
		16
	]) : wall;
	const regionalBrick = region === "glasgow" ? bricks[[
		2,
		5,
		7
	][Math.floor(seed / 3) % 3]] : region === "london" ? bricks[[
		0,
		5,
		7
	][Math.floor(seed / 3) % 3]] : region === "countryside" ? bricks[[
		2,
		3,
		7
	][Math.floor(seed / 3) % 3]] : bricks[Math.floor(seed / 3) % bricks.length];
	const pitched = p.kind === "terrace" || p.kind === "shop", gt = glassTints[glassPick[region || "none"][Math.floor(seed / 7) % 6]];
	const roofTop = roofFor(pitched ? roofs.pitched[region || "none"][Math.floor(seed / 13) % 4] : roofs.flat[Math.floor(seed / 13) % 8]);
	const metalTrim = p.kind === "office" || p.kind === "tower" || p.height >= 40 ? [
		[
			.36,
			.44,
			.51
		],
		[
			.28,
			.34,
			.4
		],
		[
			.86,
			.89,
			.92
		]
	][seed % 3] : [
		1.18,
		1.2,
		1.22
	];
	const wallValue = .86 + Math.floor(seed / 223) % 15 * .02;
	for (const m of g.children) {
		const a = m.geometry.attributes;
		for (let i = 0; i < a.position.count; i++) {
			const s = a.aSurface.getX(i), t0 = !wallsOn && (s === SURFACE.plaster || s === SURFACE.stone || s === SURFACE.brick) ? [
				1,
				1,
				1
			] : s === SURFACE.plaster ? regionalWall : s === SURFACE.stone ? stone : s === SURFACE.brick ? regionalBrick : s === SURFACE.roof ? pitched || a.normal.getY(i) > .7 ? roofTop : region === "glasgow" ? walls[5] : roof : s === SURFACE.glass || s === SURFACE.litGlass ? gt : s === SURFACE.trim ? metalTrim : [
				1,
				1,
				1
			];
			const isWall = s === SURFACE.plaster || s === SURFACE.stone || s === SURFACE.brick, t = isWall && wallK > 0 && wallK < 1 ? t0.map((v) => 1 + (v - 1) * wallK) : t0;
			const value = wallsOn && isWall ? 1 + (wallValue - 1) * wallK : 1;
			a.color.setXYZ(i, a.color.getX(i) * t[0] * value, a.color.getY(i) * t[1] * value, a.color.getZ(i) * t[2] * value);
		}
	}
}
// js/world/facade-articulation.js
const SIDES = {
	front: ["west", "east"],
	back: ["east", "west"],
	east: ["front", "back"],
	west: ["back", "front"]
};
const NORMALS = {
	front: [0, 1],
	back: [0, -1],
	east: [1, 0],
	west: [-1, 0]
};
const WALLS = /* @__PURE__ */ new Set([
	SURFACE.plaster,
	SURFACE.brick,
	SURFACE.stone
]);
const EMBED = .04;
const LONG = .6;
const SHORT = .3;
const EVEN = .45;
const QUOIN_OUT = .046;
const CORNICE_STONE = [
	1.22,
	1.19,
	1.12
];
const QUOIN_STONE = [
	1.14,
	1.11,
	1.04
];
const RUSTIC_STONE = [
	.9,
	.89,
	.86
];
const FIN_METAL = [
	.88,
	.96,
	1.1
];
const PLATE_STONE = [
	.96,
	.97,
	.98
];
const dirOf = (nx, nz) => nx > .99 ? "east" : nx < -.99 ? "west" : nz > .99 ? "front" : nz < -.99 ? "back" : null;
function quads(geometry, accept) {
	const p = geometry.attributes.position, n = geometry.attributes.normal, s = geometry.attributes.aSurface, out = [];
	if (geometry.index || !s) return out;
	for (let q = 0; q + 5 < p.count; q += 6) {
		const nx = n.getX(q), nz = n.getZ(q), dir = dirOf(nx, nz);
		if (!dir || !accept(s.getX(q))) continue;
		let lo = 1e400, hi = -1e400, y0 = 1e400, y1 = -1e400, plane = 0;
		for (let j = q; j < q + 6; j++) {
			const x = p.getX(j), z = p.getZ(j), u = nz * x - nx * z;
			lo = Math.min(lo, u);
			hi = Math.max(hi, u);
			y0 = Math.min(y0, p.getY(j));
			y1 = Math.max(y1, p.getY(j));
			plane += (nx * x + nz * z) / 6;
		}
		out.push({
			dir,
			lo,
			hi,
			y0,
			y1,
			plane,
			area: (hi - lo) * (y1 - y0)
		});
	}
	return out;
}
function wallFaces(mass) {
	const byDir = {};
	for (const q of quads(mass, (s) => WALLS.has(s))) (byDir[q.dir] ??= []).push(q);
	const faces = {};
	for (const [dir, list] of Object.entries(byDir)) {
		const area = /* @__PURE__ */ new Map();
		for (const q of list) {
			const k = q.plane.toFixed(2);
			area.set(k, (area.get(k) ?? 0) + q.area);
		}
		const plane = +[...area].sort((a, b) => b[1] - a[1])[0][0], leaf = list.filter((q) => Math.abs(q.plane - plane) < .03);
		faces[dir] = {
			dir,
			plane,
			lo: Math.min(...leaf.map((q) => q.lo)),
			hi: Math.max(...leaf.map((q) => q.hi)),
			y0: Math.min(...leaf.map((q) => q.y0)),
			y1: Math.max(...leaf.map((q) => q.y1))
		};
	}
	return faces;
}
function clearRuns(a, b, y0, y1, holes, padU, padY) {
	let runs = [[a, b]];
	for (const o of holes) {
		if (o.y1 + padY <= y0 || o.y0 - padY >= y1) continue;
		runs = runs.flatMap(([c, d]) => o.hi + padU <= c || o.lo - padU >= d ? [[c, d]] : [[c, o.lo - padU], [o.hi + padU, d]].filter(([e, f]) => f - e > .05));
	}
	return runs;
}
const isClear = (a, b, y0, y1, holes, padU, padY) => {
	const r = clearRuns(a, b, y0, y1, holes, padU, padY);
	return r.length === 1 && r[0][0] === a && r[0][1] === b;
};
function articulateFacades({ geometries, plot, kind, recipe = {}, level = 0, exposure, place, details }) {
	Object.assign(details, {
		cornice: 0,
		dentils: 0,
		quoins: 0,
		rustication: 0,
		fins: 0,
		floorPlates: 0
	});
	if (geometries.some((g) => g.index)) return details;
	const half = (dir) => dir === "front" || dir === "back" ? plot.depth / 2 : plot.width / 2;
	const basis = {};
	for (const [dir, [nx, nz]] of Object.entries(NORMALS)) basis[dir] = new THREE.Matrix3().set(nz, 0, nx, 0, 1, 0, -nx, 0, nz);
	const piece = (f, u, y, w, h, out, surface, color, plain = false) => {
		const [nx, nz] = NORMALS[f.dir], off = f.plane + (out - EMBED) / 2;
		return place(nz * u + nx * off, y, -nx * u + nz * off, w, h, out + EMBED, surface, color, basis[f.dir], plain);
	};
	if (kind === "tower") return towerArticulation(geometries[2], half, piece, details);
	if (kind === "office") return details;
	const legacy = !Object.keys(recipe).length, faces = wallFaces(geometries[0]);
	const live = Object.values(faces).filter((f) => exposure[f.dir] && f.hi - f.lo > 1.5);
	if (!live.length) return details;
	const corner = (f, end) => exposure[SIDES[f.dir][end]] && !!faces[SIDES[f.dir][end]];
	const proud = (f, want) => Math.min(want, half(f.dir) - f.plane - .006);
	const span = (f, want) => {
		const wraps = f.dir === "front" || f.dir === "back";
		const ends = [0, 1].map((end) => !corner(f, end) ? -.002 : wraps ? Math.max(0, proud(faces[SIDES[f.dir][end]], want)) : -.042);
		return [f.lo - ends[0], f.hi + ends[1]];
	};
	const holes = {};
	for (const q of [...quads(geometries[2], () => true), ...quads(geometries[0], (s) => s === SURFACE.door)]) {
		const f = faces[q.dir];
		if (f && q.plane > f.plane - .8 && q.plane < f.plane + .1) (holes[q.dir] ??= []).push(q);
	}
	const crown = kind === "midrise" && recipe.floors ? plot.height - 1.1 : legacy && kind !== "office" ? null : void 0;
	if (crown !== void 0) for (const f of live) {
		const corona = proud(f, .24), dentil = Math.min(.16, corona - .05), bed = Math.min(.1, dentil - .04);
		const y = crown ?? f.y1 - .25, h = holes[f.dir] ?? [];
		if (corona < .05 || y < 2 || y + .25 > plot.height) continue;
		for (const [out, y0, y1, ok] of [[
			bed,
			y - .24,
			y - .1,
			bed > .02
		], [
			corona,
			y + .02,
			y + .24,
			true
		]]) {
			if (!ok) continue;
			const [a, b] = span(f, out);
			for (const [c, d] of clearRuns(a, b, y0, y1, h, .08, .06)) if (piece(f, (c + d) / 2, (y0 + y1) / 2, d - c, y1 - y0, out, SURFACE.stone, CORNICE_STONE)) details.cornice++;
		}
		if (level || dentil < .06) continue;
		const [a, b] = span(f, -.04), count = Math.floor((b - a - .2) / .26);
		for (let i = 0; i < count; i++) {
			const u = a + .1 + .13 + i * (b - a - .2) / count;
			if (isClear(u - .06, u + .06, y - .12, y + .03, h, .04, .04) && piece(f, u, y - .045, .11, .15, dentil, SURFACE.stone, CORNICE_STONE, true)) details.dentils++;
		}
	}
	if (level) return details;
	if (!recipe.plainCorners && (kind === "townhouse" || kind === "midrise" && !recipe.brise || kind === "shop")) {
		const course = .34, pier = kind === "midrise" && !legacy && recipe.emphasis !== "horizontal";
		for (const f of live) for (const end of [0, 1]) {
			const out = proud(f, QUOIN_OUT);
			if (!corner(f, end) || out < .01) continue;
			const wraps = f.dir === "front" || f.dir === "back", edge = end ? f.hi : f.lo, inward = end ? -1 : 1;
			const wrap = wraps ? Math.max(0, proud(faces[SIDES[f.dir][end]], QUOIN_OUT)) : 0;
			const top = Math.min(f.y1, recipe.eaves ?? 1e400, kind === "midrise" && recipe.floors ? plot.height - 1.42 : kind === "shop" ? f.y1 - .6 : 1e400) - .02;
			const bottom = kind === "midrise" && recipe.ground ? recipe.ground + .05 : kind === "shop" ? (recipe.ground ?? 3) + .2 : f.y0 + .32;
			for (let k = 0, y = bottom; y + course <= top; k++, y += course) {
				const width = pier ? EVEN : quoinWidth(k, wraps);
				const outer = wraps ? edge - inward * wrap : edge + inward * .042, inner = outer + inward * (width + wrap);
				const run = clearRuns(Math.min(outer, inner), Math.max(outer, inner), y, y + course, holes[f.dir] ?? [], .06, .04).find((r) => r.includes(outer));
				if (!run || run[1] - run[0] < SHORT + wrap - 1e-6) continue;
				const [a, b] = run;
				if (piece(f, (a + b) / 2, y + course / 2, b - a, .315, out, SURFACE.stone, QUOIN_STONE, true)) details.quoins++;
			}
		}
	}
	if (kind === "midrise" && recipe.ground && !recipe.brise) {
		const top = recipe.ground - .13, rows = Math.max(3, Math.round((top - .32) / .44)), course = (top - .32) / rows;
		for (const f of live) {
			const out = proud(f, .035);
			if (out < .015) continue;
			const [a, b] = span(f, out);
			for (let r = 0; r < rows; r++) {
				const y0 = .32 + r * course;
				for (const [c, d] of clearRuns(a, b, y0, y0 + course, holes[f.dir] ?? [], .18, .4)) if (piece(f, (c + d) / 2, y0 + course / 2, d - c, course - .03, out, SURFACE.stone, RUSTIC_STONE, true)) details.rustication++;
			}
		}
	}
	return details;
}
const quoinWidth = (k, wraps) => k % 2 === 0 === wraps ? LONG : SHORT;
function towerArticulation(glass, half, piece, details) {
	const groups = /* @__PURE__ */ new Map();
	for (const q of quads(glass, () => true)) {
		const key = `${q.dir}:${q.plane.toFixed(1)}`;
		if (!groups.has(key)) groups.set(key, {
			dir: q.dir,
			plane: q.plane,
			panes: []
		});
		groups.get(key).panes.push(q);
	}
	for (const g of groups.values()) {
		const room = half(g.dir) - g.plane - .006;
		if (room < .1) continue;
		const lo = Math.min(...g.panes.map((p) => p.lo)), hi = Math.max(...g.panes.map((p) => p.hi));
		const y0 = Math.min(...g.panes.map((p) => p.y0)), y1 = Math.max(...g.panes.map((p) => p.y1)), fin = Math.min(.42, room);
		const edges = [...new Set(g.panes.flatMap((p) => [+p.lo.toFixed(2), +p.hi.toFixed(2)]))].sort((a, b) => a - b);
		for (let i = 1; i + 1 < edges.length; i += 2) {
			const gap = edges[i + 1] - edges[i];
			if (gap < .04 || gap > .8) continue;
			if (piece(g, (edges[i] + edges[i + 1]) / 2, (y0 + y1) / 2, Math.min(.18, gap + .03), y1 - y0, fin, SURFACE.stone, FIN_METAL)) details.fins++;
		}
		const levels = [...new Set(g.panes.flatMap((p) => [+p.y0.toFixed(2), +p.y1.toFixed(2)]))].sort((a, b) => a - b);
		for (let i = 1; i + 1 < levels.length; i += 2) {
			const gap = levels[i + 1] - levels[i];
			if (gap < .2 || gap > 1.5) continue;
			if (piece(g, (lo + hi) / 2, (levels[i] + levels[i + 1]) / 2, hi - lo - .12, Math.min(.16, gap * .5), Math.min(.16, fin * .45), SURFACE.stone, PLATE_STONE)) details.floorPlates++;
		}
	}
	return details;
}
// js/world/building-finish.js
function identifyBuilding(geometries, plot, kind, recipe) {
	const c = buildingCharacter(plot, kind, recipe.region ?? regionForPlot(plot));
	const neutral = [
		1,
		1,
		1
	], seed = Math.round(c.seed * 65535), wear = Math.round(c.wear * 65535), usage = Math.round(c.usage * 65535);
	geometries.forEach((g, bucket) => {
		if (g.userData.propertyIdentity) return;
		const p = g.attributes.position, s = g.attributes.aSurface, color = g.attributes.color, data = new Uint16Array(p.count * 4);
		for (let q = 0; q < p.count; q += 6) {
			const end = Math.min(p.count, q + 6);
			let x = 0, y = 0, z = 0;
			if (bucket === 2) for (let i = q; i < end; i++) {
				x += p.getX(i) / (end - q);
				y += p.getY(i) / (end - q);
				z += p.getZ(i) / (end - q);
			}
			const exterior = bucket === 2 && g.userData.nonRoomRanges?.some(([start, count]) => q >= start && q < start + count);
			const nx = g.attributes.normal.getX(q), nz = g.attributes.normal.getZ(q), side = Math.abs(nx) > .5;
			const occupancy = bucket === 2 && !exterior ? windowOccupation(c, side ? z : x, y, side ? nx > 0 ? 0 : 1 : nz > 0 ? 2 : 3) : 0;
			for (let i = q; i < end; i++) {
				data[i * 4] = seed;
				data[i * 4 + 1] = wear;
				data[i * 4 + 2] = Math.round(occupancy * 65535);
				data[i * 4 + 3] = exterior ? 0 : usage;
				const surface = s.getX(i), tint = surface === SURFACE.door ? c.door : surface === SURFACE.trim ? c.frame : neutral;
				const value = surface === SURFACE.plaster || surface === SURFACE.brick || surface === SURFACE.stone ? 1 + (c.seed - .5) * .1 : 1;
				color.setXYZ(i, color.getX(i) * tint[0] * value, color.getY(i) * tint[1] * value, color.getZ(i) * tint[2] * value);
			}
		}
		g.setAttribute("aBuilding", new THREE.BufferAttribute(data, 4, true));
		g.userData.propertyIdentity = true;
	});
	return geometries;
}
function finishArchitecture(geometries, plot, kind, recipe = {}, level = 0, neighbors = []) {
	const base = geometries[1];
	if (base.userData.constructionFinish) return identifyBuilding(geometries, plot, kind, recipe);
	const out = {
		position: [],
		normal: [],
		uv: [],
		aSurface: [],
		color: []
	};
	const commercial = kind === "office" || kind === "tower", templates = /* @__PURE__ */ new Map();
	const character = buildingCharacter(plot, kind, recipe.region ?? regionForPlot(plot));
	const exposure = exposedFaces(plot, neighbors), details = {
		curtains: 0,
		wallPatches: 0,
		roofServices: 0,
		entries: 0
	};
	if (recipe.exposedWest === false) exposure.west = false;
	if (recipe.exposedEast === false) exposure.east = false;
	if (recipe.exposedBack === false) exposure.back = false;
	new THREE.Vector3(0, 1, 0);
	const across = new THREE.Vector3(), normal = new THREE.Vector3(), center = new THREE.Vector3();
	new THREE.Matrix4();
	const frameColor = commercial ? [
		.28,
		.32,
		.34
	] : recipe.region === "glasgow" ? [
		.76,
		.7,
		.6
	] : [
		.8,
		.79,
		.74
	];
	const v = new THREE.Vector3(), n = new THREE.Vector3();
	function profile(cx, cy, cz, w, h, d, surface, color, basis = null, plain = false) {
		if (Math.min(w, h, d) <= .002) return;
		const r = Math.min(.014, w * .22, h * .22, d * .22), key = [
			w,
			h,
			d,
			r
		].map((x) => x.toFixed(5)).join(":") + (plain ? ":box" : "");
		let g = templates.get(key);
		if (!g && plain) {
			g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
			templates.set(key, g);
		}
		if (!g) {
			const shape = new THREE.Shape();
			shape.moveTo(-w / 2 + r, -h / 2 + r);
			shape.lineTo(w / 2 - r, -h / 2 + r);
			shape.lineTo(w / 2 - r, h / 2 - r);
			shape.lineTo(-w / 2 + r, h / 2 - r);
			shape.closePath();
			g = new THREE.ExtrudeGeometry(shape, {
				depth: d - 2 * r,
				steps: 1,
				bevelEnabled: true,
				bevelSize: r,
				bevelThickness: r,
				bevelSegments: 1,
				curveSegments: 1
			});
			g.translate(0, 0, -d / 2 + r);
			templates.set(key, g);
		}
		const p = g.attributes.position, nor = g.attributes.normal;
		const positions = [], normals = [];
		for (let i = 0; i < p.count; i++) {
			v.fromBufferAttribute(p, i);
			n.fromBufferAttribute(nor, i);
			if (basis) {
				v.applyMatrix3(basis);
				n.applyMatrix3(basis);
			}
			v.add(center.set(cx, cy, cz));
			if (Math.abs(v.x) > plot.width / 2 - .003 || Math.abs(v.z) > plot.depth / 2 - .003 || v.y < .005 || v.y > plot.height - .003) return;
			positions.push(v.x, v.y, v.z);
			normals.push(n.x, n.y, n.z);
		}
		for (let i = 0; i < p.count; i++) {
			const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2], nx = normals[i * 3], ny = normals[i * 3 + 1], nz = normals[i * 3 + 2];
			out.position.push(x, y, z);
			out.normal.push(nx, ny, nz);
			out.aSurface.push(surface);
			out.color.push(...color);
			out.uv.push(...Math.abs(ny) > .7 ? [x, z] : Math.abs(nx) > .7 ? [z, y] : [x, y]);
		}
		return true;
	}
	const glass = geometries[2], p = glass.attributes.position, nor = glass.attributes.normal, seen = /* @__PURE__ */ new Set();
	for (let q = 0; !level && !glass.index && q + 5 < p.count; q += 6) {
		normal.fromBufferAttribute(nor, q);
		if (Math.abs(normal.y) > .025) continue;
		across.set(normal.z, 0, -normal.x).normalize();
		let lo = 1e400, hi = -1e400, bottom = 1e400, top = -1e400, plane = 0, planar = true, corners = 0;
		for (let j = q; j < q + 6; j++) {
			v.fromBufferAttribute(p, j);
			const u = v.dot(across), dist = v.dot(normal);
			if (j === q) plane = dist;
			planar &&= Math.abs(dist - plane) < .002;
			lo = Math.min(lo, u);
			hi = Math.max(hi, u);
			bottom = Math.min(bottom, v.y);
			top = Math.max(top, v.y);
		}
		const w = hi - lo, h = top - bottom;
		if (!planar || w < .24 || h < .35) continue;
		for (let j = q; j < q + 6; j++) {
			v.fromBufferAttribute(p, j);
			const u = v.dot(across);
			if (Math.min(Math.abs(u - lo), Math.abs(u - hi)) > .003 || Math.min(Math.abs(v.y - bottom), Math.abs(v.y - top)) > .003) planar = false;
			corners |= 1 << Math.round((u - lo) / w) + 2 * Math.round((v.y - bottom) / h);
		}
		if (!planar || corners !== 15) continue;
		const key = [
			normal.x,
			normal.z,
			plane,
			lo,
			hi,
			bottom,
			top
		].map((x) => x.toFixed(3)).join(":");
		if (seen.has(key)) continue;
		seen.add(key);
		const basis = new THREE.Matrix3().set(across.x, 0, normal.x, 0, 1, 0, across.z, 0, normal.z);
		const part = (u, y, offset, pw, ph, pd, surface, color) => profile(across.x * u + normal.x * (plane + offset), y, across.z * u + normal.z * (plane + offset), pw, ph, pd, surface, color, basis);
		const bead = commercial ? .036 : .044;
		for (const u of [lo + bead / 2, hi - bead / 2]) part(u, (bottom + top) / 2, .048, bead, h, .072, SURFACE.trim, frameColor);
		for (const y of [bottom + bead / 2, top - bead / 2]) part((lo + hi) / 2, y, .048, w - 2 * bead, bead, .072, SURFACE.trim, frameColor);
		if (commercial && w > 1.5) part((lo + hi) / 2, (bottom + top) / 2, .063, .052, h, .082, SURFACE.trim, frameColor);
		if (!commercial && h < 2.15) {
			part((lo + hi) / 2, bottom - .045, .1, w + .12, .075, .22, SURFACE.stone, [
				.94,
				.92,
				.86
			]);
			part((lo + hi) / 2, bottom - .087, .16, w + .1, .018, .048, SURFACE.roof, [
				.52,
				.55,
				.57
			]);
			part((lo + hi) / 2, top + .042, .075, w + .1, .055, .13, SURFACE.stone, [
				.94,
				.92,
				.86
			]);
		}
		if (kind === "townhouse" && normal.z > .9 && h < 2.1 && bottom > 1.5 && details.curtains < 2) {
			const cloth = character.curtain === 1 ? [
				.68,
				.74,
				.77
			] : character.curtain === 2 ? [
				.85,
				.73,
				.57
			] : [
				.9,
				.86,
				.76
			];
			let placed = false;
			if (character.curtain === 1) placed = part((lo + hi) / 2, top - h * .18, .018, w * .94, h * .32, .016, SURFACE.trim, cloth);
			else for (const u of [lo + w * .09, hi - w * .09]) placed = part(u, (bottom + top) / 2, .018, w * .16, h * .93, .016, SURFACE.trim, cloth) || placed;
			if (placed) details.curtains++;
		}
	}
	const mass = geometries[0].attributes, mp = mass.position, mn = mass.normal, ms = mass.aSurface;
	const patched = /* @__PURE__ */ new Set();
	let roof = null, chimney = null;
	for (let q = 0; !level && !geometries[0].index && q + 5 < mp.count; q += 6) {
		normal.fromBufferAttribute(mn, q);
		let x0 = 1e400, x1 = -1e400, y0 = 1e400, y1 = -1e400, z0 = 1e400, z1 = -1e400;
		for (let j = q; j < q + 6; j++) {
			x0 = Math.min(x0, mp.getX(j));
			x1 = Math.max(x1, mp.getX(j));
			y0 = Math.min(y0, mp.getY(j));
			y1 = Math.max(y1, mp.getY(j));
			z0 = Math.min(z0, mp.getZ(j));
			z1 = Math.max(z1, mp.getZ(j));
		}
		if (kind === "townhouse" && ms.getX(q) === SURFACE.door && normal.z > .99 && exposure.front && details.entries === 0 && y0 >= .02 && y0 < .4 && y1 - y0 > 1.5 && y1 - y0 < 2.8 && x1 - x0 > .65 && x1 - x0 < 1.8) {
			const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2;
			const columns = character.curtain === 2 ? 2 : 1;
			for (const row of [.28, .72]) for (let col = 0; col < columns; col++) profile(cx + (col - (columns - 1) / 2) * w * .38, y0 + h * row, z1 + .018, w * (columns === 1 ? .7 : .3), h * .32, .025, SURFACE.door, [
				1.1,
				1.08,
				1.04
			]);
			profile(cx, y0 + h * .59, z1 + .043, w * .3, .038, .028, SURFACE.trim, [
				.54,
				.43,
				.25
			]);
			profile(x1 - w * .14, y0 + h * .47, z1 + .055, .025, .17, .055, SURFACE.trim, [
				.48,
				.4,
				.26
			]);
			profile(cx, y0 - .045, z1 + .055, w + .09, .065, .22, SURFACE.stone, [
				.86,
				.84,
				.78
			]);
			details.entries++;
		}
		const area = (x1 - x0) * (z1 - z0);
		if (normal.y > .99 && ms.getX(q) === SURFACE.roof && x1 - x0 > 2 && z1 - z0 > 2 && y0 > plot.height * .6 && y1 - y0 < .002 && (!roof || area > roof.area || area === roof.area && y0 > roof.y)) roof = {
			x0,
			x1,
			z0,
			z1,
			y: y0,
			area
		};
		if (kind === "townhouse" && normal.y > .99 && y0 > (recipe.eaves ?? plot.height) && y1 < plot.height - .06 && x1 - x0 > .2 && x1 - x0 < 1 && z1 - z0 > .2 && z1 - z0 < 1) chimney = {
			x0,
			x1,
			z0,
			z1,
			y: y0
		};
		if (Math.abs(normal.y) > .01 || details.wallPatches >= 2 || character.wear < .42) continue;
		const face = normal.x > .9 ? "east" : normal.x < -.9 ? "west" : normal.z > .9 ? "front" : normal.z < -.9 ? "back" : null;
		const width = Math.abs(normal.x) > .9 ? z1 - z0 : x1 - x0;
		if (!face || !exposure[face] || patched.has(face) || width < 2.8 || y1 - y0 < 2.6 || ![
			SURFACE.plaster,
			SURFACE.brick,
			SURFACE.stone
		].includes(ms.getX(q))) continue;
		const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
		across.set(normal.z, 0, -normal.x);
		const basis = new THREE.Matrix3().set(across.x, 0, normal.x, 0, 1, 0, across.z, 0, normal.z);
		if (profile(cx + normal.x * .012, y0 + Math.min(1, (y1 - y0) * .28), cz + normal.z * .012, Math.min(1.4, width * .3), .7, .014, ms.getX(q), [
			.91,
			.92,
			.9
		], basis)) {
			patched.add(face);
			details.wallPatches++;
		}
	}
	if (chimney) {
		if (profile((chimney.x0 + chimney.x1) / 2, chimney.y + .025, (chimney.z0 + chimney.z1) / 2, chimney.x1 - chimney.x0, .035, chimney.z1 - chimney.z0, character.roofVariant === 1 ? SURFACE.trim : SURFACE.stone, [
			.62,
			.61,
			.57
		])) details.roofServices++;
	}
	if (roof && plot.height - roof.y > .24) {
		const w = .65 + character.roofVariant * .18, d = .62, h = character.roofVariant === 1 ? .12 : .2;
		for (const side of [-1, 1]) {
			if (details.roofServices >= 2) break;
			const x = (roof.x0 + roof.x1) / 2 + side * (roof.x1 - roof.x0) * .26, z = (roof.z0 + roof.z1) / 2 + (character.roofVariant - 1) * (roof.z1 - roof.z0) * .22;
			let clear = true;
			for (let q = 0; q + 2 < mp.count && clear; q += 3) {
				let loX = 1e400, hiX = -1e400, loZ = 1e400, hiZ = -1e400, hiY = -1e400;
				for (let j = q; j < q + 3; j++) {
					loX = Math.min(loX, mp.getX(j));
					hiX = Math.max(hiX, mp.getX(j));
					loZ = Math.min(loZ, mp.getZ(j));
					hiZ = Math.max(hiZ, mp.getZ(j));
					hiY = Math.max(hiY, mp.getY(j));
				}
				if (hiY > roof.y + .03 && loX < x + w / 2 + .08 && hiX > x - w / 2 - .08 && loZ < z + d / 2 + .08 && hiZ > z - d / 2 - .08) clear = false;
			}
			if (!clear || x - w / 2 < roof.x0 + .12 || x + w / 2 > roof.x1 - .12 || z - d / 2 < roof.z0 + .12 || z + d / 2 > roof.z1 - .12) continue;
			if (!profile(x, roof.y + h / 2 + .012, z, w, h, d, SURFACE.roof, [
				.56,
				.59,
				.61
			])) continue;
			if (character.roofVariant !== 1) for (const dx of [
				-.16,
				0,
				.16
			]) profile(x + dx, roof.y + h + .028, z, .055, .025, d * .75, SURFACE.trim, [
				.47,
				.49,
				.51
			]);
			details.roofServices++;
		}
	}
	if (!level && kind === "townhouse" && recipe.eaves && recipe.ridge) {
		const half = plot.width / 2 - .02, rz = (recipe.bayWindows ? plot.depth - .5 : plot.depth) / 2 - .02, rise = recipe.ridge - recipe.eaves;
		const gable = recipe.roof !== "side" && recipe.roof !== "hip";
		const run = gable ? half : rz, length = gable ? 2 * rz : plot.width - .1, rows = Math.floor(Math.hypot(run, rise) / [
			.3,
			.33,
			.36
		][character.roofVariant]);
		for (const side of [-1, 1]) {
			const slopeNormal = gable ? new THREE.Vector3(side * rise, run, 0).normalize() : new THREE.Vector3(0, run, side * rise).normalize();
			const along = gable ? new THREE.Vector3(0, 0, side) : new THREE.Vector3(-side, 0, 0);
			const down = new THREE.Vector3().crossVectors(slopeNormal, along).normalize();
			const basis = new THREE.Matrix3().set(along.x, down.x, slopeNormal.x, along.y, down.y, slopeNormal.y, along.z, down.z, slopeNormal.z);
			for (let row = 1; row < rows; row++) {
				const f = row / rows, y = recipe.ridge - rise * f + .025, dist = run * f;
				const span = recipe.roof === "hip" ? 2 * (Math.max(0, half - rz) + Math.min(half, rz) * f) : length;
				profile(gable ? side * dist : 0, y, gable ? 0 : side * dist, span, .045, .035, SURFACE.roof, [
					.97,
					.98,
					1
				], basis);
			}
		}
		if (recipe.roof === "hip") {
			const apex = Math.max(0, half - rz), reach = half - apex;
			for (const side of [-1, 1]) {
				const slopeNormal = new THREE.Vector3(side * rise, reach, 0).normalize(), down = new THREE.Vector3().crossVectors(slopeNormal, new THREE.Vector3(0, 0, side)).normalize();
				const basis = new THREE.Matrix3().set(0, down.x, slopeNormal.x, 0, down.y, slopeNormal.y, side, down.z, slopeNormal.z);
				for (let row = 1; row < rows; row++) {
					const f = row / rows;
					profile(side * (apex + reach * f), recipe.ridge - rise * f + .025, 0, 2 * rz * f, .045, .035, SURFACE.roof, [
						.97,
						.98,
						1
					], basis);
				}
			}
		}
	}
	details.articulationStart = base.attributes.position.count + out.position.length / 3;
	articulateFacades({
		geometries,
		plot,
		kind,
		recipe,
		level,
		exposure,
		place: profile,
		details
	});
	const extra = new THREE.BufferGeometry();
	for (const [name, a] of Object.entries(base.attributes)) {
		const values = out[name] ?? new Float32Array(out.position.length / 3 * a.itemSize);
		extra.setAttribute(name, new THREE.BufferAttribute(new a.array.constructor(values), a.itemSize, a.normalized));
	}
	if (out.position.length) {
		const merged = mergeGeometries([base, extra], false);
		if (!merged) throw new Error("Construction finish attribute mismatch");
		merged.userData = {
			...base.userData,
			constructionFinish: true,
			constructionStart: base.attributes.position.count,
			propertyDetails: details
		};
		merged.computeBoundingBox();
		merged.computeBoundingSphere();
		geometries[1] = merged;
		base.dispose();
	} else {
		base.userData.constructionFinish = true;
		base.userData.propertyDetails = details;
	}
	extra.dispose();
	templates.forEach((g) => g.dispose());
	return identifyBuilding(geometries, plot, kind, recipe);
}
Object.freeze([
	"block-827--54-0",
	"block-827--54-1",
	"block-827--54-2"
]);
const profile = Object.freeze({
	ground: 3.2,
	upper: 3,
	eaves: 9.2,
	ridge: 11.52,
	reveal: .2,
	frame: .085,
	windowWidth: 1.15,
	windowHeight: 1.6
});
const palettes = [
	{},
	{
		[SURFACE.plaster]: [
			.96,
			.985,
			1
		],
		[SURFACE.brick]: [
			1,
			.98,
			.94
		],
		[SURFACE.roof]: [
			.94,
			.97,
			1
		],
		[SURFACE.trim]: [
			1,
			1,
			.98
		],
		[SURFACE.glass]: [
			.97,
			.99,
			1
		],
		[SURFACE.litGlass]: [
			.97,
			.99,
			1
		]
	},
	{
		[SURFACE.plaster]: [
			1,
			.97,
			.93
		],
		[SURFACE.brick]: [
			.96,
			.96,
			1
		],
		[SURFACE.roof]: [
			1,
			.96,
			.91
		],
		[SURFACE.trim]: [
			1,
			.985,
			.96
		],
		[SURFACE.glass]: [
			1,
			.98,
			.95
		],
		[SURFACE.litGlass]: [
			1,
			.98,
			.95
		]
	}
];
function townhouseRecipe(plot, neighbors = []) {
	let seed = 0x811c9dc5;
	for (const c of plot.id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
	const alternate = seed % 2 === 1;
	const exposed = (side) => !neighbors.some((p) => p.id !== plot.id && Math.abs(p.x - side * p.width / 2 - (plot.x + side * plot.width / 2)) < .5 && Math.abs(p.z - plot.z) < (p.depth + plot.depth) / 2);
	const exposedBack = !neighbors.some((p) => p.id !== plot.id && Math.abs(p.z + p.depth / 2 - (plot.z - plot.depth / 2)) < .5 && Math.abs(p.x - plot.x) < (p.width + plot.width) / 2);
	return {
		...profile,
		structural: alternate ? "B" : "A",
		floors: 3,
		bays: 2,
		roof: "gable",
		entrySide: alternate ? -1 : 1,
		bayOffset: alternate ? .2 : .24,
		windowWidth: alternate ? 1.08 : 1.15,
		palette: Math.floor(seed / 2) % 3,
		windowSeed: seed % 3,
		exposedWest: exposed(-1),
		exposedEast: exposed(1),
		exposedBack
	};
}
function townhouseGeometry(plot, recipe, level = 0, storage = null, modular = false) {
	const { x, z, width, depth, height } = plot;
	if (![
		x,
		z,
		width,
		depth,
		height
	].every(Number.isFinite) || width < 4.8 || depth < 5.5 || height < recipe.ridge + .08 - 1e-6) throw new TypeError("Townhouse recipe does not fit plot");
	const w = width - .3, d = depth - (recipe.bayWindows ? .5 : .3), front = d / 2, openings = [], upperWall = recipe.upperWall ?? SURFACE.plaster;
	const buckets = storage ? storage.map((b) => {
		b.count = 0;
		return b;
	}) : Array.from({ length: 3 }, () => ({
		position: [],
		normal: [],
		uv: [],
		surface: [],
		color: []
	}));
	function quad(points, normal, surface, bucket = 0, uv) {
		points = points.map((p) => new THREE.Vector3(...p));
		if (new THREE.Vector3().subVectors(points[1], points[0]).cross(new THREE.Vector3().subVectors(points[2], points[0])).dot(new THREE.Vector3(...normal)) < 0) {
			points.reverse();
			if (uv) uv = uv.slice().reverse();
		}
		const b = buckets[bucket], axis = Math.abs(normal[1]) > .7 ? "y" : Math.abs(normal[0]) > .7 ? "x" : "z";
		for (const i of [
			0,
			1,
			2,
			0,
			2,
			3
		]) {
			const p = points[i], tint = palettes[recipe.palette][surface];
			if (storage) {
				const v = b.count++;
				if (v >= b.surface.length) throw new RangeError("Townhouse scratch capacity exceeded");
				b.position[v * 3] = p.x;
				b.position[v * 3 + 1] = p.y;
				b.position[v * 3 + 2] = p.z;
				for (let k = 0; k < 3; k++) {
					b.normal[v * 3 + k] = normal[k];
					b.color[v * 3 + k] = tint?.[k] ?? 1;
				}
				b.surface[v] = surface;
				b.uv[v * 2] = uv?.[i]?.[0] ?? (axis === "x" ? p.z : p.x);
				b.uv[v * 2 + 1] = uv?.[i]?.[1] ?? (axis === "y" ? p.z : p.y);
			} else {
				b.position.push(...p.toArray());
				b.normal.push(...normal);
				b.surface.push(surface);
				b.color.push(...tint || [
					1,
					1,
					1
				]);
				b.uv.push(...uv?.[i] || (axis === "x" ? [p.z, p.y] : axis === "y" ? [p.x, p.z] : [p.x, p.y]));
			}
		}
	}
	function box(x, y, z, w, h, d, surface, bucket = 0) {
		const X = [x - w / 2, x + w / 2], Y = [y - h / 2, y + h / 2], Z = [z - d / 2, z + d / 2];
		quad([
			[
				X[0],
				Y[0],
				Z[1]
			],
			[
				X[1],
				Y[0],
				Z[1]
			],
			[
				X[1],
				Y[1],
				Z[1]
			],
			[
				X[0],
				Y[1],
				Z[1]
			]
		], [
			0,
			0,
			1
		], surface, bucket);
		quad([
			[
				X[0],
				Y[0],
				Z[0]
			],
			[
				X[1],
				Y[0],
				Z[0]
			],
			[
				X[1],
				Y[1],
				Z[0]
			],
			[
				X[0],
				Y[1],
				Z[0]
			]
		], [
			0,
			0,
			-1
		], surface, bucket);
		for (const [xx, n] of [[X[0], -1], [X[1], 1]]) quad([
			[
				xx,
				Y[0],
				Z[0]
			],
			[
				xx,
				Y[0],
				Z[1]
			],
			[
				xx,
				Y[1],
				Z[1]
			],
			[
				xx,
				Y[1],
				Z[0]
			]
		], [
			n,
			0,
			0
		], surface, bucket);
		for (const [yy, n] of [[Y[0], -1], [Y[1], 1]]) quad([
			[
				X[0],
				yy,
				Z[0]
			],
			[
				X[1],
				yy,
				Z[0]
			],
			[
				X[1],
				yy,
				Z[1]
			],
			[
				X[0],
				yy,
				Z[1]
			]
		], [
			0,
			n,
			0
		], surface, bucket);
	}
	function facade(face, span, holes) {
		const frontFace = face === "front", back = face === "back", side = face === "east" ? 1 : -1, alongZ = frontFace || back, normal = alongZ ? [
			0,
			0,
			back ? -1 : 1
		] : [
			side,
			0,
			0
		];
		const useModules = modular && (frontFace || face === "west");
		const pt = (u, y, v = 0) => alongZ ? [
			back ? -u : u,
			y,
			(back ? -1 : 1) * (front + v)
		] : [
			side * (w / 2 + v),
			y,
			u
		];
		const piece = (u, y, v, wu, h, t, surface, bucket = 1) => {
			if ((level === 1 || back || side === 1 && !frontFace) && bucket === 1) {
				quad([
					pt(u - wu / 2, y - h / 2, v),
					pt(u + wu / 2, y - h / 2, v),
					pt(u + wu / 2, y + h / 2, v),
					pt(u - wu / 2, y + h / 2, v)
				], normal, surface, bucket);
				return;
			}
			const [px, py, pz] = pt(u, y, v);
			return alongZ ? box(px, py, pz, wu, h, t, surface, bucket) : box(px, py, pz, t, h, wu, surface, bucket);
		};
		const ys = [.../* @__PURE__ */ new Set([
			0,
			recipe.plinth ?? .35,
			recipe.ground,
			recipe.eaves,
			...holes.flatMap((o) => [o.y - o.h / 2, o.y + o.h / 2])
		])].sort((a, b) => a - b);
		for (let j = 1; j < ys.length; j++) {
			const y = (ys[j - 1] + ys[j]) / 2, active = holes.filter((o) => Math.abs(y - o.y) < o.h / 2).sort((a, b) => a.u - b.u);
			let left = -span / 2;
			const wallTo = (right) => {
				if (right > left + 1e-6) quad([
					pt(left, ys[j - 1]),
					pt(right, ys[j - 1]),
					pt(right, ys[j]),
					pt(left, ys[j])
				], normal, y < (recipe.plinth ?? .35) ? SURFACE.stone : y < recipe.ground ? recipe.groundWall ?? SURFACE.brick : upperWall);
			};
			for (const o of active) {
				wallTo(o.u - o.w / 2);
				left = Math.max(left, o.u + o.w / 2);
			}
			wallTo(span / 2);
		}
		holes.forEach((o, index) => {
			openings.push({
				...o,
				face
			});
			const a = o.u - o.w / 2, b = o.u + o.w / 2, lo = o.y - o.h / 2, hi = o.y + o.h / 2;
			const lateral = alongZ ? [
				back ? -1 : 1,
				0,
				0
			] : [
				0,
				0,
				1
			];
			for (const [u, sign] of [[a, 1], [b, -1]]) quad([
				pt(u, lo),
				pt(u, hi),
				pt(u, hi, -recipe.reveal),
				pt(u, lo, -recipe.reveal)
			], lateral.map((n) => n * sign), SURFACE.stone);
			for (const [y, sign] of [[lo, 1], [hi, -1]]) quad([
				pt(a, y),
				pt(b, y),
				pt(b, y, -recipe.reveal),
				pt(a, y, -recipe.reveal)
			], [
				0,
				sign,
				0
			], SURFACE.stone);
			const f = recipe.frame;
			if (!useModules) {
				for (const u of [a - f / 2, b + f / 2]) piece(u, o.y, .025, f, o.h + 2 * f, .09, SURFACE.trim);
				piece(o.u, hi + f / 2, .025, o.w, f, .09, SURFACE.trim);
			}
			if (o.type === "door" && !useModules) piece(o.u, o.y, -.185, o.w, o.h, .03, SURFACE.door, 0);
			else if (o.type !== "door") {
				if (level === 0 && !useModules) piece(o.u, lo - f / 2, .06, o.w + .22, .1, .15, SURFACE.stone);
				if (recipe.bayWindows && frontFace && o.y > recipe.ground) {
					box(o.u, o.y, front + .12, o.w + .28, o.h + .22, .24, SURFACE.stone, 1);
					box(o.u, o.y, front + .12, o.w, o.h, .18, SURFACE.glass, 2);
				}
				if (recipe.shutters && frontFace && level === 0 && o.y > recipe.ground) for (const s of [-1, 1]) for (const k of [0, 1]) piece(o.u + s * (o.w / 2 + f + .24), o.y + (k - .5) * (o.h / 2 + .01), .05, .42, o.h / 2 - .03, .06, SURFACE.door);
				if (useModules) return;
				quad([
					pt(o.u - .0275, lo, -recipe.reveal + .045),
					pt(o.u + .0275, lo, -recipe.reveal + .045),
					pt(o.u + .0275, hi, -recipe.reveal + .045),
					pt(o.u - .0275, hi, -recipe.reveal + .045)
				], normal, SURFACE.trim, 1);
				quad([
					pt(a, o.y + .09, -recipe.reveal + .05),
					pt(b, o.y + .09, -recipe.reveal + .05),
					pt(b, o.y + .145, -recipe.reveal + .05),
					pt(a, o.y + .145, -recipe.reveal + .05)
				], normal, SURFACE.trim, 1);
				const lit = (index * 5 + (frontFace ? 1 : 0) + recipe.windowSeed) % 7 < 3;
				const u0 = index * .137 + (frontFace ? 0 : .19) + recipe.windowSeed * .07, v0 = index * .271;
				quad([
					pt(a, lo, -recipe.reveal),
					pt(b, lo, -recipe.reveal),
					pt(b, hi, -recipe.reveal),
					pt(a, hi, -recipe.reveal)
				], normal, lit ? SURFACE.litGlass : SURFACE.glass, 2, [
					[u0, v0],
					[u0 + .78, v0],
					[u0 + .78, v0 + 1.65],
					[u0, v0 + 1.65]
				]);
			}
		});
	}
	const upper = Array.from({ length: recipe.floors - 1 }, (_, i) => recipe.ground + recipe.upper * (i + .52));
	const bayPositions = recipe.bays === 2 ? [-w * recipe.bayOffset, w * recipe.bayOffset] : Array.from({ length: recipe.bays }, (_, i) => (i - (recipe.bays - 1) / 2) * w / recipe.bays);
	const frontHoles = upper.flatMap((y) => bayPositions.map((u) => ({
		u,
		y,
		w: recipe.windowWidth,
		h: recipe.windowHeight,
		type: "window"
	})));
	if (recipe.bays === 2) frontHoles.push(recipe.garage ? {
		u: -recipe.entrySide * w * .22,
		y: 1.11,
		w: Math.min(2.5, w * .38),
		h: 2.1,
		type: "door"
	} : {
		u: -recipe.entrySide * w * .24,
		y: 1.65,
		w: 1.2,
		h: 1.5,
		type: "window"
	}, {
		u: recipe.entrySide * w * .24,
		y: .12 + 1.1,
		w: .95,
		h: 2.2,
		type: "door"
	});
	else bayPositions.forEach((u, i) => {
		const door = i === (recipe.entrySide > 0 ? recipe.bays - 1 : 0);
		frontHoles.push({
			u,
			y: door ? .12 + 1.1 : 1.65,
			w: door ? .95 : 1.2,
			h: door ? 2.2 : 1.5,
			type: door ? "door" : "window"
		});
	});
	const sideHoles = upper.flatMap((y) => [-d * .29, d * .19].map((u) => ({
		u,
		y,
		w: 1,
		h: Math.min(1.45, recipe.windowHeight),
		type: "window"
	})));
	sideHoles.unshift({
		u: d * .19,
		y: 1.65,
		w: 1,
		h: 1.35,
		type: "window"
	});
	facade("front", w, frontHoles);
	if (recipe.exposedWest) facade("west", d, sideHoles);
	else quad([
		[
			-w / 2,
			0,
			-d / 2
		],
		[
			-w / 2,
			0,
			d / 2
		],
		[
			-w / 2,
			recipe.eaves,
			d / 2
		],
		[
			-w / 2,
			recipe.eaves,
			-d / 2
		]
	], [
		-1,
		0,
		0
	], upperWall);
	if (recipe.exposedBack !== false) facade("back", w, frontHoles.filter((o) => o.type === "window"));
	else quad([
		[
			-w / 2,
			0,
			-d / 2
		],
		[
			w / 2,
			0,
			-d / 2
		],
		[
			w / 2,
			recipe.eaves,
			-d / 2
		],
		[
			-w / 2,
			recipe.eaves,
			-d / 2
		]
	], [
		0,
		0,
		-1
	], upperWall);
	if (recipe.exposedEast !== false) facade("east", d, sideHoles);
	else quad([
		[
			w / 2,
			0,
			-d / 2
		],
		[
			w / 2,
			0,
			d / 2
		],
		[
			w / 2,
			recipe.eaves,
			d / 2
		],
		[
			w / 2,
			recipe.eaves,
			-d / 2
		]
	], [
		1,
		0,
		0
	], upperWall);
	if (level === 0) {
		for (const side of [-1, 1]) box(side * (w / 2 - .1), recipe.eaves / 2, front + .045, .065, recipe.eaves - .16, .065, SURFACE.trim, 1);
		box(0, recipe.eaves - .2, front + .06, w, .09, .1, SURFACE.trim, 1);
	}
	if (level === 0 && recipe.bands !== false) for (const y of [recipe.ground, recipe.ground + recipe.upper]) {
		const out = recipe.eaves - y < .2 ? .12 : .14;
		box(0, y, 0, w + out, .12, d + out, SURFACE.stone, 1);
	}
	if (!modular) box(0, recipe.eaves - .09, 0, width - .04, .18, depth - .04, SURFACE.trim);
	const half = width / 2 - .02, rz = (recipe.bayWindows ? d : depth) / 2 - .02, dy = recipe.ridge - recipe.eaves, slope = Math.hypot(half, dy);
	if (recipe.roof === "side" || recipe.roof === "hip") {
		const a = recipe.roof === "hip" ? Math.max(0, half - rz) : half, sz = Math.hypot(rz, dy);
		for (const side of [-1, 1]) {
			const n = new THREE.Vector3(0, rz, side * dy).normalize().toArray();
			quad([
				[
					-a,
					recipe.ridge,
					0
				],
				[
					-half,
					recipe.eaves,
					side * rz
				],
				[
					half,
					recipe.eaves,
					side * rz
				],
				[
					a,
					recipe.ridge,
					0
				]
			], n, SURFACE.roof, 0, [
				[-half, 0],
				[-half, sz],
				[half, sz],
				[half, 0]
			]);
			if (recipe.roof === "hip") {
				const m = new THREE.Vector3(side * dy, half - a, 0).normalize().toArray();
				quad([
					[
						side * half,
						recipe.eaves,
						-rz
					],
					[
						side * half,
						recipe.eaves,
						rz
					],
					[
						side * a,
						recipe.ridge,
						0
					],
					[
						side * a,
						recipe.ridge,
						0
					]
				], m, SURFACE.roof, 0, [
					[-rz, 0],
					[rz, 0],
					[0, sz],
					[0, sz]
				]);
			} else {
				const xx = side * w / 2, ge = recipe.ridge - dy * (d / 2) / rz;
				quad([
					[
						xx,
						recipe.eaves,
						-d / 2
					],
					[
						xx,
						recipe.eaves,
						d / 2
					],
					[
						xx,
						ge,
						d / 2
					],
					[
						xx,
						ge,
						-d / 2
					]
				], [
					side,
					0,
					0
				], SURFACE.plaster);
				quad([
					[
						xx,
						ge,
						-d / 2
					],
					[
						xx,
						ge,
						d / 2
					],
					[
						xx,
						recipe.ridge,
						0
					],
					[
						xx,
						recipe.ridge,
						0
					]
				], [
					side,
					0,
					0
				], SURFACE.plaster);
			}
		}
		box(0, recipe.ridge + .02, 0, Math.max(.14, 2 * a), .12, .14, SURFACE.roof);
	} else {
		for (const side of [-1, 1]) {
			const n = new THREE.Vector3(side * dy, half, 0).normalize().toArray();
			quad([
				[
					0,
					recipe.ridge,
					-rz
				],
				[
					side * half,
					recipe.eaves,
					-rz
				],
				[
					side * half,
					recipe.eaves,
					rz
				],
				[
					0,
					recipe.ridge,
					rz
				]
			], n, SURFACE.roof, 0, [
				[-rz, 0],
				[-rz, slope],
				[rz, slope],
				[rz, 0]
			]);
		}
		const gableEdge = recipe.ridge - dy * (w / 2) / half;
		for (const [zz, n] of [[front, 1], [-front, -1]]) {
			quad([
				[
					-w / 2,
					recipe.eaves,
					zz
				],
				[
					w / 2,
					recipe.eaves,
					zz
				],
				[
					w / 2,
					gableEdge,
					zz
				],
				[
					-w / 2,
					gableEdge,
					zz
				]
			], [
				0,
				0,
				n
			], SURFACE.plaster);
			quad([
				[
					-w / 2,
					gableEdge,
					zz
				],
				[
					w / 2,
					gableEdge,
					zz
				],
				[
					0,
					recipe.ridge,
					zz
				],
				[
					0,
					recipe.ridge,
					zz
				]
			], [
				0,
				0,
				n
			], SURFACE.plaster);
		}
		box(0, recipe.ridge + .02, 0, .14, .12, (recipe.bayWindows ? d : depth) - .04, SURFACE.roof);
	}
	if (recipe.entryGable) {
		const cx = frontHoles.find((o) => o.type === "door")?.u ?? 0, base = Math.max(2.3, Math.min(2.72, recipe.ground - .3)), peak = base + .34, z0 = front - .12, z1 = front + .12, leftNormal = new THREE.Vector3(peak - base, -.76, 0).normalize().toArray(), rightNormal = new THREE.Vector3(peak - base, .76, 0).normalize().toArray();
		for (const x of [cx - .62, cx + .62]) box(x, base / 2, (z0 + z1) / 2, .12, base, .24, SURFACE.stone, 1);
		quad([
			[
				cx - .76,
				base,
				z1
			],
			[
				cx + .76,
				base,
				z1
			],
			[
				cx,
				peak,
				z1
			],
			[
				cx,
				peak,
				z1
			]
		], [
			0,
			0,
			1
		], SURFACE.stone, 1);
		quad([
			[
				cx - .76,
				base,
				z0
			],
			[
				cx,
				peak,
				z0
			],
			[
				cx,
				peak,
				z1
			],
			[
				cx - .76,
				base,
				z1
			]
		], leftNormal, SURFACE.roof, 0);
		quad([
			[
				cx,
				peak,
				z0
			],
			[
				cx + .76,
				base,
				z0
			],
			[
				cx + .76,
				base,
				z1
			],
			[
				cx,
				peak,
				z1
			]
		], rightNormal, SURFACE.roof, 0);
	}
	if (recipe.chimney) {
		const top = height - .02, base = recipe.eaves + dy * .35;
		box(-w * .31, (top + base) / 2 - .01, -d * .18, .55, top - base - .02, .55, SURFACE.brick);
		box(-w * .31, top - .08, -d * .18, .68, .16, .68, SURFACE.stone, 1);
	}
	if (recipe.gardenPair) {
		const z = rz * .48, y = recipe.eaves + dy * (1 - z / rz), h = Math.min(.34, dy * .35);
		for (const x of [-w * .25, w * .25]) {
			box(x, y + h / 2, z, .82, h, .75, SURFACE.stone);
			box(x, y + h + .03, z, .9, .06, .8, SURFACE.trim, 1);
		}
	}
	return {
		geometries: buckets.map((data) => {
			const geometry = new THREE.BufferGeometry();
			for (const [key, size] of [
				["position", 3],
				["normal", 3],
				["uv", 2],
				["surface", 1],
				["color", 3]
			]) geometry.setAttribute(key === "surface" ? "aSurface" : key, new THREE.Float32BufferAttribute(storage ? data[key].subarray(0, data.count * size) : data[key], size));
			geometry.computeBoundingBox();
			geometry.computeBoundingSphere();
			return geometry;
		}),
		metadata: {
			plotId: plot.id,
			openings,
			front,
			recipe
		}
	};
}
new URL("../../assets/processed/buildings/townhouse-kit.glb?v=3", import.meta.url).href;
const moduleNames = {
	window: [
		"window_sash_6light_01",
		"window_sash_4light_02",
		"window_tall_8light_03",
		"window_paired_sash_04",
		"window_slim_sash_05",
		"window_shop_upper_06",
		"window_broad_sash_07",
		"window_grille_08",
		"window_balconette_09"
	],
	door: [
		"door_recessed_panel_01",
		"door_glazed_top_02",
		"door_sidelight_03",
		"door_double_leaf_04",
		"storefront_timber_05",
		"storefront_pilaster_06",
		"door_gated_07",
		"door_rollshutter_08"
	],
	cornice: [
		"cornice_classical_01",
		"cornice_bracketed_02",
		"string_course_03",
		"cornice_stepped_04",
		"cornice_terrace_05",
		"cornice_parapet_06"
	],
	roof: [
		"roof_chimney_brick_01",
		"roof_chimney_stone_02",
		"roof_dormer_sash_03",
		"roof_ridge_vent_04",
		"roof_ridge_finial_05",
		"roof_water_tank_06"
	]
};
const SP = {
	upper: [
		8,
		1,
		8,
		0,
		4,
		8
	],
	ground: [
		7,
		7,
		7,
		2
	],
	side: [
		1,
		0,
		4,
		7
	],
	door: [
		6,
		7,
		6,
		0,
		7
	],
	cornice: [
		5,
		5,
		2,
		0,
		5
	],
	roof: [
		3,
		5,
		3,
		0,
		5,
		3
	]
};
const lotHash = (id) => {
	let seed = 0x811c9dc5;
	for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
	return seed;
};
function roofDetail(plot, recipe, variety = false) {
	const hash = lotHash(plot.id), sp = variety && plot.x < 0, w = plot.width - .3, d = plot.depth - .3, index = sp ? SP.roof[(hash >>> 2) % 6] : (hash >>> 2) % 5;
	if (!recipe.roof || recipe.roof === "gable") {
		const x = (hash % 2 ? 1 : -1) * w * .28;
		return {
			index,
			x,
			y: recipe.ridge - (recipe.ridge - recipe.eaves) * Math.abs(x) / (w / 2)
		};
	}
	const a = recipe.roof === "hip" ? Math.max(0, w / 2 - d / 2) : w / 2;
	return {
		index: index === 2 ? 0 : index,
		x: a > 1.2 ? (hash % 2 ? 1 : -1) * a * .55 : 0,
		y: recipe.ridge - .04
	};
}
function modularGeometry(plot, recipe, modules, variety = false) {
	const sp = variety && plot.x < 0, { geometries, metadata } = townhouseGeometry(plot, recipe, 0, null, true), extra = [
		[],
		[],
		[]
	], w = plot.width - .3;
	plot.depth - .3;
	const front = metadata.front;
	const moduleGeometry = (category, index, position, rotation, scale, surfaceByRole, tone) => {
		const name = moduleNames[category][index % moduleNames[category].length], module = modules.get(name);
		const anchor = {
			window: "center of sill line on facade plane",
			door: "center of threshold on facade plane",
			cornice: "center of wall run at underside datum",
			roof: "center of roof contact footprint"
		}[category];
		if (!module || module.category !== category || module.anchor !== anchor) throw new Error(`Townhouse kit contract mismatch for ${name}`);
		const roleOrder = {
			mass: 0,
			trim: 1,
			glass: 2
		}, palette = palettes[recipe.palette];
		for (const [role, items] of Object.entries(module.roles)) for (const source of items) {
			const geometry = source.clone(), matrix = new THREE.Matrix4().compose(position, rotation, scale);
			geometry.applyMatrix4(matrix);
			const surface = surfaceByRole[role];
			geometry.setAttribute("aSurface", new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(surface), 1));
			const tint = tone ?? palette[surface] ?? [
				1,
				1,
				1
			], colors = new Float32Array(geometry.attributes.position.count * 3);
			for (let i = 0; i < colors.length; i += 3) colors.set(tint, i);
			geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
			if (!geometry.attributes.normal) geometry.computeVertexNormals();
			extra[roleOrder[role]].push(geometry);
		}
	};
	const hash = lotHash(plot.id);
	const faceIndices = {
		front: 0,
		west: 0
	};
	for (const [index, o] of metadata.openings.entries()) {
		if (o.face !== "front" && o.face !== "west") continue;
		const face = o.face === "front", angle = face ? 0 : -Math.PI / 2, rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);
		const faceIndex = faceIndices[o.face]++;
		const x = face ? o.u : -w / 2, z = face ? front : o.u, scale = new THREE.Vector3(o.w, o.h, 1);
		if (o.type === "window") {
			const wi = sp ? SP[face ? o.y < recipe.ground ? "ground" : "upper" : "side"][(hash >>> 3) % (face ? o.y < recipe.ground ? 4 : 6 : 4)] : variety ? ((hash >>> 3) + (o.y < recipe.ground ? 2 : 0) + (face ? 0 : 3)) % 7 : (recipe.windowSeed + index + (face ? 0 : 3)) % 7, name = moduleNames.window[wi], dims = [
				[.92, 1.48],
				[1.05, 1.48],
				[.88, 1.72],
				[1.34, 1.55],
				[.76, 1.44],
				[1.28, 1.12],
				[1.48, 1.58],
				[.92, 1.48],
				[1.2, 1.5]
			][moduleNames.window.indexOf(name)];
			scale.set(o.w / dims[0], o.h / dims[1], 1);
			const lit = (faceIndex * 5 + (face ? 1 : 0) + recipe.windowSeed) % 7 < 3;
			moduleGeometry("window", wi, new THREE.Vector3(x, o.y - o.h / 2, face ? z - .06 : z), rotation, scale, {
				mass: SURFACE.stone,
				trim: SURFACE.trim,
				glass: lit ? SURFACE.litGlass : SURFACE.glass
			});
		} else {
			const doorIndex = o.w > 1.6 ? 7 : sp ? SP.door[(hash >>> 5) % 5] : variety ? (hash >>> 5) % 4 : (recipe.windowSeed + (recipe.structural === "B" ? 3 : 0)) % 6, dims = [
				[1.02, 2.24],
				[1.02, 2.32],
				[1.34, 2.35],
				[1.48, 2.42],
				[2.05, 2.62],
				[2.32, 2.72],
				[1.02, 2.3],
				[1.02, 2.3]
			][doorIndex];
			scale.set(o.w / dims[0], o.h / dims[1], 1);
			moduleGeometry("door", doorIndex, new THREE.Vector3(x, .09, z - .06), rotation, scale, {
				mass: SURFACE.door,
				trim: SURFACE.trim,
				glass: SURFACE.glass
			});
		}
	}
	const corniceY = recipe.eaves - .3;
	moduleGeometry("cornice", sp ? SP.cornice[(hash >>> 7) % 5] : variety ? (hash >>> 7) % 5 : (recipe.palette + recipe.windowSeed) % 5, new THREE.Vector3(0, corniceY, front - .12), new THREE.Quaternion(), new THREE.Vector3(w / 5.08, 1, 1), {
		mass: SURFACE.stone,
		trim: SURFACE.trim,
		glass: SURFACE.glass
	});
	const roof = roofDetail(plot, recipe, variety);
	moduleGeometry("roof", roof.index, new THREE.Vector3(roof.x, roof.y, 0), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1), roof.index === 5 ? {
		mass: SURFACE.trim,
		trim: SURFACE.trim,
		glass: SURFACE.glass
	} : {
		mass: SURFACE.roof,
		trim: SURFACE.roof,
		glass: SURFACE.glass
	}, roof.index === 5 ? [
		.2,
		.42,
		.74
	] : void 0);
	return geometries.map((base, i) => {
		const merged = mergeGeometries([base, ...extra[i]], false);
		base.dispose();
		extra[i].forEach((g) => g.dispose());
		if (!merged) throw new Error("Unable to merge townhouse modules");
		merged.computeBoundingBox();
		merged.computeBoundingSphere();
		return merged;
	});
}
const names = [
	"slice-mass",
	"slice-details",
	"slice-glass"
];
function part(geometry, i, materials) {
	const mesh = new THREE.Mesh(geometry, i === 2 ? materials.glass : materials.architecture);
	mesh.name = names[i];
	mesh.castShadow = i === 0;
	mesh.receiveShadow = true;
	return mesh;
}
function createTownhouseSlice(plot, recipe = townhouseRecipe(plot), level = 0) {
	const { geometries, metadata } = townhouseGeometry(plot, recipe, level), materials = townhouseMaterials();
	const group = new THREE.Group();
	group.name = "townhouse-visual-slice";
	group.position.set(plot.x, 0, plot.z);
	geometries.forEach((geometry, i) => group.add(part(geometry, i, materials)));
	group.userData = metadata;
	return group;
}
east(820);
Object.freeze([...Array.from({ length: 5 }, (_, i) => `block-679--80-${i}`), ...Array.from({ length: 4 }, (_, i) => `block-712--80-${i}`)]);
Object.freeze(["block--295--80", "block--247--93"]);
function midriseRecipe(plot) {
	let seed = 0x811c9dc5;
	for (const c of plot.id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
	return {
		floors: Math.min(8, Math.max(4, Math.round(plot.height / 3.3))),
		bays: Math.max(3, Math.round(plot.width / 2.8)),
		ground: 3.6,
		reveal: .34,
		roof: "parapet",
		windowSeed: seed % 5,
		palette: seed % 3
	};
}
function createMidriseSlice(plot, recipe = midriseRecipe(plot)) {
	const { x, z, width, depth, height } = plot;
	if (plot.kind !== "midrise" || ![
		x,
		z,
		width,
		depth,
		height
	].every(Number.isFinite) || width < 8 || depth < 6 || height < 12 && !recipe.compact || height < 6) throw new TypeError("Invalid midrise slice plot");
	const w = width - .4, d = depth - .4, roofY = height - 1.1, upper = (roofY - recipe.ground) / (recipe.floors - 1);
	const buckets = Array.from({ length: 3 }, () => ({
		position: [],
		normal: [],
		uv: [],
		aSurface: [],
		color: []
	})), openings = [];
	const plaster = [
		[
			1,
			.99,
			.96
		],
		[
			.97,
			.99,
			1
		],
		[
			1,
			.98,
			.94
		]
	][recipe.palette];
	const colors = {
		[SURFACE.plaster]: plaster,
		[SURFACE.brick]: [
			.83,
			.87,
			.9
		],
		[SURFACE.stone]: [
			.9,
			.93,
			.96
		],
		[SURFACE.roof]: [
			.78,
			.83,
			.88
		]
	};
	function quad(points, normal, surface, bucket = 0, uv) {
		const p = points.map((v) => new THREE.Vector3(...v));
		if (new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[2], p[0])).dot(new THREE.Vector3(...normal)) < 0) {
			p.reverse();
			if (uv) uv = uv.slice().reverse();
		}
		const b = buckets[bucket], axis = Math.abs(normal[1]) > .7 ? "y" : Math.abs(normal[0]) > .7 ? "x" : "z";
		for (const i of [
			0,
			1,
			2,
			0,
			2,
			3
		]) {
			const v = p[i];
			b.position.push(v.x, v.y, v.z);
			b.normal.push(...normal);
			b.aSurface.push(surface);
			b.color.push(...colors[surface] || [
				1,
				1,
				1
			]);
			b.uv.push(...uv?.[i] || (axis === "x" ? [v.z, v.y] : axis === "y" ? [v.x, v.z] : [v.x, v.y]));
		}
	}
	function box(cx, cy, cz, bw, bh, bd, surface, bucket = 0) {
		const X = [cx - bw / 2, cx + bw / 2], Y = [cy - bh / 2, cy + bh / 2], Z = [cz - bd / 2, cz + bd / 2];
		for (const [zz, n] of [[Z[0], -1], [Z[1], 1]]) quad([
			[
				X[0],
				Y[0],
				zz
			],
			[
				X[1],
				Y[0],
				zz
			],
			[
				X[1],
				Y[1],
				zz
			],
			[
				X[0],
				Y[1],
				zz
			]
		], [
			0,
			0,
			n
		], surface, bucket);
		for (const [xx, n] of [[X[0], -1], [X[1], 1]]) quad([
			[
				xx,
				Y[0],
				Z[0]
			],
			[
				xx,
				Y[0],
				Z[1]
			],
			[
				xx,
				Y[1],
				Z[1]
			],
			[
				xx,
				Y[1],
				Z[0]
			]
		], [
			n,
			0,
			0
		], surface, bucket);
		for (const [yy, n] of [[Y[0], -1], [Y[1], 1]]) quad([
			[
				X[0],
				yy,
				Z[0]
			],
			[
				X[1],
				yy,
				Z[0]
			],
			[
				X[1],
				yy,
				Z[1]
			],
			[
				X[0],
				yy,
				Z[1]
			]
		], [
			0,
			n,
			0
		], surface, bucket);
	}
	function facade(face, span, bays) {
		const front = face === "front", back = face === "back", alongZ = front || back, side = face === "east" ? 1 : -1, normal = alongZ ? [
			0,
			0,
			back ? -1 : 1
		] : [
			side,
			0,
			0
		];
		const pt = (u, y, v = 0) => alongZ ? [
			back ? -u : u,
			y,
			(back ? -1 : 1) * (d / 2 + v)
		] : [
			side * (w / 2 + v),
			y,
			u
		];
		const panel = (u, y, v, pw, ph, surface, bucket = 1) => quad([
			pt(u - pw / 2, y - ph / 2, v),
			pt(u + pw / 2, y - ph / 2, v),
			pt(u + pw / 2, y + ph / 2, v),
			pt(u - pw / 2, y + ph / 2, v)
		], normal, surface, bucket);
		const positions = Array.from({ length: bays }, (_, i) => (i - (bays - 1) / 2) * span / bays), holes = [];
		for (let f = 1; f < recipe.floors; f++) for (const u of positions) holes.push({
			u,
			y: recipe.ground + (f - .5) * upper,
			w: front ? 1.58 : 1.42,
			h: recipe.windowHeight ?? 1.8,
			type: "window"
		});
		for (let i = 0; i < bays; i++) {
			const door = front && i === Math.floor(bays / 2);
			holes.push({
				u: positions[i],
				y: door ? 1.42 : recipe.compact ? Math.min(1.72, recipe.ground * .52) : 1.72,
				w: door ? 1.5 : 1.7,
				h: door ? 2.6 : Math.min(2.25, recipe.ground - .4),
				type: door ? "door" : "window"
			});
		}
		const ys = [.../* @__PURE__ */ new Set([
			0,
			.3,
			recipe.ground,
			roofY,
			...holes.flatMap((o) => [o.y - o.h / 2, o.y + o.h / 2])
		])].sort((a, b) => a - b);
		for (let j = 1; j < ys.length; j++) {
			const y = (ys[j - 1] + ys[j]) / 2, active = holes.filter((o) => Math.abs(y - o.y) < o.h / 2).sort((a, b) => a.u - b.u);
			let left = -span / 2;
			const wallTo = (right) => {
				if (right > left + 1e-6) quad([
					pt(left, ys[j - 1]),
					pt(right, ys[j - 1]),
					pt(right, ys[j]),
					pt(left, ys[j])
				], normal, y < recipe.ground ? SURFACE.stone : SURFACE.plaster);
			};
			for (const o of active) {
				wallTo(o.u - o.w / 2);
				left = Math.max(left, o.u + o.w / 2);
			}
			wallTo(span / 2);
		}
		for (const [i, o] of holes.entries()) {
			const a = o.u - o.w / 2, b = o.u + o.w / 2, lo = o.y - o.h / 2, hi = o.y + o.h / 2, r = recipe.reveal + (o.type === "door" ? .12 : 0), f = .085;
			openings.push({
				...o,
				face,
				reveal: r
			});
			const lateral = alongZ ? [
				back ? -1 : 1,
				0,
				0
			] : [
				0,
				0,
				1
			];
			for (const [u, n] of [[a, 1], [b, -1]]) quad([
				pt(u, lo),
				pt(u, hi),
				pt(u, hi, -r),
				pt(u, lo, -r)
			], lateral.map((v) => v * n), SURFACE.stone);
			for (const [y, n] of [[lo, 1], [hi, -1]]) quad([
				pt(a, y),
				pt(b, y),
				pt(b, y, -r),
				pt(a, y, -r)
			], [
				0,
				n,
				0
			], SURFACE.stone);
			for (const u of [a - f / 2, b + f / 2]) panel(u, o.y, .035, f, o.h + 2 * f, SURFACE.trim);
			for (const y of [lo - f / 2, hi + f / 2]) panel(o.u, y, .035, o.w, f, SURFACE.trim);
			if (o.type === "door") panel(o.u, o.y, -r, o.w, o.h, SURFACE.door, 0);
			else {
				const lit = (i + recipe.windowSeed + (front ? 0 : 2)) % 7 === 0;
				panel(o.u, o.y, -r, o.w, o.h, lit ? SURFACE.litGlass : SURFACE.glass, 2);
				panel(o.u, o.y, -r + .06, .055, o.h, SURFACE.trim);
				panel(o.u, o.y + .16, -r + .065, o.w, .055, SURFACE.trim);
				if (!recipe.simplified) {
					if (front) box(o.u, hi + .09, d / 2 + .05, o.w + .24, .1, .15, SURFACE.stone, 1);
					if (back) panel(o.u, lo - .075, .08, o.w + .18, .12, SURFACE.stone);
					else if (front) box(o.u, lo - .075, d / 2 + .045, o.w + .18, .12, .16, SURFACE.stone, 1);
					else box(side * (w / 2 + .045), lo - .075, o.u, .16, .12, o.w + .18, SURFACE.stone, 1);
				}
				if (lo > recipe.ground) panel(o.u, lo - .3, .012, o.w, .34, SURFACE.brick, 0);
			}
		}
		if (recipe.bayWindows && front) {
			for (const o of holes) if (o.type === "window" && o.y > recipe.ground) {
				box(o.u, o.y, d / 2 + .03, o.w + .28, o.h + .24, .28, SURFACE.stone, 1);
				box(o.u, o.y, d / 2 + .03, o.w, o.h, .18, SURFACE.glass, 2);
			}
		}
		if (recipe.brise && front) for (let f = 1; f < recipe.floors; f++) box(0, recipe.ground + f * upper - .08, d / 2, w + .08, .14, .32, SURFACE.stone, 1);
		if (!back && recipe.emphasis !== "horizontal") for (let i = 0; i <= bays; i++) {
			const u = -span / 2 + .14 + i * (span - .28) / bays, h = roofY - .19 - recipe.ground, y = recipe.ground + h / 2;
			if (front) box(u, y, d / 2 + .045, .16, h, .12, SURFACE.trim, 0);
			else box(side * (w / 2 + .045), y, u, .12, h, .16, SURFACE.trim, 0);
		}
	}
	facade("front", w, recipe.bays);
	facade("east", d, 3);
	facade("west", d, 3);
	if (recipe.exposedBack !== false) facade("back", w, Math.max(2, recipe.bays - 1));
	else quad([
		[
			-w / 2,
			0,
			-d / 2
		],
		[
			w / 2,
			0,
			-d / 2
		],
		[
			w / 2,
			roofY,
			-d / 2
		],
		[
			-w / 2,
			roofY,
			-d / 2
		]
	], [
		0,
		0,
		-1
	], SURFACE.plaster);
	if (!recipe.simplified) for (let f = 0; f < recipe.floors - 1; f++) box(0, recipe.ground + f * upper - .055, 0, w + .16, .11, d + .16, SURFACE.trim, 1);
	box(0, roofY - .1, 0, w + .22, .2, d + .22, SURFACE.stone);
	box(0, roofY + .025, 0, w - .04, .05, d - .04, SURFACE.roof);
	for (const zz of [-d / 2 + .09, d / 2 - .09]) box(0, roofY + .32, zz, w, .64, .18, SURFACE.plaster);
	for (const xx of [-w / 2 + .09, w / 2 - .09]) box(xx, roofY + .32, 0, .18, .64, d, SURFACE.plaster);
	for (const zz of [-d / 2 + .09, d / 2 - .09]) box(0, roofY + .66, zz, w + .08, .06, .24, SURFACE.stone, 1);
	for (const xx of [-w / 2 + .09, w / 2 - .09]) box(xx, roofY + .66, 0, .24, .06, d + .08, SURFACE.stone, 1);
	if (recipe.rooftop !== false) {
		box(-w * .2, roofY + .4, -d * .18, w * .27, .8, d * .25, SURFACE.stone);
		box(-w * .2, roofY + .83, -d * .18, w * .28, .06, d * .26, SURFACE.roof);
		box(w * .23, roofY + .26, -d * .22, 1.25, .52, 1.7, SURFACE.roof);
	}
	if (recipe.penthouse === 1) {
		box(w * .08, roofY + .55, -d * .12, w * .58, 1, d * .46, SURFACE.plaster);
		box(w * .08, roofY + 1.03, -d * .12, w * .62, .07, d * .5, SURFACE.stone, 1);
	} else if (recipe.penthouse === 2) {
		box(-w * .24, roofY + .5, d * .1, 1.9, 1, 1.9, SURFACE.roof);
		box(w * .22, roofY + .4, -d * .1, 2.2, .8, 1.6, SURFACE.stone);
	}
	if (recipe.mansion) {
		const base = roofY + .64, peak = roofY + .98, z = d / 2 - .08, half = w * .28;
		box(0, roofY + .78, d * .18, w * .42, .28, d * .5, SURFACE.plaster);
		box(0, base - .07, z, half * 2 + .18, .14, .2, SURFACE.stone, 1);
		quad([
			[
				-half,
				base,
				z
			],
			[
				half,
				base,
				z
			],
			[
				0,
				peak,
				z
			],
			[
				0,
				peak,
				z
			]
		], [
			0,
			0,
			1
		], SURFACE.stone, 1);
	}
	if (recipe.steppedRoof) {
		const base = roofY + .36, z = d / 2 - .18, span = w / 3;
		for (let i = 0; i < 3; i++) {
			const h = i === 1 ? .56 : .28, x = (i - 1) * span;
			box(x, base + h / 2, z, span, h, .3, SURFACE.brick);
			box(x, base + h - .02, z, span, .07, .34, SURFACE.stone, 1);
		}
	}
	if (recipe.gardenRoof) {
		for (const x of [-w * .34, w * .34]) box(x, roofY + .48, -d * .12, .82, .34, .72, SURFACE.stone);
		for (const x of [-w * .24, w * .24]) for (const z of [-d * .18, d * .18]) box(x, roofY + .77, z, .1, .24, .1, SURFACE.stone, 1);
		for (const x of [-w * .24, w * .24]) box(x, roofY + .91, 0, .1, .08, d * .42, SURFACE.trim, 1);
	}
	const entrance = (Math.floor(recipe.bays / 2) - (recipe.bays - 1) / 2) * w / recipe.bays;
	if (!recipe.noCanopy) box(entrance, 2.92, d / 2 - .27, 2.65, .14, .82, SURFACE.roof);
	box(entrance, .06, d / 2 - .22, 2.5, .12, .72, SURFACE.stone);
	const materials = townhouseMaterials(), g = new THREE.Group();
	g.name = plot.id;
	g.position.set(x, 0, z);
	buckets.forEach((data, k) => {
		const geometry = new THREE.BufferGeometry();
		for (const [key, size] of [
			["position", 3],
			["normal", 3],
			["uv", 2],
			["aSurface", 1],
			["color", 3]
		]) geometry.setAttribute(key, new THREE.Float32BufferAttribute(data[key], size));
		geometry.computeBoundingBox();
		geometry.computeBoundingSphere();
		const mesh = new THREE.Mesh(geometry, k === 2 ? materials.glass : materials.architecture);
		mesh.name = [
			"midrise-mass",
			"midrise-trim",
			"midrise-glass"
		][k];
		mesh.castShadow = k !== 1;
		mesh.receiveShadow = true;
		g.add(mesh);
	});
	g.userData = {
		archetype: "midrise-slice",
		plotId: plot.id,
		recipe,
		openings
	};
	return g;
}
// js/world/office-slice.js
function officeRecipe(plot) {
	let seed = 0x811c9dc5;
	for (const c of plot.id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
	return {
		floors: Math.max(3, Math.round((plot.height - 4.2) / 3.6) + 1),
		bays: Math.max(2, Math.round((plot.width - .4) / 3.5)),
		lobbyHeight: 4.2,
		reveal: .32,
		windowSeed: seed % 11
	};
}
function createOfficeSlice(plot, recipe = officeRecipe(plot)) {
	const { x, z, width, depth, height } = plot;
	if (plot.kind !== "office" || ![
		x,
		z,
		width,
		depth,
		height
	].every(Number.isFinite) || width < 8 || depth < 8 || height < 12) throw new TypeError("Invalid office slice plot");
	const inset = recipe.depth ? .3 : 0, w = width - .4 - 2 * inset, d = depth - .4 - 2 * inset, top = height - 1.25, step = (top - recipe.lobbyHeight) / (recipe.floors - 1);
	const buckets = Array.from({ length: 3 }, () => ({
		position: [],
		normal: [],
		uv: [],
		aSurface: [],
		color: []
	}));
	const colors = {
		[SURFACE.stone]: [
			.84,
			.91,
			.97
		],
		[SURFACE.trim]: [
			.81,
			.91,
			1
		],
		[SURFACE.roof]: [
			.55,
			.69,
			.83
		],
		[SURFACE.plaster]: [
			.88,
			.95,
			1
		],
		[SURFACE.glass]: [
			.93,
			1,
			1
		],
		[SURFACE.litGlass]: [
			1,
			.96,
			.88
		]
	};
	function quad(points, normal, surface, bucket = 0, color = colors[surface] || [
		1,
		1,
		1
	]) {
		const p = points.map((v) => new THREE.Vector3(...v));
		if (new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[2], p[0])).dot(new THREE.Vector3(...normal)) < 0) p.reverse();
		const b = buckets[bucket], axis = Math.abs(normal[1]) > .7 ? "y" : Math.abs(normal[0]) > .7 ? "x" : "z";
		for (const i of [
			0,
			1,
			2,
			0,
			2,
			3
		]) {
			const v = p[i];
			b.position.push(v.x, v.y, v.z);
			b.normal.push(...normal);
			b.aSurface.push(surface);
			b.color.push(...color);
			b.uv.push(...axis === "x" ? [v.z, v.y] : axis === "y" ? [v.x, v.z] : [v.x, v.y]);
		}
	}
	function box(cx, cy, cz, bw, bh, bd, surface, bucket = 0) {
		const X = [cx - bw / 2, cx + bw / 2], Y = [cy - bh / 2, cy + bh / 2], Z = [cz - bd / 2, cz + bd / 2];
		for (const [zz, n] of [[Z[0], -1], [Z[1], 1]]) quad([
			[
				X[0],
				Y[0],
				zz
			],
			[
				X[1],
				Y[0],
				zz
			],
			[
				X[1],
				Y[1],
				zz
			],
			[
				X[0],
				Y[1],
				zz
			]
		], [
			0,
			0,
			n
		], surface, bucket);
		for (const [xx, n] of [[X[0], -1], [X[1], 1]]) quad([
			[
				xx,
				Y[0],
				Z[0]
			],
			[
				xx,
				Y[0],
				Z[1]
			],
			[
				xx,
				Y[1],
				Z[1]
			],
			[
				xx,
				Y[1],
				Z[0]
			]
		], [
			n,
			0,
			0
		], surface, bucket);
		for (const [yy, n] of [[Y[0], -1], [Y[1], 1]]) quad([
			[
				X[0],
				yy,
				Z[0]
			],
			[
				X[1],
				yy,
				Z[0]
			],
			[
				X[1],
				yy,
				Z[1]
			],
			[
				X[0],
				yy,
				Z[1]
			]
		], [
			0,
			n,
			0
		], surface, bucket);
	}
	function facade(face, span, bays) {
		const front = face === "front", back = face === "back", side = face === "east" ? 1 : -1;
		const normal = front ? [
			0,
			0,
			1
		] : back ? [
			0,
			0,
			-1
		] : [
			side,
			0,
			0
		];
		const pt = (u, y, v = 0) => front ? [
			u,
			y,
			d / 2 + v
		] : back ? [
			-u,
			y,
			-d / 2 - v
		] : [
			side * (w / 2 + v),
			y,
			u
		];
		const panel = (a, b, lo, hi, v, surface, bucket = 0) => quad([
			pt(a, lo, v),
			pt(b, lo, v),
			pt(b, hi, v),
			pt(a, hi, v)
		], normal, surface, bucket);
		const lateral = front ? [
			1,
			0,
			0
		] : back ? [
			-1,
			0,
			0
		] : [
			0,
			0,
			1
		];
		const bay = span / bays;
		for (let f = 0; f < recipe.floors; f++) {
			const lo = f === 0 ? .3 : recipe.lobbyHeight + (f - 1) * step, hi = f === 0 ? recipe.lobbyHeight : lo + step;
			const bottom = lo + (f === 0 ? .1 : .22), upper = hi - (f === 0 ? .24 : recipe.spandrel ?? .56);
			panel(-span / 2 - .12, span / 2 + .12, lo, bottom, .12, SURFACE.stone);
			panel(-span / 2 - .12, span / 2 + .12, upper, hi, .12, f === 0 ? SURFACE.stone : SURFACE.roof);
			for (let i = 0; i < bays; i++) {
				const a = -span / 2 + i * bay + .16, b = -span / 2 + (i + 1) * bay - .16, r = f === 0 ? .5 : recipe.reveal;
				for (const [u, n] of [[a, 1], [b, -1]]) quad([
					pt(u, bottom, .12),
					pt(u, upper, .12),
					pt(u, upper, -r),
					pt(u, bottom, -r)
				], lateral.map((v) => v * n), SURFACE.trim);
				for (const [y, n] of [[bottom, 1], [upper, -1]]) quad([
					pt(a, y, .12),
					pt(b, y, .12),
					pt(b, y, -r),
					pt(a, y, -r)
				], [
					0,
					n,
					0
				], SURFACE.trim);
				const lit = f > 0 && (f * 7 + i + recipe.windowSeed) % 17 === 0;
				panel(a, b, bottom, upper, -r, lit ? SURFACE.litGlass : SURFACE.glass, 2);
				panel((a + b) / 2 - .025, (a + b) / 2 + .025, bottom, upper, -r + .035, SURFACE.trim, 1);
				if (front && f === 0 && i === Math.floor(bays / 2)) {
					for (const u of [
						-.72,
						0,
						.72
					]) panel(u - .035, u + .035, bottom, Math.min(2.8, upper), -r + .07, SURFACE.trim, 1);
					panel(-.755, .755, 2.76, 2.83, -r + .07, SURFACE.trim, 1);
				}
			}
			panel(-span / 2 - .16, span / 2 + .16, hi - .065, hi, .16, SURFACE.trim, 1);
		}
		for (let i = 0; i <= bays; i++) {
			const u = -span / 2 + i * bay;
			panel(i === 0 ? -span / 2 - .12 : u - .16, i === bays ? span / 2 + .12 : u + .16, .3, top, .135, recipe.emphasis === "horizontal" ? SURFACE.roof : SURFACE.trim);
		}
	}
	function depthFacade(face, span, bays) {
		const front = face === "front", back = face === "back", side = face === "east" ? 1 : -1;
		const normal = front ? [
			0,
			0,
			1
		] : back ? [
			0,
			0,
			-1
		] : [
			side,
			0,
			0
		];
		const pt = (u, y, v = 0) => front ? [
			u,
			y,
			d / 2 + v
		] : back ? [
			-u,
			y,
			-d / 2 - v
		] : [
			side * (w / 2 + v),
			y,
			u
		];
		const lateral = front ? [
			1,
			0,
			0
		] : back ? [
			-1,
			0,
			0
		] : [
			0,
			0,
			1
		];
		const half = span / 2, bay = span / bays, lobby = recipe.lobbyHeight, r = recipe.reveal, rLobby = .8, FIN = .4, SLAB = .45, SHADOW = [
			.42,
			.52,
			.62
		], JAMB = [
			.66,
			.73,
			.8
		], SPANDREL = [
			.36,
			.42,
			.5
		];
		const floorTone = (f) => {
			const n = Math.sin((f + 1) * 12.9898 + recipe.windowSeed * 78.233) * 43758.5453;
			return .96 + .08 * (n - Math.floor(n));
		};
		const wallQ = (u0, u1, y0, y1, v, surface, bucket = 0, color) => quad([
			pt(u0, y0, v),
			pt(u1, y0, v),
			pt(u1, y1, v),
			pt(u0, y1, v)
		], normal, surface, bucket, color);
		const flatQ = (u0, u1, v0, v1, y, n, surface, bucket = 0, color) => quad([
			pt(u0, y, v0),
			pt(u1, y, v0),
			pt(u1, y, v1),
			pt(u0, y, v1)
		], [
			0,
			n,
			0
		], surface, bucket, color);
		const jambQ = (u, v0, v1, y0, y1, n) => quad([
			pt(u, y0, v0),
			pt(u, y1, v0),
			pt(u, y1, v1),
			pt(u, y0, v1)
		], lateral.map((c) => c * n), SURFACE.trim, 0, JAMB);
		const pierSurface = recipe.emphasis === "horizontal" ? SURFACE.roof : SURFACE.trim;
		for (let f = 0; f < recipe.floors; f++) {
			const lo = f === 0 ? .3 : lobby + (f - 1) * step, hi = f === 0 ? lobby : lo + step;
			const bottom = lo + (f === 0 ? .1 : .22), upper = hi - (f === 0 ? .24 : recipe.spandrel ?? .56), depth = f === 0 ? rLobby : r;
			const t = floorTone(f), glass = f === 0 ? [
				.52,
				.64,
				.68
			] : [
				.93 * t,
				t,
				t
			];
			wallQ(-half, half, lo, bottom, SLAB, SURFACE.stone);
			flatQ(-half, half, -depth, SLAB, bottom, 1, SURFACE.trim);
			flatQ(-half, half, -depth, SLAB, lo, -1, SURFACE.roof, 0, SHADOW);
			wallQ(-half, half, upper, hi, -depth, f === 0 ? SURFACE.stone : SURFACE.roof, 0, f === 0 ? void 0 : SPANDREL);
			for (let i = 0; i < bays; i++) {
				const a = -half + i * bay + .16, b = -half + (i + 1) * bay - .16, m = (a + b) / 2, lit = f > 0 && (f * 7 + i + recipe.windowSeed) % 17 === 0;
				wallQ(a, b, bottom, upper, -depth, lit ? SURFACE.litGlass : SURFACE.glass, 2, lit ? void 0 : glass);
				wallQ(m - .025, m + .025, bottom, upper, -depth + .035, SURFACE.trim, 1);
				if (front && f === 0 && i === Math.floor(bays / 2)) {
					for (const u of [
						-.72,
						0,
						.72
					]) wallQ(u - .035, u + .035, bottom, Math.min(2.8, upper), -depth + .07, SURFACE.trim, 1);
					wallQ(-.755, .755, 2.76, 2.83, -depth + .07, SURFACE.trim, 1);
				}
			}
		}
		for (let i = 0; i <= bays; i++) {
			const u = -half + i * bay;
			wallQ(Math.max(-half, u - .16), Math.min(half, u + .16), .3, top, FIN, pierSurface);
			if (i > 0) {
				jambQ(u - .16, -.8, FIN, .3, lobby, -1);
				jambQ(u - .16, -r, FIN, lobby, top, -1);
			}
			if (i < bays) {
				jambQ(u + .16, -.8, FIN, .3, lobby, 1);
				jambQ(u + .16, -r, FIN, lobby, top, 1);
			}
		}
	}
	const facadeFor = recipe.depth ? depthFacade : facade;
	facadeFor("front", w, recipe.bays);
	facadeFor("back", w, recipe.bays);
	const sideBays = Math.max(2, Math.round(d / 3.5));
	facadeFor("east", d, sideBays);
	facadeFor("west", d, sideBays);
	box(0, .15, 0, w, .3, d, SURFACE.stone);
	box(0, recipe.lobbyHeight - .08, 0, w + .12, .16, d + .12, SURFACE.stone);
	const overhang = recipe.depth ? .4 : .32;
	box(0, top + .06, 0, w + overhang, .12, d + overhang, SURFACE.roof);
	for (const zz of [-d / 2 + .1, d / 2 - .1]) box(0, top + .39, zz, w, .54, .2, SURFACE.stone);
	for (const xx of [-w / 2 + .1, w / 2 - .1]) box(xx, top + .39, 0, .2, .54, d, SURFACE.stone);
	if (recipe.depth) box(0, top + .69, 0, w + .4, .06, d + .4, SURFACE.trim, 1);
	if (recipe.rooftop !== false) {
		const y = top + .12;
		switch (recipe.crown ?? 0) {
			case 1:
				box(0, y + .3, -d * .08, w * .66, .6, d * .5, SURFACE.roof);
				box(w * .06, y + .8, -d * .1, w * .36, .4, d * .28, SURFACE.stone);
				box(w * .06, y + 1.02, -d * .1, w * .38, .07, d * .3, SURFACE.trim, 1);
				break;
			case 2:
				box(w * .2, y + .5, -d * .18, w * .38, 1, d * .34, SURFACE.roof);
				box(-w * .26, y + .35, d * .16, 1.7, .7, 1.7, SURFACE.stone);
				box(w * .2, y + 1.03, -d * .18, w * .4, .06, d * .36, SURFACE.trim, 1);
				break;
			case 3:
				box(0, y + .3, 0, w * .3, .6, d * .3, SURFACE.stone);
				box(w * .1, y + .85, 0, .18, .5, .18, SURFACE.trim, 1);
				break;
			default:
				box(0, top + .71, -d * .1, w * .56, 1.02, d * .42, SURFACE.roof);
				box(0, top + .71 + .51, -d * .1, w * .58, .04, d * .44, SURFACE.trim, 1);
		}
	}
	box(0, 3.24, d / 2 - .3, 3.4, .18, .94, SURFACE.roof);
	box(0, .34, d / 2 - .26, 3.3, .08, .78, SURFACE.stone);
	const materials = townhouseMaterials(), g = new THREE.Group();
	g.name = plot.id;
	g.position.set(x, 0, z);
	buckets.forEach((data, k) => {
		const geometry = new THREE.BufferGeometry();
		for (const [key, size] of [
			["position", 3],
			["normal", 3],
			["uv", 2],
			["aSurface", 1],
			["color", 3]
		]) geometry.setAttribute(key, new THREE.Float32BufferAttribute(data[key], size));
		geometry.computeBoundingBox();
		geometry.computeBoundingSphere();
		const mesh = new THREE.Mesh(geometry, k === 2 ? materials.glass : materials.architecture);
		mesh.name = [
			"office-mass",
			"office-trim",
			"office-glass"
		][k];
		mesh.castShadow = k !== 1;
		mesh.receiveShadow = true;
		g.add(mesh);
	});
	g.userData = {
		archetype: "office-slice",
		plotId: plot.id,
		recipe
	};
	return g;
}
// js/world/tower-slice.js
function towerRecipe(plot) {
	let seed = 0x811c9dc5;
	for (const c of plot.id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
	return {
		floors: Math.round(plot.height / 3),
		reveal: .3,
		windowSeed: seed % 13,
		setbacks: [
			.12,
			.76,
			.91
		],
		chamfer: .9
	};
}
function createTowerSlice(plot, recipe = towerRecipe(plot)) {
	const { x, z, width, depth, height } = plot;
	if (![
		"tower",
		"office",
		"midrise"
	].includes(plot.kind) || ![
		x,
		z,
		width,
		depth,
		height
	].every(Number.isFinite) || width < 9.8 || depth < 9.8 || height < 40) throw new TypeError("Invalid high-rise slice plot");
	const w = width - .4, d = depth - .4;
	const buckets = Array.from({ length: 3 }, () => ({
		position: [],
		normal: [],
		uv: [],
		aSurface: [],
		color: []
	}));
	const colors = {
		[SURFACE.stone]: [
			.93,
			.97,
			1
		],
		[SURFACE.trim]: [
			.88,
			.95,
			1
		],
		[SURFACE.roof]: [
			.57,
			.67,
			.76
		],
		[SURFACE.plaster]: [
			.91,
			.96,
			1
		],
		[SURFACE.glass]: [
			.86,
			.97,
			1
		],
		[SURFACE.litGlass]: [
			1,
			.97,
			.9
		]
	};
	function quad(points, normal, surface, bucket = 0) {
		const p = points.map((v) => new THREE.Vector3(...v));
		if (new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[2], p[0])).dot(new THREE.Vector3(...normal)) < 0) p.reverse();
		const b = buckets[bucket], axis = Math.abs(normal[1]) > .7 ? "y" : Math.abs(normal[0]) > .7 ? "x" : "z";
		for (const i of [
			0,
			1,
			2,
			0,
			2,
			3
		]) {
			const v = p[i];
			b.position.push(v.x, v.y, v.z);
			b.normal.push(...normal);
			b.aSurface.push(surface);
			b.color.push(...colors[surface] || [
				1,
				1,
				1
			]);
			b.uv.push(...axis === "y" ? [v.x, v.z] : [normal[2] * v.x - normal[0] * v.z, v.y]);
		}
	}
	function box(cx, cy, cz, bw, bh, bd, surface, bucket = 0) {
		const X = [cx - bw / 2, cx + bw / 2], Y = [cy - bh / 2, cy + bh / 2], Z = [cz - bd / 2, cz + bd / 2];
		for (const [zz, n] of [[Z[0], -1], [Z[1], 1]]) quad([
			[
				X[0],
				Y[0],
				zz
			],
			[
				X[1],
				Y[0],
				zz
			],
			[
				X[1],
				Y[1],
				zz
			],
			[
				X[0],
				Y[1],
				zz
			]
		], [
			0,
			0,
			n
		], surface, bucket);
		for (const [xx, n] of [[X[0], -1], [X[1], 1]]) quad([
			[
				xx,
				Y[0],
				Z[0]
			],
			[
				xx,
				Y[0],
				Z[1]
			],
			[
				xx,
				Y[1],
				Z[1]
			],
			[
				xx,
				Y[1],
				Z[0]
			]
		], [
			n,
			0,
			0
		], surface, bucket);
		for (const [yy, n] of [[Y[0], -1], [Y[1], 1]]) quad([
			[
				X[0],
				yy,
				Z[0]
			],
			[
				X[1],
				yy,
				Z[0]
			],
			[
				X[1],
				yy,
				Z[1]
			],
			[
				X[0],
				yy,
				Z[1]
			]
		], [
			0,
			n,
			0
		], surface, bucket);
	}
	function ring(y, bw, bd, c, surface, shift = 0) {
		const p = [
			[-bw / 2 + c, -bd / 2],
			[bw / 2 - c, -bd / 2],
			[bw / 2, -bd / 2 + c],
			[bw / 2, bd / 2 - c],
			[bw / 2 - c, bd / 2],
			[-bw / 2 + c, bd / 2],
			[-bw / 2, bd / 2 - c],
			[-bw / 2, -bd / 2 + c]
		];
		for (let i = 0; i < 8; i += 2) quad([[
			shift,
			y,
			0
		], ...[
			0,
			1,
			2
		].map((j) => [
			p[(i + j) % 8][0] + shift,
			y,
			p[(i + j) % 8][1]
		])], [
			0,
			1,
			0
		], surface);
	}
	function tier(y0, y1, bw, bd, rows, lobby = false, shift = 0) {
		const c = recipe.chamfer, p = [
			[-bw / 2 + c, -bd / 2],
			[bw / 2 - c, -bd / 2],
			[bw / 2, -bd / 2 + c],
			[bw / 2, bd / 2 - c],
			[bw / 2 - c, bd / 2],
			[-bw / 2 + c, bd / 2],
			[-bw / 2, bd / 2 - c],
			[-bw / 2, -bd / 2 + c]
		];
		p.forEach((v) => v[0] += shift);
		ring(y0, bw, bd, c, SURFACE.stone, shift);
		ring(y1, bw, bd, c, SURFACE.roof, shift);
		for (let edge = 0; edge < 8; edge++) {
			const a = p[edge], b = p[(edge + 1) % 8], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), normal = [
				dz / len,
				0,
				-dx / len
			];
			const pt = (u, y, v = 0) => [
				a[0] + dx * u / len + normal[0] * v,
				y,
				a[1] + dz * u / len + normal[2] * v
			];
			const panel = (lo, hi, bottom, top, v, surface, bucket = 0) => quad([
				pt(lo, bottom, v),
				pt(hi, bottom, v),
				pt(hi, top, v),
				pt(lo, top, v)
			], normal, surface, bucket);
			if (edge % 2) {
				panel(0, len, y0, y1, 0, SURFACE.stone);
				continue;
			}
			const bays = lobby ? 3 : Math.max(2, Math.round(len / (recipe.bayWidth ?? 3.4))), bay = len / bays, step = (y1 - y0) / rows;
			for (let f = 0; f < rows; f++) {
				const lo = y0 + f * step, hi = lo + step, lower = lo + .15, upper = hi - (recipe.spandrel ?? .18);
				panel(0, len, lo, lower, 0, SURFACE.roof);
				panel(0, len, upper, hi, 0, SURFACE.roof);
				for (let i = 0; i < bays; i++) {
					const left = i * bay + .13, right = (i + 1) * bay - .13, r = lobby ? .55 : recipe.reveal;
					const lateral = [
						dx / len,
						0,
						dz / len
					];
					for (const [u, n] of [[left, 1], [right, -1]]) quad([
						pt(u, lower),
						pt(u, upper),
						pt(u, upper, -r),
						pt(u, lower, -r)
					], lateral.map((v) => v * n), SURFACE.trim);
					for (const [y, n] of [[lower, 1], [upper, -1]]) quad([
						pt(left, y),
						pt(right, y),
						pt(right, y, -r),
						pt(left, y, -r)
					], [
						0,
						n,
						0
					], SURFACE.trim);
					const lit = !lobby && (f * 3 + i + edge + recipe.windowSeed) % 19 === 0;
					panel(left, right, lower, upper, -r, lit ? SURFACE.litGlass : SURFACE.glass, 2);
					panel((left + right) / 2 - .022, (left + right) / 2 + .022, lower, upper, -r + .025, SURFACE.trim, 1);
				}
				panel(0, len, hi - .045, hi, .015, SURFACE.trim, 1);
			}
			const finDepth = recipe.finDepth ?? .18, finWidth = recipe.finWidth ?? .13;
			for (let i = 0; i <= bays; i++) {
				const lo = Math.max(0, i * bay - finWidth), hi = Math.min(len, i * bay + finWidth);
				panel(lo, hi, y0, y1, finDepth, SURFACE.trim);
				for (const [u, n] of [[lo, -1], [hi, 1]]) quad([
					pt(u, y0),
					pt(u, y1),
					pt(u, y1, finDepth),
					pt(u, y0, finDepth)
				], [
					dx / len * n,
					0,
					dz / len * n
				], SURFACE.stone);
				panel(lo, hi, y0, y0 + .12, 0, SURFACE.stone);
			}
		}
	}
	const [base, shoulder, crown] = recipe.setbacks.map((v) => height * v);
	tier(.3, base, w, d, 1, true);
	const scales = recipe.scales || [
		.91,
		.78,
		.6
	], offsets = recipe.offsets || [
		0,
		0,
		0
	];
	tier(base, shoulder, w * scales[0], d * scales[0], Math.round(recipe.floors * .64), false, w * offsets[0]);
	tier(shoulder, crown, w * scales[1], d * scales[1], Math.max(2, Math.round(recipe.floors * .15)), false, w * offsets[1]);
	const cw = w * scales[2], cd = d * scales[2], shift = w * offsets[2];
	const cap = recipe.crown ?? 0, topY = height - [
		.22,
		1.3,
		2.9,
		1.3,
		2.9
	][cap];
	tier(crown, topY, cw, cd, 1, false, shift);
	if (cap !== 3) for (let i = 0; i < 4; i++) {
		const y = crown + .35 + i * (topY - .43 - crown) / 4;
		for (const zz of [-cd / 2 + .02, cd / 2 - .02]) box(shift, y, zz, cw - 2 * recipe.chamfer, .1, .08, SURFACE.roof, 1);
		for (const xx of [-cw / 2 + .02, cw / 2 - .02]) box(xx + shift, y, 0, .08, .1, cd - 2 * recipe.chamfer, SURFACE.roof, 1);
	}
	if (cap === 1) box(shift, topY + .5, 0, cw * .5, 1, cd * .45, SURFACE.roof);
	if (cap === 2) {
		box(shift, topY + 1.45, 0, .22, 2.9, .22, SURFACE.trim, 1);
		box(shift, topY + .25, 0, cw * .4, .5, cd * .4, SURFACE.stone);
	}
	if (cap === 3) {
		box(shift + cw * .15, topY + .5, -cd * .1, cw * .42, 1, cd * .36, SURFACE.roof);
		box(shift - cw * .22, topY + .35, cd * .15, 1.5, .7, 1.5, SURFACE.stone);
	}
	ring(topY + .12, cw + .1, cd + .1, recipe.chamfer, SURFACE.stone, shift);
	box(0, .15, 0, w - 2 * recipe.chamfer, .3, d, SURFACE.stone);
	box(0, 3.2, d / 2 - .35, 3.4, .18, 1, SURFACE.roof);
	for (const xx of [
		-.78,
		0,
		.78
	]) box(xx, 1.5, d / 2 - .5, .06, 2.6, .06, SURFACE.trim, 1);
	box(0, 2.8, d / 2 - .5, 1.62, .08, .06, SURFACE.trim, 1);
	const materials = townhouseMaterials(), g = new THREE.Group();
	g.name = plot.id;
	g.position.set(x, 0, z);
	buckets.forEach((data, k) => {
		const geometry = new THREE.BufferGeometry();
		for (const [key, size] of [
			["position", 3],
			["normal", 3],
			["uv", 2],
			["aSurface", 1],
			["color", 3]
		]) geometry.setAttribute(key, new THREE.Float32BufferAttribute(data[key], size));
		geometry.computeBoundingBox();
		geometry.computeBoundingSphere();
		const mesh = new THREE.Mesh(geometry, k === 2 ? materials.glass : materials.architecture);
		mesh.name = [
			"tower-mass",
			"tower-trim",
			"tower-glass"
		][k];
		mesh.castShadow = k !== 1;
		mesh.receiveShadow = true;
		g.add(mesh);
	});
	g.userData = {
		archetype: "tower-slice",
		plotId: plot.id,
		recipe
	};
	return g;
}
// js/world/shop-slice.js
const descriptors = [
	[
		"frontage-stop-hero--255--1--9",
		"terrace",
		9,
		7,
		9.7
	],
	[
		"frontage-stop-hero--255--1-0",
		"terrace",
		9,
		7,
		9.7
	],
	[
		"corner-shop",
		"shop",
		5.5,
		6,
		6
	],
	[
		"block--295--34",
		"shop",
		10,
		10,
		6.8
	],
	[
		"block--282--34",
		"shop",
		10,
		10,
		6.8
	],
	[
		"block--269--34",
		"midrise",
		10,
		10,
		9
	],
	[
		"infill-1--36",
		"midrise",
		8,
		10,
		9
	],
	[
		"frontage-stop-hero--255-1--9",
		"terrace",
		9,
		7,
		6.9
	],
	[
		"frontage-stop-hero--255-1-0",
		"terrace",
		9,
		7,
		6.9
	],
	[
		"infill--52--34",
		"midrise",
		10,
		10,
		9
	],
	[
		"infill--52--14",
		"midrise",
		10,
		10,
		9
	],
	[
		"infill--52-14",
		"midrise",
		10,
		10,
		9
	]
];
Object.freeze(descriptors.slice(0, 2).map((p) => p[0]));
Object.freeze(descriptors.slice(3, 9).map((p) => p[0]));
Object.freeze(descriptors.slice(9, 10).map((p) => p[0]));
Object.freeze(descriptors.slice(10, 12).map((p) => p[0]));
function shopRecipe(plot, neighbors = []) {
	let seed = 0x811c9dc5;
	for (const c of plot.id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
	const bays = Math.min(Math.floor(plot.width / 2.15), Math.max(2, Math.round(plot.width / 2.6) + seed % 2));
	const exposed = (side) => !neighbors.some((p) => p.id !== plot.id && Math.abs(p.x - side * p.width / 2 - (plot.x + side * plot.width / 2)) < .4 && Math.abs(p.z - plot.z) < (p.depth + plot.depth) / 2);
	return {
		floors: Math.max(2, Math.round(plot.height / 3.15)),
		ground: Math.min(3.2, plot.height * .5),
		bays,
		entry: Math.floor((bays - 1) / 2) + seed % 2 * (bays % 2 === 0 ? 1 : 0),
		palette: seed % 3,
		windowSeed: seed % 7,
		exposedWest: exposed(-1),
		exposedEast: exposed(1)
	};
}
function heroShopRecipe(plot, neighbors = [], compositionOverride) {
	const r = shopRecipe(plot, neighbors);
	let seed = 0x811c9dc5;
	for (const c of plot.id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
	const composition = Number.isInteger(compositionOverride) ? (compositionOverride % 4 + 4) % 4 : (seed >>> 7) + Math.round(plot.x / 9) + Math.round(plot.z / 7) & 3;
	const styles = [
		{
			bays: 2,
			storeBays: 3,
			entry: 1,
			windowWidth: 2.4,
			windowHeight: 1.4,
			ground: 2.9,
			baseSurface: SURFACE.stone,
			upperSurface: SURFACE.plaster,
			canopy: false,
			parapet: .24,
			cornice: "slim",
			tint: [
				.78,
				.94,
				1.05
			]
		},
		{
			bays: Math.max(3, Math.floor(plot.width / 2.4)),
			storeBays: 2,
			entry: 0,
			windowWidth: 1.08,
			windowHeight: 1.9,
			ground: 2.85,
			baseSurface: SURFACE.stone,
			upperSurface: SURFACE.brick,
			canopy: "entry",
			parapet: .4,
			tint: [
				1.12,
				.78,
				.64
			]
		},
		{
			bays: 2,
			storeBays: 3,
			entry: 1,
			windowWidth: 2.3,
			windowHeight: 1.24,
			ground: 3.05,
			baseSurface: SURFACE.brick,
			upperSurface: SURFACE.plaster,
			canopy: true,
			parapet: .22,
			roofCap: "stepped",
			tint: [
				1.1,
				.92,
				.65
			]
		},
		{
			bays: 3,
			storeBays: 2,
			entry: 1,
			windowWidth: 1.3,
			windowHeight: 1.65,
			ground: 2.8,
			baseSurface: SURFACE.plaster,
			upperSurface: SURFACE.plaster,
			canopy: false,
			wrap: true,
			parapet: .24,
			cornice: "slim",
			roofCap: "pavilion",
			tint: [
				.66,
				.86,
				.73
			]
		}
	];
	return {
		...r,
		...styles[composition],
		composition
	};
}
function createShopSlice(plot, neighbors = [], recipe = shopRecipe(plot, neighbors)) {
	const { x, z, width, depth, height } = plot;
	const commercialAccent = plot.kind === "shop" && hash$1(plot.id) % 3 === 0;
	const character = buildingCharacter(plot, "shop", recipe.region);
	if (![
		"shop",
		"terrace",
		"midrise"
	].includes(plot.kind) || plot.kind === "midrise" && height > 10 || ![
		x,
		z,
		width,
		depth,
		height
	].every(Number.isFinite) || width < 5 || depth < 5 || height < 5.5) throw new TypeError("Invalid mixed low-rise plot");
	const w = width - .24, d = depth - .4, front = d / 2, roofY = height - (recipe.roofCap === "pavilion" ? .95 : .55), upper = (roofY - recipe.ground) / (recipe.floors - 1);
	const buckets = Array.from({ length: 3 }, () => ({
		position: [],
		normal: [],
		uv: [],
		aSurface: [],
		aFlutter: [],
		color: []
	})), openings = [];
	const colors = {
		[SURFACE.plaster]: [
			[
				1,
				.99,
				.96
			],
			[
				.97,
				1,
				1
			],
			[
				1,
				.96,
				.9
			]
		][recipe.palette],
		[SURFACE.brick]: [
			[
				.96,
				.91,
				.86
			],
			[
				.83,
				.92,
				1
			],
			[
				1,
				.89,
				.76
			]
		][recipe.palette],
		[SURFACE.stone]: [
			.93,
			.97,
			1
		],
		[SURFACE.trim]: [
			1,
			1,
			1
		],
		[SURFACE.roof]: [
			.62,
			.72,
			.79
		],
		[SURFACE.glass]: [
			.93,
			1,
			1
		]
	};
	let flutter = 0;
	function quad(points, normal, surface, bucket = 0) {
		const p = points.map((v) => new THREE.Vector3(...v));
		if (new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[2], p[0])).dot(new THREE.Vector3(...normal)) < 0) p.reverse();
		const b = buckets[bucket], axis = Math.abs(normal[1]) > .7 ? "y" : Math.abs(normal[0]) > .7 ? "x" : "z";
		for (const i of [
			0,
			1,
			2,
			0,
			2,
			3
		]) {
			const v = p[i];
			b.position.push(v.x, v.y, v.z);
			b.normal.push(...normal);
			b.aSurface.push(surface);
			b.aFlutter.push(flutter);
			b.color.push(...(colors[surface] || [
				1,
				1,
				1
			]).map((c, j) => c * (recipe.tint && [SURFACE.plaster, SURFACE.brick].includes(surface) ? recipe.tint[j] : 1)));
			b.uv.push(...axis === "x" ? [v.z, v.y] : axis === "y" ? [v.x, v.y * normal[2] - v.z * normal[1]] : [v.x, v.y]);
		}
	}
	function box(cx, cy, cz, bw, bh, bd, surface, bucket = 0) {
		const X = [cx - bw / 2, cx + bw / 2], Y = [cy - bh / 2, cy + bh / 2], Z = [cz - bd / 2, cz + bd / 2];
		for (const [zz, n] of [[Z[0], -1], [Z[1], 1]]) quad([
			[
				X[0],
				Y[0],
				zz
			],
			[
				X[1],
				Y[0],
				zz
			],
			[
				X[1],
				Y[1],
				zz
			],
			[
				X[0],
				Y[1],
				zz
			]
		], [
			0,
			0,
			n
		], surface, bucket);
		for (const [xx, n] of [[X[0], -1], [X[1], 1]]) quad([
			[
				xx,
				Y[0],
				Z[0]
			],
			[
				xx,
				Y[0],
				Z[1]
			],
			[
				xx,
				Y[1],
				Z[1]
			],
			[
				xx,
				Y[1],
				Z[0]
			]
		], [
			n,
			0,
			0
		], surface, bucket);
		for (const [yy, n] of [[Y[0], -1], [Y[1], 1]]) quad([
			[
				X[0],
				yy,
				Z[0]
			],
			[
				X[1],
				yy,
				Z[0]
			],
			[
				X[1],
				yy,
				Z[1]
			],
			[
				X[0],
				yy,
				Z[1]
			]
		], [
			0,
			n,
			0
		], surface, bucket);
	}
	function facade(face, span, bays, commercial = false) {
		const frontFace = face === "front", back = face === "back", side = face === "east" ? 1 : -1, normal = frontFace ? [
			0,
			0,
			1
		] : back ? [
			0,
			0,
			-1
		] : [
			side,
			0,
			0
		];
		const pt = (u, y, v = 0) => frontFace ? [
			u,
			y,
			front + v
		] : back ? [
			-u,
			y,
			-front - v
		] : [
			side * (w / 2 + v),
			y,
			u
		];
		const panel = (u, y, v, pw, ph, surface, bucket = 1) => quad([
			pt(u - pw / 2, y - ph / 2, v),
			pt(u + pw / 2, y - ph / 2, v),
			pt(u + pw / 2, y + ph / 2, v),
			pt(u - pw / 2, y + ph / 2, v)
		], normal, surface, bucket);
		const positions = Array.from({ length: bays }, (_, i) => (i - (bays - 1) / 2) * span / bays), holes = [];
		for (let f = 1; f < recipe.floors; f++) for (const u of positions) holes.push({
			u,
			y: recipe.ground + (f - .5) * upper,
			w: Math.min(recipe.windowWidth ?? 1.45, span / bays * (recipe.composition === void 0 ? .58 : .72)),
			h: Math.min(recipe.windowHeight ?? 1.55, upper * (recipe.composition === void 0 ? .6 : .72)),
			type: "window"
		});
		const storeBays = recipe.storeBays ?? bays, storeWidth = span / storeBays;
		if (commercial) for (let i = 0; i < storeBays; i++) {
			const entry = i === recipe.entry;
			holes.push({
				u: (i - (storeBays - 1) / 2) * storeWidth,
				y: entry ? 1.4 : 1.52,
				w: entry ? 1.16 : storeWidth - .3,
				h: entry ? 2.5 : 2.18,
				type: entry ? "entry" : "storefront"
			});
		}
		const xs = [.../* @__PURE__ */ new Set([
			-span / 2,
			span / 2,
			...holes.flatMap((o) => [o.u - o.w / 2, o.u + o.w / 2])
		])].sort((a, b) => a - b);
		const ys = [.../* @__PURE__ */ new Set([
			0,
			.32,
			recipe.ground,
			roofY,
			...holes.flatMap((o) => [o.y - o.h / 2, o.y + o.h / 2])
		])].sort((a, b) => a - b);
		for (let i = 1; i < xs.length; i++) for (let j = 1; j < ys.length; j++) {
			const u = (xs[i - 1] + xs[i]) / 2, y = (ys[j - 1] + ys[j]) / 2;
			if (holes.some((o) => Math.abs(u - o.u) < o.w / 2 && Math.abs(y - o.y) < o.h / 2)) continue;
			quad([
				pt(xs[i - 1], ys[j - 1]),
				pt(xs[i], ys[j - 1]),
				pt(xs[i], ys[j]),
				pt(xs[i - 1], ys[j])
			], normal, y < .32 ? SURFACE.stone : y < recipe.ground ? recipe.baseSurface ?? SURFACE.brick : recipe.upperSurface ?? SURFACE.plaster);
		}
		const lateral = frontFace ? [
			1,
			0,
			0
		] : back ? [
			-1,
			0,
			0
		] : [
			0,
			0,
			1
		];
		for (const [i, o] of holes.entries()) {
			const r = o.type === "window" ? .24 : .46, a = o.u - o.w / 2, b = o.u + o.w / 2, lo = o.y - o.h / 2, hi = o.y + o.h / 2, f = .07;
			openings.push({
				...o,
				face,
				reveal: r
			});
			for (const [u, n] of [[a, 1], [b, -1]]) quad([
				pt(u, lo),
				pt(u, hi),
				pt(u, hi, -r),
				pt(u, lo, -r)
			], lateral.map((v) => v * n), SURFACE.stone);
			for (const [y, n] of [[lo, 1], [hi, -1]]) quad([
				pt(a, y),
				pt(b, y),
				pt(b, y, -r),
				pt(a, y, -r)
			], [
				0,
				n,
				0
			], SURFACE.stone);
			panel(o.u, o.y, -r, o.w, o.h, o.type === "window" && (i + recipe.windowSeed) % 9 === 0 || o.type === "storefront" && commercialAccent ? SURFACE.litGlass : SURFACE.glass, 2);
			for (const u of [a - f / 2, b + f / 2]) panel(u, o.y, .025, f, o.h + 2 * f, SURFACE.trim);
			for (const y of [lo - f / 2, hi + f / 2]) panel(o.u, y, .025, o.w, f, SURFACE.trim);
			if (o.type === "window") {
				panel(o.u, o.y, -r + .03, .045, o.h, SURFACE.trim);
				panel(o.u, o.y + .12, -r + .035, o.w, .05, SURFACE.trim);
				if (frontFace) box(o.u, hi + .065, front + .04, o.w + .18, .09, .13, SURFACE.stone, 1);
				if (frontFace) box(o.u, lo - .055, front + .045, o.w + .16, .11, .15, SURFACE.stone, 1);
				else if (back) box(-o.u, lo - .055, -front - .045, o.w + .16, .11, .15, SURFACE.stone, 1);
				else box(side * (w / 2 + .045), lo - .055, o.u, .15, .11, o.w + .16, SURFACE.stone, 1);
			} else {
				panel(o.u, o.y, -r + .03, .04, o.h, SURFACE.roof);
				if (frontFace && o.type === "storefront" && recipe.windowSeed % 3 !== 1) {
					const previous = colors[SURFACE.trim];
					colors[SURFACE.trim] = character.display === 2 ? [
						.24,
						.52,
						.29
					] : character.display === 1 ? [
						.72,
						.4,
						.28
					] : [
						.54,
						.62,
						.72
					];
					const shelves = character.display === 1 ? [.62] : [.72, 1.22];
					for (const yy of shelves) {
						box(o.u, yy, front - r + .13, o.w * .82, .045, .16, SURFACE.stone, 1);
						for (const dx of [-.26, .22]) {
							const x = o.u + dx * o.w;
							if (character.display === 2) {
								box(x, yy + .09, front - r + .13, .16, .16, .14, SURFACE.brick, 1);
								box(x, yy + .25, front - r + .13, .24, .23, .18, SURFACE.trim, 1);
							} else if (character.display === 1) {
								box(x, yy + .13, front - r + .13, .3, .2, .22, SURFACE.trim, 1);
								box(x, yy + .26, front - r + .13, .24, .06, .18, SURFACE.stone, 1);
							} else box(x, yy + .15, front - r + .13, .12, .28, .12, SURFACE.trim, 1);
						}
					}
					colors[SURFACE.trim] = previous;
				}
				if (frontFace && o.type === "entry") box(o.u, .025, front - .13, o.w * .85, .035, .24, SURFACE.roof, 1);
				if (o.type === "entry") {
					if (frontFace) box(o.u + .36, 1.18, front - r + .04, .045, .25, .04, SURFACE.trim, 1);
					else panel(o.u + .36, 1.18, -r + .04, .045, .25, SURFACE.trim);
				}
			}
		}
	}
	facade("front", w, recipe.bays, true);
	facade("back", w, Math.max(2, recipe.bays - 1));
	for (const [face, exposed, side] of [[
		"west",
		recipe.exposedWest,
		-1
	], [
		"east",
		recipe.exposedEast,
		1
	]]) if (exposed) facade(face, d, recipe.composition === void 0 ? Math.max(2, Math.round(d / 2.6)) : recipe.bays, !!recipe.wrap);
	else {
		quad([
			[
				side * w / 2,
				0,
				-front
			],
			[
				side * w / 2,
				0,
				front
			],
			[
				side * w / 2,
				recipe.ground,
				front
			],
			[
				side * w / 2,
				recipe.ground,
				-front
			]
		], [
			side,
			0,
			0
		], recipe.baseSurface ?? SURFACE.brick);
		quad([
			[
				side * w / 2,
				recipe.ground,
				-front
			],
			[
				side * w / 2,
				recipe.ground,
				front
			],
			[
				side * w / 2,
				roofY,
				front
			],
			[
				side * w / 2,
				roofY,
				-front
			]
		], [
			side,
			0,
			0
		], recipe.upperSurface ?? SURFACE.plaster);
	}
	if (recipe.arcade) {
		const bays = recipe.storeBays ?? recipe.bays, span = w, step = span / bays, z = front - .03, h = recipe.ground - .18;
		for (let i = 0; i <= bays; i++) box(-span / 2 + i * step, h / 2, z, .2, h, .3, SURFACE.stone, 1);
		box(0, recipe.ground - .09, z, w, .18, .3, SURFACE.stone, 1);
	}
	box(0, recipe.ground + .04, 0, w + .13, .13, d + .13, SURFACE.stone, 1);
	box(0, roofY - .1, 0, w + .18, recipe.cornice === "slim" ? .08 : .18, d + .18, SURFACE.trim);
	box(0, roofY + .025, 0, w - .04, .05, d - .04, SURFACE.roof);
	const parapet = recipe.parapet ?? .4;
	for (const zz of [-front + .08, front - .08]) box(0, roofY + .03 + parapet / 2, zz, w, parapet, .16, recipe.upperSurface ?? SURFACE.plaster);
	for (const xx of [-w / 2 + .08, w / 2 - .08]) box(xx, roofY + .03 + parapet / 2, 0, .16, parapet, d, recipe.upperSurface ?? SURFACE.plaster);
	for (const zz of [-front + .08, front - .08]) box(0, roofY + .06 + parapet, zz, w + .08, .06, .22, SURFACE.stone, 1);
	for (const xx of [-w / 2 + .08, w / 2 - .08]) box(xx, roofY + .06 + parapet, 0, .22, .06, d - .22, SURFACE.stone, 1);
	if (recipe.roofCap === "stepped") box(0, roofY + .36, front - .08, w * .42, .28, .2, SURFACE.stone);
	if (recipe.roofCap === "pavilion") {
		box(-w * .15, roofY + .24, -d * .13, w * .48, .42, d * .42, SURFACE.roof);
		box(-w * .15, roofY + .47, -d * .13, w * .52, .04, d * .46, SURFACE.stone, 1);
	}
	if (recipe.cornerPub) {
		const x = w * .38, z = front - .4;
		box(x, roofY + .2, z, .62, .4, .62, SURFACE.stone);
		box(x, roofY + .43, z, .7, .06, .7, SURFACE.trim, 1);
	}
	{
		const signBase = [
			65,
			94,
			112
		], signFor = (t) => t.map((c, i) => Math.pow(c / signBase[i], 2.2)), SIGNS = [
			[
				205,
				52,
				46
			],
			[
				236,
				172,
				52
			],
			[
				44,
				134,
				84
			],
			[
				52,
				92,
				170
			],
			[
				236,
				226,
				200
			],
			[
				34,
				142,
				152
			]
		];
		if (!recipe.wrap && !recipe.cornerPub) {
			colors[SURFACE.litGlass] = signFor(SIGNS[(recipe.windowSeed * 5 + recipe.palette) % SIGNS.length]);
			box(0, recipe.ground + .3, front + .03, w * .78, .46, .06, SURFACE.door);
			box(0, recipe.ground + .3, front + .07, w * .74, .38, .02, SURFACE.litGlass, 2);
		}
	}
	{
		let hid = 0x811c9dc5;
		for (const ch of plot.id) hid = Math.imul(hid ^ ch.charCodeAt(0), 16777619) >>> 0;
		const pick = (n, m) => (hid >>> n & 255) % m, ry = roofY + .05, sp = plot.x < 0, free = !recipe.roofCap;
		const pieces = {
			ac: [.6, (part, px, pz) => {
				for (const k of [-1, 1]) {
					part(px + k * .5, .28, pz, .82, .56, .62, SURFACE.stone);
					part(px + k * .5, .585, pz, .5, .03, .5, SURFACE.door);
				}
			}],
			tank: [1.4, (part, px, pz) => {
				for (const lx of [-.34, .34]) for (const lz of [-.34, .34]) part(px + lx, .25, pz + lz, .07, .5, .07, SURFACE.trim);
				part(px, .92, pz, .96, .86, .96, SURFACE.stone);
				part(px, 1.37, pz, .84, .06, .84, SURFACE.trim);
			}],
			mast: [2.4, (part, px, pz) => {
				part(px, 1.2, pz, .05, 2.4, .05, SURFACE.trim);
				for (const [yy, ww] of [
					[1, .7],
					[1.55, .5],
					[2, .32]
				]) part(px, yy, pz, ww, .035, .035, SURFACE.trim);
			}],
			core: [1.06, (part, px, pz) => {
				part(px, .5, pz, Math.min(w * .26, 1.8), 1, Math.min(d * .28, 1.6), SURFACE.plaster);
				part(px, 1.03, pz, Math.min(w * .26, 1.8) + .12, .06, Math.min(d * .28, 1.6) + .12, SURFACE.stone);
			}]
		};
		function placePlant(type, px, pz) {
			const [top, build] = pieces[type], sy = Math.min(1, (height - ry - .01) / top);
			build((x, y, z, bw, bh, bd, surface) => box(x, ry + y * sy, z, bw, bh * sy, bd, surface), px, pz);
		}
		const first = [
			"ac",
			"core",
			"tank",
			"mast"
		][sp ? [
			2,
			0,
			3,
			1
		][pick(3, 4)] : [
			0,
			1,
			0,
			3
		][pick(3, 4)]], second = [
			"mast",
			"ac",
			"tank",
			"core"
		][pick(11, 4)];
		if (w > 4.2 && d > 4) {
			placePlant(first, free ? w * .26 : w * .3, free ? d * .1 : d * .2);
			if (pick(19, 3) && second !== first && free) placePlant(second, -w * .26, -d * .2);
		}
	}
	const awning = [
		SURFACE.brick,
		SURFACE.roof,
		SURFACE.door
	][(recipe.palette ?? 1) % 3];
	if (recipe.canopy === "entry") box((recipe.entry - ((recipe.storeBays ?? recipe.bays) - 1) / 2) * w / (recipe.storeBays ?? recipe.bays), 2.84, front - .3, 1.8, .12, .85, SURFACE.roof);
	else if (recipe.canopy !== false) {
		const aw = recipe.ground - .18;
		quad([
			[
				-w * .48,
				aw,
				front + .14
			],
			[
				w * .48,
				aw,
				front + .14
			],
			[
				w * .48,
				aw + .18,
				front - .6
			],
			[
				-w * .48,
				aw + .18,
				front - .6
			]
		], [
			0,
			.74 / Math.hypot(.74, .18),
			.18 / Math.hypot(.74, .18)
		], awning);
		flutter = 1;
		box(0, aw - .04, front + .1, w * .96, .11, .08, awning);
		flutter = 0;
	}
	const materials = townhouseMaterials(), g = new THREE.Group();
	g.name = plot.id;
	g.position.set(x, 0, z);
	buckets.forEach((data, k) => {
		const geometry = new THREE.BufferGeometry();
		for (const [key, size] of [
			["position", 3],
			["normal", 3],
			["uv", 2],
			["aSurface", 1],
			["aFlutter", 1],
			["color", 3]
		]) geometry.setAttribute(key, new THREE.Float32BufferAttribute(data[key], size));
		geometry.computeBoundingBox();
		geometry.computeBoundingSphere();
		const m = new THREE.Mesh(geometry, k === 2 ? materials.glass : materials.architecture);
		m.name = [
			"shop-mass",
			"shop-trim",
			"shop-glass"
		][k];
		m.castShadow = k !== 1;
		m.receiveShadow = true;
		g.add(m);
	});
	g.userData = {
		recipe,
		openings,
		awning
	};
	return g;
}
// js/world/city-rollout.js
function classifyPlot(p) {
	if (![
		p.x ?? 0,
		p.z ?? 0,
		p.width,
		p.depth,
		p.height
	].every(Number.isFinite)) return null;
	const { kind, width: w, depth: d, height: h } = p;
	if (kind === "terrace" && w >= 4.8 && w <= 12 && d >= 5.5 && d <= 12 && h >= 6 && h <= 16) return "townhouse";
	if (kind === "shop" && w >= 5 && d >= 5 && h >= 5.5 && h <= 12) return "shop";
	if ([
		"office",
		"tower",
		"midrise"
	].includes(kind) && w >= 9.8 && d >= 9.8 && h >= 40) return "tower";
	if (kind === "office" && w >= 8 && d >= 8 && h >= 12) return "office";
	if (kind === "midrise" && w >= 8 && d >= 6 && h >= 6 && h < 40) return "midrise";
	return null;
}
function classifyCompletion(p) {
	if (p.kind !== "midrise" || p.height >= 12) return null;
	if (p.id?.startsWith("country-flat") || p.id?.startsWith("glasgow-tenement")) return "B";
	if (p.width >= 8 && p.depth >= 8 && p.height >= 6) return p.z <= -100 ? "C" : "A";
	return "B";
}
const ARCHETYPES = {
	townhouse: [
		"brick-terrace",
		"side-gable-terrace",
		"hip-roof-terrace"
	],
	shop: ["high-street-shop", "wraparound-shop"],
	midrise: ["stone-tenement", "banded-apartment"],
	office: ["horizontal-office", "vertical-office"],
	tower: [
		"straight-tower",
		"stepped-tower",
		"asymmetric-tower"
	]
};
const REGIONAL_ARCHETYPES = {
	"paulista-arcade-shop": ["shop", 0],
	"paulista-brise-apartment": ["midrise", 0],
	"paulista-finned-tower": ["tower", 0],
	"london-bay-terrace": ["townhouse", 0],
	"london-mansion-block": ["midrise", 1],
	"london-corner-pub": ["shop", 1],
	"glasgow-blonde-bay-tenement": ["midrise", 0],
	"glasgow-red-stepped-tenement": ["midrise", 1],
	"glasgow-sandstone-gabled-row": ["townhouse", 0],
	"country-slate-cottage": ["townhouse", 2],
	"country-garden-pair": ["townhouse", 1],
	"country-garden-flat": ["midrise", 1]
};
function facadeStyle(p, kind) {
	const region = regionForPlot(p), styles = ARCHETYPES[kind], variant = (hash$1(p.id) + REGION_SALT[region]) % styles.length;
	const explicit = styles.indexOf(p.archetype), regional = REGIONAL_ARCHETYPES[p.archetype];
	if (explicit >= 0) return {
		archetype: p.archetype,
		region,
		variant: explicit,
		explicit: true
	};
	if (regional?.[0] === kind) return {
		archetype: p.archetype,
		region,
		variant: regional[1],
		explicit: true
	};
	return {
		archetype: styles[variant],
		region,
		variant,
		explicit: false
	};
}
function cityHouse(region, id) {
	const h = hash$1(id);
	if (region === "paulista") return {
		groundWall: SURFACE.plaster,
		plinth: .85,
		plainCorners: true,
		shutters: h % 4 !== 0,
		garage: (h >>> 3) % 2 === 0
	};
	if (region === "glasgow") return {
		groundWall: SURFACE.stone,
		upperWall: SURFACE.stone,
		plainCorners: true,
		bayWindows: (h >>> 4) % 3 !== 0
	};
	return region === "london" && (h >>> 5) % 3 === 0 ? { upperWall: SURFACE.brick } : {};
}
function fittedTownhouse(p, neighbors, style) {
	const recipe = townhouseRecipe(p, neighbors), roof = Math.min(2.1, p.width * .32, p.height * (.15 + hash$1(p.id) % 4 * .03));
	const floors = p.height < 8.6 ? 2 : p.height > 13.4 ? 4 : 3, eaves = p.height - roof;
	const ground = Math.min(3.2, eaves / floors), upper = (eaves - ground) / (floors - 1);
	const archetype = style.archetype;
	return {
		...recipe,
		archetype,
		region: style.region,
		roof: archetype === "country-garden-pair" ? "side" : archetype === "country-slate-cottage" ? "hip" : [
			"gable",
			"side",
			"hip"
		][style.variant],
		bays: (style.variant === 2 || archetype === "country-garden-pair") && p.width >= 8 ? 3 : 2,
		bands: style.variant !== 1,
		palette: (hash$1(p.id) + REGION_SALT[style.region]) % 3,
		floors,
		ground,
		upper,
		eaves,
		ridge: p.height - .08,
		windowHeight: Math.min(1.6, upper * .56),
		bayWindows: archetype === "london-bay-terrace",
		entryGable: archetype === "glasgow-sandstone-gabled-row",
		chimney: archetype === "country-slate-cottage",
		gardenPair: archetype === "country-garden-pair",
		...cityHouse(style.region, p.id)
	};
}
function towerFamily(p, neighbors) {
	const selected = neighbors.filter((p) => [
		"office",
		"tower",
		"midrise"
	].includes(p.kind) && p.height >= 40 && p.width >= 9.8 && p.depth >= 9.8).slice().sort((a, b) => a.x - b.x || a.z - b.z || a.id.localeCompare(b.id)), assigned = [];
	for (const q of selected) {
		const near = assigned.filter((o) => Math.hypot(q.x - o.p.x, q.z - o.p.z) < 42), initial = (hash$1(q.id) + REGION_SALT[regionForPlot(q)]) % 3;
		let family = initial, best = 1e400;
		for (let k = 0; k < 3; k++) {
			const f = (initial + k) % 3, cost = near.filter((o) => o.family === f).length;
			if (cost < best) {
				best = cost;
				family = f;
			}
		}
		assigned.push({
			p: q,
			family
		});
		if (q.id === p.id) return [
			"straight",
			"stepped",
			"asymmetric"
		][family];
	}
	return [
		"straight",
		"stepped",
		"asymmetric"
	][hash$1(p.id) % 3];
}
function rolloutRecipe(p, kind, neighbors = [p]) {
	const style = facadeStyle(p, kind), seed = hash$1(p.id) + REGION_SALT[style.region];
	if (kind === "townhouse") return fittedTownhouse(p, neighbors, style);
	if (kind === "shop") return {
		...heroShopRecipe(p, neighbors, style.variant === 0 ? 0 : 3),
		plainCorners: style.region === "paulista" || style.region === "glasgow",
		archetype: style.archetype,
		region: style.region,
		ground: Math.min(3.4, p.height * (.4 + seed % 3 * .04)),
		canopy: style.variant === 0 ? false : true,
		baseSurface: style.variant === 0 ? SURFACE.stone : SURFACE.brick,
		arcade: style.archetype === "paulista-arcade-shop",
		cornerPub: style.archetype === "london-corner-pub"
	};
	if (kind === "midrise") {
		const r = midriseRecipe(p), compact = p.height < 12, floors = compact ? Math.max(2, Math.round(p.height / 3.3)) : r.floors, ground = compact ? Math.min(3.2, p.height * .45) : 3.4 + seed % 3 * .1;
		const archetype = style.archetype, mansion = archetype === "london-mansion-block", steppedRoof = archetype === "glasgow-red-stepped-tenement", gardenRoof = archetype === "country-garden-flat";
		return {
			...r,
			archetype,
			region: style.region,
			compact,
			floors,
			ground,
			exposedBack: !neighbors.some((q) => q.id !== p.id && Math.abs(q.z + q.depth / 2 - (p.z - p.depth / 2)) < .5 && Math.abs(q.x - p.x) < (q.width + p.width) / 2),
			bays: Math.max(3, r.bays + seed % 3 - 1),
			windowHeight: compact ? Math.min(1.8, (p.height - 1.1 - ground) / (floors - 1) * .56) : 1.8,
			simplified: classifyCompletion(p) === "C",
			emphasis: style.variant ? "vertical" : "horizontal",
			rooftop: !compact && style.variant === 1 && !mansion && !steppedRoof && !gardenRoof,
			penthouse: compact || mansion || steppedRoof || gardenRoof ? 0 : style.variant + 1,
			palette: seed % 3,
			brise: archetype === "paulista-brise-apartment",
			bayWindows: archetype === "glasgow-blonde-bay-tenement",
			mansion,
			steppedRoof,
			gardenRoof
		};
	}
	if (kind === "office") {
		const r = officeRecipe(p);
		return {
			...r,
			archetype: style.archetype,
			region: style.region,
			bays: Math.max(2, r.bays + seed % 3 - 1),
			lobbyHeight: 3.8 + seed % 3 * .2,
			spandrel: style.variant ? .85 : .36,
			reveal: style.variant ? .22 : .4,
			emphasis: style.variant ? "vertical" : "horizontal",
			rooftop: style.variant === 1,
			crown: style.variant ? 2 : 0
		};
	}
	const r = towerRecipe(p), silhouette = style.archetype === "paulista-finned-tower" ? "finned" : style.explicit ? [
		"straight",
		"stepped",
		"asymmetric"
	][style.variant] : towerFamily(p, neighbors), profiles = {
		straight: {
			setbacks: [
				.12,
				.82,
				.96
			],
			scales: [
				.91,
				.91,
				.91
			],
			offsets: [
				0,
				0,
				0
			]
		},
		stepped: {
			setbacks: [
				.12,
				.7,
				.88
			],
			scales: [
				.91,
				.74,
				.52
			],
			offsets: [
				0,
				0,
				0
			]
		},
		asymmetric: {
			setbacks: [
				.12,
				.62,
				.86
			],
			scales: [
				.91,
				.62,
				.42
			],
			offsets: [
				0,
				.14,
				.2
			]
		},
		finned: {
			setbacks: [
				.12,
				.82,
				.96
			],
			scales: [
				.91,
				.91,
				.91
			],
			offsets: [
				0,
				0,
				0
			]
		}
	};
	const archetype = silhouette === "finned" ? "paulista-finned-tower" : style.explicit ? style.archetype : {
		straight: "straight-tower",
		stepped: "stepped-tower",
		asymmetric: "asymmetric-tower"
	}[silhouette];
	const j = (n, m) => Math.floor(seed / n) % m / (m - 1) - .5, pr = profiles[silhouette], setbacks = pr.setbacks.map((v, i) => i ? +(v + j(19 + i, 5) * .06).toFixed(3) : v), scales = pr.scales.map((v, i) => i ? +(v + j(23 + i, 5) * .1).toFixed(3) : v);
	return {
		...r,
		archetype,
		region: style.region,
		silhouette,
		...pr,
		setbacks,
		scales,
		chamfer: .65 + seed % 3 * .12,
		bayWidth: [
			3.1,
			4,
			2.7,
			3.6,
			4.4
		][Math.floor(seed / 3) % 5],
		spandrel: [
			.18,
			.3,
			.5
		][Math.floor(seed / 13) % 3],
		reveal: [
			.3,
			.22,
			.38
		][Math.floor(seed / 17) % 3],
		crown: silhouette === "straight" ? 0 : silhouette === "stepped" ? 1 : 2,
		...silhouette === "finned" ? {
			finDepth: .19,
			finWidth: .18
		} : {}
	};
}
function building(p, kind, neighbors, level = 0) {
	const recipe = rolloutRecipe(p, kind, neighbors);
	const h = kind === "townhouse" ? createTownhouseSlice(p, recipe, level) : kind === "shop" ? createShopSlice(p, neighbors, recipe) : kind === "midrise" ? createMidriseSlice(p, recipe) : kind === "office" ? createOfficeSlice(p, recipe) : createTowerSlice(p, recipe);
	const geometries = finishArchitecture(h.children.map((m) => m.geometry), p, kind, recipe, level, neighbors);
	h.children.forEach((m, k) => m.geometry = geometries[k]);
	return h;
}
const KIT_ON = !(typeof location !== "undefined" && /[?&]kit=off\b/.test(location.search));
const kitLot = (p, kind) => KIT_ON && kind === "townhouse";
function houseGeometries(p, kind, neighbors, cell, level, modules) {
	let geometries;
	if (modules && level === 0 && kitLot(p, kind)) {
		geometries = modularGeometry(p, rolloutRecipe(p, kind, neighbors), modules, true);
		finishArchitecture(geometries, p, kind, rolloutRecipe(p, kind, neighbors), 0, neighbors);
		tint({ children: geometries.map((geometry) => ({ geometry })) }, p);
	} else {
		const h = building(p, kind, neighbors, level);
		tint(h, p);
		geometries = h.children.map((m) => m.geometry);
	}
	geometries.forEach((g) => {
		if (!g.hasAttribute("aFlutter")) g.setAttribute("aFlutter", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1));
		g.translate(p.x - cell.x, 0, p.z - cell.z);
	});
	return geometries;
}
function mergeCell(cell, neighbors, level, modules) {
	const houses = cell.plots.map(({ p, kind }) => houseGeometries(p, kind, neighbors, cell, level, modules));
	const merged = [
		0,
		1,
		2
	].map((k) => {
		const geometry = mergeGeometries(houses.map((h) => h[k]), false);
		if (!geometry) throw new Error("Incompatible city architecture bucket");
		geometry.computeBoundingBox();
		geometry.computeBoundingSphere();
		return geometry;
	});
	addRoomCoordinates(merged[2], cell.x, cell.z);
	houses.flat().forEach((g) => g.dispose());
	return merged;
}
// js/world/kit-place.js
const BUCKET = {
	mass: 0,
	trim: 1,
	glass: 2
};
const hash = (id) => {
	let n = 0x811c9dc5;
	for (const c of id) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
	return n;
};
const pick = (h, shift, n) => (h >>> shift) % n;
const accumulators = () => Array.from({ length: 3 }, () => ({
	position: [],
	normal: [],
	uv: [],
	aSurface: [],
	aFlutter: [],
	color: [],
	nonRoomRanges: []
}));
const UP = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();
const nrm = new THREE.Vector3();
const q = new THREE.Quaternion();
const one = new THREE.Matrix4();
const nm = new THREE.Matrix3();
function place(acc, kit, name, x, y, z, sx, sy, sz, surf, ry = 0) {
	const mod = kit.get(name);
	if (!mod) throw new Error(`Facade kit module missing: ${name}`);
	q.setFromAxisAngle(UP, ry);
	one.compose(tmp.set(x, y, z), q, nrm.set(sx, sy, sz));
	nm.getNormalMatrix(one);
	for (const [role, data] of Object.entries(mod.roles)) {
		const b = acc[BUCKET[role]], s = surf[role];
		if (role === "glass" && /^(canopy_|rail_|parapet_|signboard_|roof_|crown_)/.test(name)) b.nonRoomRanges.push([b.aSurface.length, data.pos.length / 3]);
		for (let i = 0; i < data.pos.length; i += 3) {
			tmp.fromArray(data.pos, i).applyMatrix4(one);
			nrm.fromArray(data.nor, i).applyMatrix3(nm).normalize();
			b.position.push(tmp.x, tmp.y, tmp.z);
			b.normal.push(nrm.x, nrm.y, nrm.z);
			b.aSurface.push(s);
			b.aFlutter.push(/^awning_(slope|flat|scallop)/.test(name) ? Math.min(1, Math.abs(data.pos[i + 2]) / .65) : 0);
			b.color.push(1, 1, 1);
			const ax = Math.abs(nrm.x), ay = Math.abs(nrm.y);
			b.uv.push(...ax > .7 ? [tmp.z, tmp.y] : ay > .7 ? [tmp.x, tmp.z] : [tmp.x, tmp.y]);
		}
	}
}
const geometryOf = (data) => {
	if (!data.position.length) return null;
	const g = new THREE.BufferGeometry();
	for (const [key, size] of [
		["position", 3],
		["normal", 3],
		["uv", 2],
		["aSurface", 1],
		["aFlutter", 1],
		["color", 3]
	]) g.setAttribute(key, new THREE.Float32BufferAttribute(data[key], size));
	g.userData.nonRoomRanges = data.nonRoomRanges;
	return g;
};
// js/world/hirise-kit.js
const QUARTER = Math.PI / 2;
const glassOf = (hs, shift) => pick(hs, shift, 2) ? SURFACE.litGlass : SURFACE.glass;
function officeOverlay(p, r, kit, hs) {
	const acc = accumulators(), w = p.width - .4, d = p.depth - .4, top = p.height - 1.25, lobby = r.lobbyHeight, sp = r.spandrel ?? .56;
	const step = (top - lobby) / (r.floors - 1), sideBays = Math.max(2, Math.round(d / 3.5));
	const faces = [
		{
			ry: 0,
			span: w,
			run: w,
			bays: r.bays,
			at: (u) => [u, d / 2]
		},
		{
			ry: Math.PI,
			span: w,
			run: w,
			bays: r.bays,
			at: (u) => [-u, -d / 2]
		},
		{
			ry: QUARTER,
			span: d,
			run: d - .5,
			bays: sideBays,
			at: (u) => [w / 2, u]
		},
		{
			ry: -QUARTER,
			span: d,
			run: d - .5,
			bays: sideBays,
			at: (u) => [-w / 2, u]
		}
	];
	const surf = {
		mass: SURFACE.stone,
		trim: SURFACE.trim,
		glass: SURFACE.glass
	}, dark = {
		mass: SURFACE.roof,
		trim: SURFACE.trim,
		glass: SURFACE.glass
	};
	const bay = r.emphasis === "vertical" ? "bay_blade_02" : "bay_square_01", rib = "ribbon_fascia_03";
	const cornice = "cornice_bands_01", parapet = pick(hs, 12, 2) ? "parapet_coping_01" : "parapet_rail_02";
	for (const f of faces) {
		for (let i = 1; i < f.bays; i++) {
			const [x, z] = f.at(-f.span / 2 + i * f.span / f.bays);
			place(acc, kit, bay, x, lobby, z, 1, (top - lobby) / 3.6, 1, surf, f.ry);
		}
		const [cx, cz] = f.at(0);
		for (let fl = 1; fl < r.floors; fl++) place(acc, kit, rib, cx, lobby + fl * step - sp, cz, f.span / 4, sp, 1, dark, f.ry);
		const tiles = Math.max(2, Math.round(f.run / 2));
		for (let i = 0; i < tiles; i++) {
			const [x, z] = f.at((i + .5 - tiles / 2) * f.run / tiles);
			place(acc, kit, cornice, x, lobby - .14, z, f.run / tiles / 2, 1, 1, surf, f.ry);
			place(acc, kit, parapet, x, top + .66, z, f.run / tiles / 2, 1, 1, surf, f.ry);
		}
	}
	const front = faces[0];
	place(acc, kit, [
		"entrance_revolving_01",
		"entrance_glazed_pair_02",
		"entrance_portal_03"
	][pick(hs, 5, 3)], 0, .38, d / 2, 1, 1, 1, {
		mass: SURFACE.door,
		trim: SURFACE.trim,
		glass: glassOf(hs, 6)
	}, front.ry);
	place(acc, kit, ["canopy_fascia_01", "canopy_lit_edge_02"][pick(hs, 7, 2)], 0, 3.15, d / 2, 3.4 / 3.6, 1, 1, {
		mass: SURFACE.stone,
		trim: SURFACE.trim,
		glass: SURFACE.litGlass
	}, 0);
	const set = [
		["roof_cooling_row_01", "roof_lift_overrun_02"],
		["roof_antennas_03", "roof_stair_core_05"],
		["roof_plant_mixed_04", "roof_cooling_row_01"],
		["roof_lift_overrun_02", "roof_antennas_03"]
	][pick(hs, 14, 4)];
	const sc = Math.min(1, w * .3 / 2.4, d * .3 / 2.4), roofY = top + .12, spots = [[-w * .2, -d * .18], [w * .2, -d * .2]];
	set.forEach((n, i) => place(acc, kit, n, spots[i][0], roofY, spots[i][1], sc, sc, sc, {
		mass: SURFACE.stone,
		trim: SURFACE.roof,
		glass: SURFACE.glass
	}, 0));
	return acc;
}
const glazedEdges = (bw, bd, shift, c) => {
	const q = [
		[-bw / 2 + c, -bd / 2],
		[bw / 2 - c, -bd / 2],
		[bw / 2, -bd / 2 + c],
		[bw / 2, bd / 2 - c],
		[bw / 2 - c, bd / 2],
		[-bw / 2 + c, bd / 2],
		[-bw / 2, bd / 2 - c],
		[-bw / 2, -bd / 2 + c]
	];
	q.forEach((v) => {
		v[0] += shift;
	});
	return [
		0,
		2,
		4,
		6
	].map((e) => {
		const a = q[e], b = q[(e + 1) % 8], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), n = [dz / len, -dx / len];
		return {
			len,
			n,
			ry: Math.atan2(n[0], n[1]),
			dist: a[0] * n[0] + a[1] * n[1],
			at: (u, off = 0) => [a[0] + dx * u / len + n[0] * off, a[1] + dz * u / len + n[1] * off]
		};
	});
};
function towerOverlay(p, r, kit, hs) {
	const acc = accumulators(), w = p.width - .4, d = p.depth - .4, H = p.height, c = r.chamfer, [base, shoulder, crownY] = r.setbacks.map((v) => H * v);
	const sc = r.scales, of = r.offsets, topY = H - 2.9;
	const tiers = [
		{
			y0: .3,
			y1: base,
			bw: w,
			bd: d,
			shift: 0,
			rows: 1
		},
		{
			y0: base,
			y1: shoulder,
			bw: w * sc[0],
			bd: d * sc[0],
			shift: w * of[0],
			rows: Math.round(r.floors * .64)
		},
		{
			y0: shoulder,
			y1: crownY,
			bw: w * sc[1],
			bd: d * sc[1],
			shift: w * of[1],
			rows: Math.max(2, Math.round(r.floors * .15))
		},
		{
			y0: crownY,
			y1: topY,
			bw: w * sc[2],
			bd: d * sc[2],
			shift: w * of[2],
			rows: 1
		}
	].map((t) => ({
		...t,
		edges: glazedEdges(t.bw, t.bd, t.shift, c)
	}));
	const fin = [
		"fin_square_01",
		"fin_blade_02",
		"fin_twin_03",
		"fin_flanged_04"
	][pick(hs, 0, 4)], band = [
		"spandrel_ledge_01",
		"spandrel_frit_02",
		"spandrel_twin_03"
	][pick(hs, 3, 3)];
	const louvre = ["louvre_slats_01", "louvre_vertical_02"][pick(hs, 5, 2)], rail = ["rail_post_01", "rail_glass_02"][pick(hs, 4, 2)];
	const trimS = {
		mass: SURFACE.trim,
		trim: SURFACE.trim,
		glass: SURFACE.glass
	}, darkS = {
		mass: SURFACE.roof,
		trim: SURFACE.trim,
		glass: SURFACE.glass
	};
	for (const ti of [1, 2]) {
		const t = tiers[ti], step = (t.y1 - t.y0) / t.rows;
		for (const e of t.edges) {
			const bays = Math.max(2, Math.round(e.len / (r.bayWidth ?? 3.4))), [mx, mz] = e.at(e.len / 2);
			for (let i = 1; i < bays; i++) {
				const [x, z] = e.at(i * e.len / bays);
				place(acc, kit, fin, x, t.y0, z, 1, (t.y1 - t.y0) / 3, 1, trimS, e.ry);
			}
			for (let f = 0; f < t.rows; f++) {
				const lo = t.y0 + f * step;
				if (ti === 1 && f === t.rows - 1) place(acc, kit, louvre, mx, lo + .15, mz, (e.len - .3) / 4, (step - .3) / 3, 1, darkS, e.ry);
				else place(acc, kit, band, mx, lo + step - .4, mz, (e.len - .3) / 4, 1, 1, darkS, e.ry);
			}
		}
	}
	for (let ti = 0; ti < 3; ti++) tiers[ti].edges.forEach((e, k) => {
		if (e.dist - tiers[ti + 1].edges[k].dist < 1) return;
		const run = e.len - .5, tiles = Math.ceil(run / 2.5);
		for (let i = 0; i < tiles; i++) {
			const [x, z] = e.at(.25 + (i + .5) * run / tiles, -.18);
			place(acc, kit, rail, x, tiers[ti].y1, z, run / tiles / 2, 1, 1, trimS, e.ry);
		}
	});
	const fe = tiers[0].edges[2], [lx, lz] = fe.at(fe.len / 2);
	place(acc, kit, [
		"lobby_portal_01",
		"lobby_rods_02",
		"lobby_finned_03"
	][pick(hs, 2, 3)], lx, .3, lz, Math.max(.75, Math.min(1.2, fe.len / 9)), 1, 1, {
		mass: SURFACE.roof,
		trim: SURFACE.trim,
		glass: glassOf(hs, 6)
	}, fe.ry);
	const ct = tiers[3], cs = Math.max(.3, Math.min(1, (Math.min(ct.bw, ct.bd) - 2 * c - .3) / 5.4));
	place(acc, kit, [
		"crown_flat_fins_01",
		"crown_stepped_02",
		"crown_mast_03",
		"crown_helipad_04"
	][pick(hs, 8, 4)], ct.shift, topY + .12, 0, cs, cs, cs, {
		mass: SURFACE.stone,
		trim: SURFACE.trim,
		glass: SURFACE.glass
	}, 0);
	return acc;
}
new URL("../../assets/processed/buildings/office-kit.glb?v=1", import.meta.url).href, new URL("../../assets/processed/buildings/tower-kit.glb?v=1", import.meta.url).href, new URL("../../assets/processed/buildings/shop-kit.glb?v=1", import.meta.url).href, new URL("../../assets/processed/buildings/midrise-kit.glb?v=1", import.meta.url).href;
function shopOverlay(p, recipe, h, kit, hs) {
	const acc = accumulators(), w = p.width - .24, d = p.depth - .4, front = d / 2, roofY = p.height - .55, ground = recipe.ground;
	const front_ = h.userData.openings.filter((o) => o.face === "front");
	const signSurface = [
		SURFACE.door,
		SURFACE.roof,
		SURFACE.brick,
		SURFACE.stone
	][pick(hs, 11, 4)], awnSurface = [
		SURFACE.brick,
		SURFACE.roof,
		SURFACE.door,
		SURFACE.stone
	][pick(hs, 17, 4)];
	const litEntry = pick(hs, 6, 2) ? SURFACE.litGlass : SURFACE.glass;
	let entry = null;
	front_.forEach((o, i) => {
		if (o.type === "storefront") {
			const v = (pick(hs, 3, 4) + i % 2 * pick(hs, 5, 2)) % 4 + 1;
			place(acc, kit, [
				"storefront_timber_01",
				"storefront_broad_02",
				"storefront_slim_iron_03",
				"storefront_capital_04"
			][v - 1], o.u, o.y - o.h / 2, front, o.w / 2.4, o.h / 2.18, 1, {
				mass: SURFACE.stone,
				trim: SURFACE.trim
			});
			place(acc, kit, [
				"awning_slope_01",
				"awning_flat_02",
				"awning_bracket_03",
				"awning_scallop_04",
				"awning_box_05"
			][pick(hs, 7, 5)], o.u, ground - .02, front, (o.w + .22) / 2.3, 1, 1, {
				mass: awnSurface,
				trim: SURFACE.trim
			});
		} else if (o.type === "entry") {
			entry = o;
			place(acc, kit, [
				"entry_door_glazed_top_01",
				"entry_door_full_glass_02",
				"entry_door_kick_fan_03"
			][pick(hs, 2, 3)], o.u, o.y - o.h / 2, front, o.w / 1.16, o.h / 2.5, 1, {
				mass: SURFACE.door,
				trim: SURFACE.trim,
				glass: litEntry
			});
		}
	});
	const pil = Math.max(.9, (ground + 0) / 2.92);
	for (const s of [-1, 1]) place(acc, kit, ["pilaster_plain_01", "pilaster_fluted_02"][pick(hs, 9, 2)], s * (w / 2 - .1), 0, front, .5, pil, 1.2, {
		mass: SURFACE.stone,
		trim: SURFACE.stone
	});
	const sx = entry?.u ?? 0, sv = pick(hs, 12, 4);
	if (sv === 0) place(acc, kit, "signboard_fascia_01", 0, ground + .14, front, (w - .9) / 2.4, 1, 1, {
		mass: signSurface,
		trim: SURFACE.trim
	});
	else if (sv === 1) place(acc, kit, "signboard_plaque_02", sx, ground + .16, front, 1, 1, 1, {
		mass: signSurface,
		trim: SURFACE.trim
	});
	else if (sv === 2) place(acc, kit, "signboard_arched_03", sx, ground + .12, front, 1.1, 1, 1, {
		mass: signSurface,
		trim: SURFACE.trim
	});
	else place(acc, kit, "signboard_lightbox_04", sx, ground + .14, front, 1.3, 1, 1, {
		mass: signSurface,
		trim: SURFACE.trim,
		glass: SURFACE.litGlass
	});
	const tiles = Math.max(2, Math.round(w / 2)), cn = [
		"cornice_dentil_01",
		"cornice_bracket_02",
		"cornice_cavetto_03",
		"cornice_plain_04"
	][pick(hs, 14, 4)];
	for (let i = 0; i < tiles; i++) place(acc, kit, cn, (i + .5 - tiles / 2) * w / tiles, roofY - .52, front, w / tiles / 2, 1, 1, {
		mass: SURFACE.stone,
		trim: SURFACE.trim
	});
	const capTop = roofY + .49, rv = pick(hs, 16, 3);
	if (rv === 0) place(acc, kit, "roof_pediment_01", sx * .5, capTop, front - .08, 1, 1, 1, {
		mass: SURFACE.stone,
		trim: SURFACE.trim
	});
	else if (rv === 1) for (let i = 0; i < tiles; i++) place(acc, kit, "roof_balustrade_02", (i + .5 - tiles / 2) * w / tiles, capTop, front - .08, w / tiles / 2, 1, 1, { trim: SURFACE.stone });
	place(acc, kit, [
		"roof_hatch_03",
		"roof_vents_04",
		"roof_ac_cluster_05"
	][pick(hs, 19, 3)], -w * .22, roofY + .05, -d * .2, .8, .8, .8, {
		mass: SURFACE.stone,
		trim: SURFACE.roof
	});
	return acc;
}
function midriseOverlay(p, recipe, h, kit, hs) {
	const acc = accumulators(), w = p.width - .4, d = p.depth - .4, wall = d / 2, roofY = p.height - 1.1, ground = recipe.ground;
	const upper = (roofY - ground) / (recipe.floors - 1), style = pick(hs, 0, 4);
	const front_ = h.userData.openings.filter((o) => o.face === "front");
	const doorOpen = front_.find((o) => o.type === "door");
	const floorOf = (o) => Math.round((o.y - ground) / upper + .5);
	const cols = [...new Set(front_.filter((o) => o.type === "window" && o.y > ground).map((o) => o.u))].sort((a, b) => a - b);
	for (const o of front_) {
		if (o.type !== "window" || o.y <= ground) continue;
		const f = floorOf(o), col = cols.indexOf(o.u), center = Math.abs(col - (cols.length - 1) / 2) <= .5;
		let name = null;
		if (style === 0) name = f % 2 ? "window_juliet_rail_01" : "window_bracketed_sill_06";
		else if (style === 1) name = center ? "window_balcony_ledge_02" : f === 1 ? "window_hood_surround_04" : null;
		else if (style === 2) name = f === 1 && center ? "window_planter_ledge_03" : (f + col) % 2 ? "window_shuttered_05" : null;
		else name = f === recipe.floors - 1 ? "window_hood_surround_04" : f % 3 === 1 ? "window_bracketed_sill_06" : null;
		if (name) place(acc, kit, name, o.u, o.y - o.h / 2, wall, o.w / 1.58, o.h / 1.8, 1, {
			mass: SURFACE.stone,
			trim: SURFACE.trim,
			glass: SURFACE.glass
		});
	}
	if (style === 3 && cols.length >= 2 && recipe.floors >= 3) {
		const c = cols.length >> 1;
		for (const u of [cols[c - 1], cols[c]]) place(acc, kit, [
			"loggia_piers_rail_01",
			"loggia_portal_frame_02",
			"loggia_piers_bars_03"
		][pick(hs, 4, 3)], u, ground + upper * .5 - .9, wall, 1, upper / 3, 1, {
			mass: SURFACE.stone,
			trim: SURFACE.trim,
			glass: SURFACE.glass
		});
	}
	if (doorOpen) {
		place(acc, kit, [
			"lobby_door_glazed_pair_01",
			"lobby_door_plain_pair_02",
			"lobby_door_framed_pair_03"
		][pick(hs, 2, 3)], doorOpen.u, doorOpen.y - doorOpen.h / 2, wall, doorOpen.w / 1.5, doorOpen.h / 2.6, 1, {
			mass: SURFACE.door,
			trim: SURFACE.trim,
			glass: pick(hs, 6, 2) ? SURFACE.litGlass : SURFACE.glass
		});
		place(acc, kit, [
			"canopy_slab_01",
			"canopy_glass_02",
			"canopy_fascia_03"
		][pick(hs, 8, 3)], doorOpen.u, 3, wall, 1, 1, 1, {
			mass: SURFACE.roof,
			trim: SURFACE.trim,
			glass: SURFACE.glass
		});
	}
	const tiles = Math.max(2, Math.round(w / 2)), cn = [
		"cornice_corbel_01",
		"cornice_dentil_02",
		"cornice_band_03"
	][pick(hs, 10, 3)];
	for (let i = 0; i < tiles; i++) place(acc, kit, cn, (i + .5 - tiles / 2) * w / tiles, roofY - .52, wall, w / tiles / 2, 1, 1, {
		mass: SURFACE.stone,
		trim: SURFACE.trim
	});
	for (let i = 0; i < tiles; i++) place(acc, kit, pick(hs, 12, 2) ? "parapet_coping_01" : "parapet_safety_rail_02", (i + .5 - tiles / 2) * w / tiles, roofY + .69, wall - .09, w / tiles / 2, 1, 1, {
		mass: SURFACE.stone,
		trim: SURFACE.trim
	});
	const set = [
		["roof_stair_core_01", "roof_ac_row_02"],
		["roof_water_tank_03", "roof_lift_overrun_04"],
		["roof_stair_core_01", "roof_water_tank_03"],
		["roof_ac_mixed_05", "roof_lift_overrun_04"]
	][pick(hs, 14, 4)];
	const sc = recipe.compact ? .7 : .85, spots = [[-w * .2, -d * .18], [w * .2, -d * .2]];
	set.forEach((n, i) => place(acc, kit, n, spots[i][0], roofY + .05, spots[i][1], sc, sc, sc, {
		mass: SURFACE.stone,
		trim: SURFACE.roof
	}));
	return acc;
}
function buildChunk(chunk, byId, neighbors, kits, kitIds, buildTownhouse) {
	const cx = chunk.position.x, cz = chunk.position.z, merged = [
		[],
		[],
		[]
	], overlays = [];
	for (const id of chunk.userData.plotIds) {
		const p = byId.get(id), kind = classifyPlot(p);
		if (kind === "townhouse") {
			buildTownhouse(p).forEach((g, k) => merged[k].push(g));
			continue;
		}
		let h;
		if (kitIds.has(id)) {
			const hs = hash(id), r = rolloutRecipe(p, kind, neighbors);
			if (kind === "shop") {
				const recipe = {
					...r,
					canopy: false
				};
				h = createShopSlice(p, neighbors, recipe);
				overlays.push([h, shopOverlay(p, recipe, h, kits.shop, hs)]);
			} else if (kind === "office") {
				const recipe = {
					...r,
					rooftop: false
				};
				h = createOfficeSlice(p, recipe);
				overlays.push([h, officeOverlay(p, recipe, kits.office, hs)]);
			} else if (kind === "tower") {
				const recipe = {
					...r,
					crown: 4
				};
				h = createTowerSlice(p, recipe);
				overlays.push([h, towerOverlay(p, recipe, kits.tower, hs)]);
			} else {
				const recipe = {
					...r,
					rooftop: false,
					penthouse: 0,
					noCanopy: true
				};
				h = createMidriseSlice(p, recipe);
				overlays.push([h, midriseOverlay(p, recipe, h, kits.midrise, hs)]);
			}
			h.children.forEach((m, k) => {
				const extra = geometryOf(overlays.at(-1)[1][k]);
				if (!extra) return;
				if (!m.geometry.hasAttribute("aFlutter")) m.geometry.setAttribute("aFlutter", new THREE.Float32BufferAttribute(new Float32Array(m.geometry.attributes.position.count), 1));
				const g = mergeGeometries([m.geometry, extra], false);
				const offset = m.geometry.attributes.position.count;
				g.userData = {
					...m.geometry.userData,
					nonRoomRanges: [...m.geometry.userData.nonRoomRanges ?? [], ...(extra.userData.nonRoomRanges ?? []).map(([start, count]) => [start + offset, count])]
				};
				m.geometry.dispose();
				extra.dispose();
				m.geometry = g;
			});
			const finished = finishArchitecture(h.children.map((m) => m.geometry), p, kind, r, 0, neighbors);
			h.children.forEach((m, k) => m.geometry = finished[k]);
			tint(h, p);
		} else {
			h = building(p, kind, neighbors, 0);
			tint(h, p);
		}
		h.children.forEach((m) => {
			if (!m.geometry.hasAttribute("aFlutter")) m.geometry.setAttribute("aFlutter", new THREE.Float32BufferAttribute(new Float32Array(m.geometry.attributes.position.count), 1));
			m.geometry.translate(p.x - cx, 0, p.z - cz);
		});
		for (let k = 0; k < 3; k++) merged[k].push(h.children[k].geometry);
	}
	return merged.map((items, k) => {
		const g = mergeGeometries(items, false);
		items.forEach((i) => i.dispose());
		if (!g) throw new Error("Incompatible facade kit bucket");
		if (k === 2) addRoomCoordinates(g, cx, cz);
		g.computeBoundingBox();
		g.computeBoundingSphere();
		return g;
	});
}
// js/world/city-cell.worker.js
let neighbors = [];
let kit = null;
let facade = null;
const geometry = (d) => {
	const g = new THREE.BufferGeometry();
	for (const [k, a] of Object.entries(d)) g.setAttribute(k, new THREE.BufferAttribute(a.array, a.itemSize, a.normalized));
	return g;
};
const pack = (g) => ({
	index: g.index ? g.index.array : null,
	attributes: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, {
		array: a.array,
		itemSize: a.itemSize,
		normalized: a.normalized
	}])),
	box: [g.boundingBox.min.toArray(), g.boundingBox.max.toArray()],
	sphere: [g.boundingSphere.center.toArray(), g.boundingSphere.radius]
});
onmessage = ({ data }) => {
	if (data.neighbors) {
		neighbors = data.neighbors;
		return;
	}
	if (data.kit) {
		kit = new Map(data.kit.map(([name, m]) => [name, {
			category: m.category,
			anchor: m.anchor,
			roles: Object.fromEntries(Object.entries(m.roles).map(([r, list]) => [r, list.map(geometry)]))
		}]));
		return;
	}
	if (data.facade && !data.id) {
		facade = {
			kits: data.facade.kits,
			ids: new Set(data.facade.availableIds)
		};
		return;
	}
	const started = performance.now(), { id, cell, level = 0, useKit } = data;
	try {
		if (useKit && !kit) throw new Error("kit not loaded in the cell worker");
		const modules = useKit ? kit : null;
		let built;
		if (data.facade) {
			if (!facade) throw new Error("facade kits not loaded in the cell worker");
			const byId = new Map(cell.plots.map(({ p }) => [p.id, p]));
			built = buildChunk({
				position: {
					x: cell.x,
					z: cell.z
				},
				userData: { plotIds: cell.plots.map(({ p }) => p.id) }
			}, byId, neighbors, facade.kits, facade.ids, (p) => houseGeometries(p, "townhouse", neighbors, cell, 0, modules));
		} else built = mergeCell(cell, neighbors, level, modules);
		const geoms = built.map(pack);
		postMessage({
			id,
			geoms,
			ms: performance.now() - started
		}, [...new Set(geoms.flatMap((g) => [g.index?.buffer, ...Object.values(g.attributes).map((a) => a.array.buffer)].filter(Boolean)))]);
	} catch (e) {
		postMessage({
			id,
			error: String(e?.message ?? e)
		});
	}
};
