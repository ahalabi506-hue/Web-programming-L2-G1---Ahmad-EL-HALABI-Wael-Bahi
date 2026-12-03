import { Router } from 'express';
import { db } from './db.js';
import { fields, HttpError, id } from './http.js';
import { inspectGraph } from './graph.js';

export const stories = Router();
export const sceneInclude = { outgoing: { orderBy: { id: 'asc' } } };
const scenes = { orderBy: { id: 'asc' }, include: sceneInclude };

// Every content edit and its change of publication state commit or roll back together.
export function makeDraft(tx, storyId) {
  return tx.story.update({ where: { id: storyId }, data: { published: false } });
}

stories.get('/', async (req, res) => {
  const { published, q = '', page = '1', perPage = '12' } = req.query;
  if (typeof q !== 'string' || q.length > 200) throw new HttpError(400, 'Search must be at most 200 characters.');
  if (published !== undefined && !['true', 'false'].includes(published)) throw new HttpError(400, 'Invalid publication filter.');
  const size = Math.min(id(perPage, 'perPage'), 50);
  const number = id(page, 'page');
  const offset = (number - 1) * size;
  if (offset > 2147483647) throw new HttpError(400, 'Page is out of range.');
  const where = {
    ...(published !== undefined && { published: published === 'true' }),
    ...(q.trim() && { OR: [{ title: { contains: q.trim() } }, { summary: { contains: q.trim() } }] })
  };
  const [total, items] = await db.$transaction([
    db.story.count({ where }),
    db.story.findMany({ where, orderBy: { id: 'desc' }, skip: offset, take: size, include: { _count: { select: { scenes: true } } } })
  ]);
  res.json({ items, total, page: number, perPage: size });
});

stories.post('/', async (req, res) => {
  const data = fields(req.body, ['title', 'summary'], ['title']);
  res.status(201).json(await db.story.create({ data }));
});

stories.get('/:id', async (req, res) => {
  res.json(await db.story.findUniqueOrThrow({ where: { id: id(req.params.id) }, include: { scenes } }));
});

stories.patch('/:id', async (req, res) => {
  const storyId = id(req.params.id);
  const data = fields(req.body, ['title', 'summary', 'startSceneId']);
  const story = await db.$transaction(async tx => {
    await tx.story.findUniqueOrThrow({ where: { id: storyId } });
    if (data.startSceneId != null) {
      const start = await tx.scene.findUniqueOrThrow({ where: { id: data.startSceneId } });
      if (start.storyId !== storyId) throw new HttpError(400, 'The start scene must belong to this story.');
    }
    return tx.story.update({ where: { id: storyId }, data: { ...data, published: false } });
  });
  res.json(story);
});

stories.delete('/:id', async (req, res) => {
  await db.story.delete({ where: { id: id(req.params.id) } });
  res.sendStatus(204);
});

stories.get('/:id/scenes', async (req, res) => {
  const story = await db.story.findUniqueOrThrow({ where: { id: id(req.params.id) }, select: { scenes } });
  res.json(story.scenes);
});

stories.post('/:id/scenes', async (req, res) => {
  const storyId = id(req.params.id);
  const data = fields(req.body, ['title', 'body', 'isEnding'], ['title']);
  const scene = await db.$transaction(async tx => {
    await makeDraft(tx, storyId);
    return tx.scene.create({ data: { ...data, storyId } });
  });
  res.status(201).json(scene);
});

stories.post('/:id/publish', async (req, res) => {
  const storyId = id(req.params.id);
  const story = await db.$transaction(async tx => {
    const current = await tx.story.findUniqueOrThrow({ where: { id: storyId }, include: { scenes } });
    const details = inspectGraph(current.startSceneId, current.scenes);
    if (details.missingStart || details.unreachable.length || details.deadEnds.length) {
      throw new HttpError(409, 'This story cannot be published.', details);
    }
    return tx.story.update({ where: { id: storyId }, data: { published: true } });
  });
  res.json(story);
});
