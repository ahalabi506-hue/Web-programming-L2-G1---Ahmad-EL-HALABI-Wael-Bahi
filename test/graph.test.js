import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectGraph } from '../src/graph.js';
import { seedStory } from '../prisma/seed-data.js';

const scene = (id, targets = [], isEnding = false) => ({ id, title: 'Scene ' + id, isEnding, outgoing: targets.map(toSceneId => ({ toSceneId })) });

test('a cycle can reach an ending and terminates the search', () => {
  assert.deepEqual(inspectGraph(1, [scene(1, [2]), scene(2, [1, 3]), scene(3, [], true)]),
    { missingStart: false, unreachable: [], deadEnds: [] });
});
test('unreachable endings and reachable dead ends are reported separately', () => {
  assert.deepEqual(inspectGraph(1, [scene(1), scene(2, [], true)]),
    { missingStart: false, unreachable: [{ id: 2, title: 'Scene 2' }], deadEnds: [{ id: 1, title: 'Scene 1' }] });
});
test('a missing start is explicit even in an empty story', () => {
  assert.deepEqual(inspectGraph(null, []), { missingStart: true, unreachable: [], deadEnds: [] });
});
test('the published seed reaches all eight scenes and its three endings', () => {
  const scenes = seedStory.scenes.map(([title, , isEnding], i) => ({
    ...scene(i, seedStory.edges.filter(([from]) => from === i).map(([, to]) => to), isEnding), title
  }));
  assert.equal(scenes.length, 8);
  assert.equal(scenes.filter(s => s.isEnding).length, 3);
  assert.deepEqual(inspectGraph(0, scenes), { missingStart: false, unreachable: [], deadEnds: [] });
});
