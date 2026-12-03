import { a, action, after, api, area, badge, btn, el, field, go, heading, select, textBox } from './ui.js';

export function playButton(storyId, label = 'Play story →') {
  return action(btn(label), async (_, here) => {
    const play = await api('/plays', 'POST', { storyId });
    after(here, '/plays/' + play.id, 'Playthrough started.');
  }, 'Opening story…');
}

export async function library(query) {
  const page = query.get('page') ?? '1';
  const filter = query.get('published') ?? '';
  const search = query.get('q') ?? '';
  const params = new URLSearchParams({ page, perPage: '8', q: search });
  if (filter) params.set('published', filter);
  const data = await api('/stories?' + params);
  const dialog = el('dialog', { 'aria-labelledby': 'new-title' });
  const create = action([
    field('Story title', textBox('title', '', true)), field('Summary', area('summary', '', 800, 3)),
    el('div', { class: 'buttons' }, btn('Create story'), btn('Cancel', 'secondary', { type: 'button', onclick: () => dialog.close() }))
  ], async (values, here) => {
    const s = await api('/stories', 'POST', values);
    after(here, '/stories/' + s.id, 'Story created.');
  }, 'Creating story…');
  dialog.append(el('h2', { id: 'new-title' }, 'New story'), create);
  const top = el('div', { class: 'between' }, heading('Story library'), btn('+ New story', 'primary', { type: 'button', onclick: () => dialog.showModal() }));
  const searchInput = textBox('q', search, false, 200);
  searchInput.type = 'search'; searchInput.placeholder = 'Title or summary';
  const filters = action([
    field('Search stories', searchInput),
    field('Publication', select('published', [['', 'All stories'], ['true', 'Published'], ['false', 'Drafts']], filter)),
    btn('Apply', 'secondary')
  ], async values => {
    const next = new URLSearchParams();
    if (values.q) next.set('q', values.q);
    if (values.published) next.set('published', values.published);
    go('/library' + (next.size ? '?' + next : ''));
  }, 'Searching…');
  filters.classList.add('filters');
  const cards = data.items.map(story => {
    const count = story._count.scenes;
    return el('article', { class: 'story-card' },
      el('div', { class: 'cover cover-' + (story.id % 3), 'aria-hidden': 'true' }),
      el('div', { class: 'card-copy' },
        el('div', { class: 'meta' }, badge(story.published), el('span', {}, count + (count === 1 ? ' scene' : ' scenes'))),
        el('h2', {}, a(story.title, '/stories/' + story.id)),
        story.summary ? el('p', { class: 'summary' }, story.summary) : null,
        el('div', { class: 'buttons' }, story.published ? playButton(story.id) : null, a('Edit story', '/stories/' + story.id, 'secondary'))));
  });
  const pageLink = (n, label) => { const p = new URLSearchParams(query); p.set('page', n); return a(label, '/library?' + p, 'secondary'); };
  return el('div', {}, dialog, top, filters, el('div', { class: 'results' }, data.total + (data.total === 1 ? ' story' : ' stories')),
    ...cards, !cards.length ? el('p', { class: 'panel' }, 'No stories on this page. ', a('View all stories', '/library')) : null,
    el('nav', { class: 'buttons', 'aria-label': 'Pagination' },
      data.page > 1 ? pageLink(data.page - 1, '← Previous') : null,
      data.page * data.perPage < data.total ? pageLink(data.page + 1, 'Next →') : null));
}
