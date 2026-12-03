import { Router } from 'express';
import { db } from './db.js';
import { fields, HttpError, id } from './http.js';
import { makeDraft, sceneInclude } from './stories.js';

export const scenes = Router();
export const choices = Router();

scenes.get('/:id', async (req, res) => {
  res.json(await db.scene.findUniqueOrThrow({ where: { id: id(req.params.id) }, include: sceneInclude }));
});

scenes.patch('/:id', async (req, res) => {
  const sceneId = id(req.params.id);
  const data = fields(req.body, ['title', 'body', 'isEnding']);
  const scene = await db.$transaction(async tx => {
    const current = await tx.scene.findUniqueOrThrow({ where: { id: sceneId }, include: { _count: { select: { outgoing: true } } } });
    if (data.isEnding && current._count.outgoing) throw new HttpError(409, 'Remove outgoing choices before marking this scene as an ending.');
    await makeDraft(tx, current.storyId);
    return tx.scene.update({ where: { id: sceneId }, data });
  });
  res.json(scene);
});

scenes.delete('/:id', async (req, res) => {
  await db.$transaction(async tx => {
    const scene = await tx.scene.delete({ where: { id: id(req.params.id) } });
    await makeDraft(tx, scene.storyId);
  });
  res.sendStatus(204);
});

async function validateTarget(tx, source, targetId) {
  const target = await tx.scene.findUniqueOrThrow({ where: { id: targetId } });
  if (target.storyId !== source.storyId) throw new HttpError(400, 'Both scenes in a choice must belong to the same story.');
  if (source.isEnding) throw new HttpError(409, 'An ending cannot have outgoing choices.');
}

scenes.post('/:id/choices', async (req, res) => {
  const fromSceneId = id(req.params.id);
  const data = fields(req.body, ['label', 'toSceneId'], ['label', 'toSceneId']);
  const choice = await db.$transaction(async tx => {
    const source = await tx.scene.findUniqueOrThrow({ where: { id: fromSceneId } });
    await validateTarget(tx, source, data.toSceneId);
    await makeDraft(tx, source.storyId);
    return tx.choice.create({ data: { ...data, fromSceneId } });
  });
  res.status(201).json(choice);
});

choices.patch('/:id', async (req, res) => {
  const choiceId = id(req.params.id);
  const data = fields(req.body, ['label', 'toSceneId']);
  const choice = await db.$transaction(async tx => {
    const current = await tx.choice.findUniqueOrThrow({ where: { id: choiceId }, include: { fromScene: true } });
    await validateTarget(tx, current.fromScene, data.toSceneId ?? current.toSceneId);
    await makeDraft(tx, current.fromScene.storyId);
    return tx.choice.update({ where: { id: choiceId }, data });
  });
  res.json(choice);
});

choices.delete('/:id', async (req, res) => {
  await db.$transaction(async tx => {
    const choice = await tx.choice.delete({ where: { id: id(req.params.id) }, include: { fromScene: true } });
    await makeDraft(tx, choice.fromScene.storyId);
  });
  res.sendStatus(204);
});
