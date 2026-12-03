// Each scene and edge is examined at most once. A visited set also stops cycles.
export function inspectGraph(startSceneId, scenes) {
  const byId = new Map(scenes.map(scene => [scene.id, scene]));
  const missingStart = !byId.has(startSceneId);
  const stack = missingStart ? [] : [startSceneId];
  const visited = new Set(stack);
  while (stack.length) {
    const scene = byId.get(stack.pop());
    for (const { toSceneId } of scene.outgoing) {
      if (byId.has(toSceneId) && !visited.has(toSceneId)) {
        visited.add(toSceneId);
        stack.push(toSceneId);
      }
    }
  }
  const names = items => items.map(({ id, title }) => ({ id, title }));
  return {
    missingStart,
    unreachable: names(scenes.filter(scene => !visited.has(scene.id))),
    deadEnds: names(scenes.filter(scene => !scene.isEnding && !scene.outgoing.length))
  };
}
