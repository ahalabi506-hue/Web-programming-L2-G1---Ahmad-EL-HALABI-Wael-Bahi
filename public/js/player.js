import { action, after, api, back, btn, el, heading } from './ui.js';
import { playButton } from './library.js';

export async function player(playId) {
  const route = '/plays/' + playId;
  const play = await api(route);
  const scene = play.currentScene;
  // One form disables all choices during the request. The server independently checks legality.
  const choiceMenu = el('div', { class: 'choices' });
  const chosen = el('input', { type: 'hidden', name: 'choiceId' });
  for (const c of scene.outgoing) {
    const option = btn(c.label, 'choice', { onclick: () => { chosen.value = c.id; } });
    option.append(el('span', { 'aria-hidden': 'true' }, '→'));
    choiceMenu.append(option);
  }
  const move = action([chosen, choiceMenu], async (data, here) => {
    await api(route + '/choices', 'POST', { choiceId: Number(data.choiceId) });
    after(here, route, 'Choice accepted.');
  }, 'Turning the page…');
  return el('article', { class: 'reader' }, back('Story library', '/library'),
    el('div', { class: 'reader-top' }, el('span', { class: 'eyebrow' }, play.story.title)),
    heading(scene.title), el('div', { class: 'prose' }, scene.body.split(/\n\s*\n/).map(p => el('p', {}, p))),
    !play.story.published ? el('p', { class: 'error' }, 'Play is paused while the author edits this story. Reload after publication.') :
      scene.isEnding ? el('div', { class: 'ending' }, el('h2', {}, 'The end'), playButton(play.storyId, 'Play again')) : move);
}
