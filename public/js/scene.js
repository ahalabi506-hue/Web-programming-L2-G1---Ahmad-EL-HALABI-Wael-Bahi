import { action, after, api, area, back, btn, el, field, folded, heading, panel, select, textBox } from './ui.js';

export async function sceneEditor(sceneId) {
  const route = '/scenes/' + sceneId;
  const scene = await api(route);
  const story = await api('/stories/' + scene.storyId);
  const storyRoute = '/stories/' + story.id;
  const targets = story.scenes.map(s => [s.id, s.title]);
  const names = new Map(targets);
  const save = action([field('Scene title', textBox('title', scene.title, true)), field('Scene text', area('body', scene.body, 20000, 7)),
    el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'isEnding', checked: scene.isEnding }), 'This scene is an ending'),
    btn('Save scene')], async (data, here) => {
    await api(route, 'PATCH', { ...data, isEnding: data.isEnding === 'on' }); after(here, route, 'Scene saved.');
  });

  function choiceForm(choice) {
    const path = choice ? '/choices/' + choice.id : route + '/choices';
    return action([field('Choice text', textBox('label', choice?.label ?? '', true, 160)),
      field('Destination', select('toSceneId', [['', 'Choose a scene'], ...targets], choice?.toSceneId)),
      btn(choice ? 'Save choice' : 'Add choice', 'secondary')], async (data, here) => {
      if (!data.toSceneId) throw new Error('Choose a destination scene.');
      await api(path, choice ? 'PATCH' : 'POST', { ...data, toSceneId: Number(data.toSceneId) });
      after(here, route, 'Choice saved.');
    });
  }
  const outgoing = scene.outgoing.map(c => folded(c.label + ' → ' + names.get(c.toSceneId), choiceForm(c),
    action(btn('Delete choice', 'danger'), async (_, here) => {
      if (!confirm('Delete this choice?')) return;
      await api('/choices/' + c.id, 'DELETE'); after(here, route, 'Choice deleted.');
    })));
  const remove = action(btn('Delete scene', 'danger'), async (_, here) => {
    if (!confirm('Delete this scene, all choices touching it and playthroughs currently here?')) return;
    await api(route, 'DELETE'); after(here, storyRoute, 'Scene deleted.');
  });
  return el('div', {}, heading(scene.title, back(story.title, storyRoute)),
    el('div', { class: 'edit-layout' }, panel('Scene editor', save),
      el('div', {}, panel('Outgoing choices', ...outgoing, scene.isEnding ? el('p', {}, 'The playthrough finishes here.') : choiceForm()),
        folded('Delete this scene', remove))));
}
