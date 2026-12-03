import { a, el, errorBox } from './ui.js';
import { library } from './library.js';
import { storyEditor } from './story.js';
import { sceneEditor } from './scene.js';
import { player } from './player.js';

const main = document.querySelector('#main');
let revision = 0;
async function render() {
  const ticket = ++revision;
  const url = new URL((location.hash.slice(1) || '/library'), location.origin);
  const match = url.pathname.match(/^\/(stories|scenes|plays)\/([1-9]\d*)$/);
  main.setAttribute('aria-busy', 'true');
  main.replaceChildren(el('p', { role: 'status', class: 'loading' }, 'Loading…'));
  try {
    let view;
    if (url.pathname === '/library') view = await library(url.searchParams);
    else if (match) view = await ({ stories: storyEditor, scenes: sceneEditor, plays: player }[match[1]])(Number(match[2]));
    else throw new Error('This page does not exist.');
    if (ticket !== revision) return;
    main.replaceChildren(view);
    document.title = (main.querySelector('h1')?.textContent ?? 'Story library') + ' · Switchyard';
    main.querySelector('h1')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } catch (error) {
    if (ticket !== revision) return;
    const message = errorBox(error);
    main.replaceChildren(message, el('div', { class: 'buttons' },
      el('button', { type: 'button', class: 'secondary', onclick: render }, 'Retry'), a('Story library', '/library', 'secondary')));
    message.focus();
  } finally { if (ticket === revision) main.removeAttribute('aria-busy'); }
}
document.querySelector('#skip').addEventListener('click', event => { event.preventDefault(); main.focus(); });
window.addEventListener('hashchange', render);
render();
