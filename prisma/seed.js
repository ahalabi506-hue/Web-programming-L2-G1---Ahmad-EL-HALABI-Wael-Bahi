import { db } from '../src/db.js';
import { seedStory } from './seed-data.js';

try {
  await db.$transaction(async tx => {
    // Re-running setup leaves the author's existing library alone.
    if (await tx.story.count()) return;
    const story = await tx.story.create({ data: { title: seedStory.title, summary: seedStory.summary } });
    const scenes = [];
    for (const [title, body, isEnding] of seedStory.scenes) {
      scenes.push(await tx.scene.create({ data: { title, body, isEnding, storyId: story.id } }));
    }
    for (const [from, to, label] of seedStory.edges) {
      await tx.choice.create({ data: { fromSceneId: scenes[from].id, toSceneId: scenes[to].id, label } });
    }
    await tx.story.update({ where: { id: story.id }, data: { startSceneId: scenes[0].id, published: true } });
  });
} finally {
  await db.$disconnect();
}
