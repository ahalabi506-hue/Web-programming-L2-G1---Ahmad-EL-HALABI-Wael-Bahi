import { a, action, after, api, area, back, badge, btn, el, field, folded, heading, panel, select, textBox } from './ui.js';
import { playButton } from './library.js';

import { diagram } from './map.js';

function routeMap(scenes, startId) {
  const list = el('ol', { class: 'map-list' });
  const names = new Map(scenes.map(s => [s.id, s.title]));
  for (const scene of scenes) {
    list.append(el('li', {}, el('strong', {}, scene.title), scene.outgoing.length ?
      el('ul', {}, scene.outgoing.map(c => el('li', {}, c.label, el('span', { class: 'target' }, ' → ' + names.get(c.toSceneId))))) :
      el('p', { class: 'muted' }, scene.isEnding ? 'Ending' : 'No outgoing choices')));
  }
  return folded('View route map', diagram(scenes, startId), el('p', { class: 'muted' }, 'A filled dot marks the start. Double rings mark endings.'), list);
}

export async function storyEditor(storyId) {
  const route = '/stories/' + storyId;
  const story = await api(route);
  const start = select('startSceneId', [['', 'Choose a start scene'], ...story.scenes.map(s => [s.id, s.title])], story.startSceneId);
  const save = action([field('Story title', textBox('title', story.title, true)),
    field('Summary', area('summary', story.summary, 800, 3)), field('Start scene', start), btn('Save details', 'secondary')],
  async (data, here) => {
    await api(route, 'PATCH', { ...data, startSceneId: data.startSceneId ? Number(data.startSceneId) : null });
    after(here, route, 'Story details saved.');
  });
  const add = action([field('New scene title', textBox('title', '', true)), btn('Add scene', 'secondary')], async (data, here) => {
    const scene = await api(route + '/scenes', 'POST', data);
    after(here, '/scenes/' + scene.id, 'Scene created.');
  });
  const sceneList = el('ol', { class: 'scene-list' }, story.scenes.map(s => el('li', {},
    a(s.title, '/scenes/' + s.id), el('small', {}, [s.id === story.startSceneId ? 'Start' : '', s.isEnding ? 'Ending' : s.outgoing.length + (s.outgoing.length === 1 ? ' choice' : ' choices')].filter(Boolean).join(' · ')))));
  const publish = action(btn('Publish story'), async (_, here) => {
    await api(route + '/publish', 'POST'); after(here, route, 'Story published.');
  }, 'Checking all routes…');
  const remove = action(btn('Delete story', 'danger'), async (_, here) => {
    if (!confirm('Delete this story, its scenes, choices and playthroughs?')) return;
    await api(route, 'DELETE'); after(here, '/library', 'Story deleted.');
  });
  return el('div', {}, heading(story.title, back('Story library', '/library')),
    el('div', { class: 'edit-layout' },
      el('div', {}, panel('Scenes', story.scenes.length ? sceneList : el('p', {}, 'Add the opening scene to begin.'), add),
        story.scenes.length ? routeMap(story.scenes, story.startSceneId) : null),
      el('div', {}, panel('Publication', badge(story.published), el('p', {}, story.published ? 'Readers can play this edition. Editing returns it to draft.' : 'Set a start scene and connect every scene before publishing.'), story.published ? playButton(story.id) : publish),
        panel('Story details', save), folded('Delete this story', remove))));
}
