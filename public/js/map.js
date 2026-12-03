const ns = 'http://www.w3.org/2000/svg';
function svg(tag, attributes = {}, text) {
  const part = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attributes)) part.setAttribute(key, value);
  if (text !== undefined) part.textContent = text;
  return part;
}

// Keep one row per scene. A curve on the right follows each choice to its target row.
export function diagram(scenes, startId) {
  const height = scenes.length * 38 + 28;
  const graph = svg('svg', { viewBox: '0 0 360 ' + height, width: '100%', role: 'img', 'aria-label': 'Directed scene map. The connections are listed in full below.' });
  const marker = svg('marker', { id: 'arrow', viewBox: '0 0 10 10', refX: '8', refY: '5', markerWidth: '5', markerHeight: '5', orient: 'auto-start-reverse' });
  marker.append(svg('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: '#ad3e22' }));
  const defs = svg('defs'); defs.append(marker); graph.append(defs);
  const position = new Map(scenes.map((scene, i) => [scene.id, 23 + i * 38]));
  for (const scene of scenes) {
    const y = position.get(scene.id);
    for (const choice of scene.outgoing) {
      const target = position.get(choice.toSceneId);
      const bend = 250 + Math.min(Math.abs(y - target) * 0.32, 132);
      const path = svg('path', { d: 'M 233 ' + (y - 4) + ' C ' + bend + ' ' + (y - 12) + ', ' + bend + ' ' + (target + 13) + ', 233 ' + (target + 4),
        fill: 'none', stroke: '#ad3e22', 'stroke-width': '1.8', 'marker-end': 'url(#arrow)' });
      path.append(svg('title', {}, choice.label)); graph.append(path);
    }
  }
  for (const scene of scenes) {
    const y = position.get(scene.id);
    const label = scene.title.length > 23 ? scene.title.slice(0, 22) + '…' : scene.title;
    graph.append(svg('text', { x: 5, y: y + 5, fill: '#192d2a', 'font-size': 14 }, label),
      svg('line', { x1: 177, x2: 219, y1: y, y2: y, stroke: '#c8cabe' }),
      svg('circle', { cx: 226, cy: y, r: 5, fill: scene.id === startId ? '#154542' : '#fffdf7', stroke: '#154542', 'stroke-width': 2 }));
    if (scene.isEnding) graph.append(svg('circle', { cx: 226, cy: y, r: 8, fill: 'none', stroke: '#154542' }));
  }
  return graph;
}
