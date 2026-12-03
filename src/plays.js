import { Router } from 'express';
import { db } from './db.js';
import { fields, HttpError, id } from './http.js';
import { sceneInclude } from './stories.js';

export const plays = Router();
const include = {
  story: { select: { id: true, title: true, published: true } },
  currentScene: { include: sceneInclude }
};

plays.post('/', async (req, res) => {
  const { storyId } = fields(req.body, ['storyId'], ['storyId']);
  const play = await db.$transaction(async tx => {
    const story = await tx.story.findUniqueOrThrow({ where: { id: storyId } });
    if (!story.published || story.startSceneId === null) throw new HttpError(409, 'Publish this story before starting a playthrough.');
    return tx.playthrough.create({ data: { storyId, currentSceneId: story.startSceneId }, include });
  });
  res.status(201).json(play);
});

plays.get('/:id', async (req, res) => {
  res.json(await db.playthrough.findUniqueOrThrow({ where: { id: id(req.params.id) }, include }));
});

plays.post('/:id/choices', async (req, res) => {
  const playId = id(req.params.id);
  const { choiceId } = fields(req.body, ['choiceId'], ['choiceId']);
  const updated = await db.$transaction(async tx => {
    const play = await tx.playthrough.findUniqueOrThrow({ where: { id: playId }, include: { story: true } });
    if (!play.story.published) throw new HttpError(409, 'Play is paused while this story is being edited.');
    const choice = await tx.choice.findUniqueOrThrow({ where: { id: choiceId } });
    if (choice.fromSceneId !== play.currentSceneId) throw new HttpError(409, 'That choice does not leave your current scene.');
    // Rule 1 guarantees the destination belongs to the same story.
    return tx.playthrough.update({ where: { id: playId }, data: { currentSceneId: choice.toSceneId }, include });
  });
  res.json(updated);
});
