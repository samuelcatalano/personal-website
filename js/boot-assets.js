// The two heavy files the first picture waits for. They are requested as soon as the 3D world is asked for, so they download while the
// city is generated on the main thread instead of after it; the crowd file also beats its 5 s startup timeout on slower links.
// Same files, same bytes: the loaders import these URLs. Bump ?v= here when a file is rebuilt.
export const TREES_URL = new URL('../assets/processed/vegetation/botanical-trees.glb?v=9', import.meta.url).href;
export const NPC_URL = new URL('../assets/npc/npc_pack.glb?v=waist-1', import.meta.url).href;
export const PEOPLE_URL = new URL('../assets/npc/people/people.bin?v=2', import.meta.url).href; // desktop pedestrians: bodies and captured motion
export const PEOPLE_TEXTURE_URL = new URL('../assets/npc/people/people.ktx2?v=2', import.meta.url).href;
export const BOOT_ASSETS = [TREES_URL, PEOPLE_URL, PEOPLE_TEXTURE_URL]; // preloaded on desktop only; phones load NPC_URL when the city asks for it
// crossorigin=anonymous gives the preload the same mode and credentials as the loaders' fetch(), so the response is reused.
export function preloadBootAssets(doc = document) {
  for (const href of BOOT_ASSETS) doc.head.append(Object.assign(doc.createElement('link'), { rel: 'preload', as: 'fetch', crossOrigin: 'anonymous', href }));
}
