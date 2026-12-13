// GLBs can arrive after the first reflection. Tag only newly attached branches.
export function trackReflectionLayer(roots, layer) {
  const added = ({ child }) => child.traverse(tag);
  const removed = ({ child }) => child.traverse(detach);
  function tag(object) {
    object.layers.enable(layer);
    object.addEventListener('childadded', added);
    object.addEventListener('childremoved', removed);
  }
  function detach(object) {
    object.removeEventListener('childadded', added);
    object.removeEventListener('childremoved', removed);
  }
  for (const root of roots) root?.traverse(tag);
  return () => { for (const root of roots) root?.traverse(detach); };
}
