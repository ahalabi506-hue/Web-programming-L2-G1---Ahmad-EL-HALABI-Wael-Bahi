export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'value') node.value = value;
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  node.append(...children.flat().filter(child => child != null));
  return node;
}

export const a = (text, route, className = '') => el('a', { href: '#' + route, class: className }, text);
export const btn = (label, className = 'primary', attrs = {}) => el('button', { type: 'submit', class: className, ...attrs }, label);
let fieldNumber = 0;
export function field(label, input) {
  input.id = 'field-' + ++fieldNumber;
  return el('div', { class: 'field' }, el('label', { for: input.id }, label), input);
}
export const heading = (title, crumb) => el('div', { class: 'heading' }, crumb, el('h1', { tabindex: '-1' }, title));
export const badge = value => el('span', { class: 'badge ' + (value ? 'live' : '') }, value ? 'Published' : 'Draft');
export const textBox = (name, value = '', required = false, max = 120) => el('input', { name, value, required, maxlength: max });
export const area = (name, value, max, rows) => el('textarea', { name, maxlength: max, rows }, value);
export function select(name, options, value) {
  const menu = el('select', { name }, options.map(([key, label]) => el('option', { value: key }, label)));
  menu.value = String(value ?? '');
  return menu;
}

export async function api(path, method = 'GET', body) {
  const response = await fetch('/api' + path, { method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (response.status === 204 && response.ok) return null;
  let result;
  try { result = await response.json(); } catch { throw new Error('The server returned an unreadable response.'); }
  if (!response.ok) {
    const error = new Error(result.error ?? 'The request failed.');
    error.details = result.details;
    error.status = response.status;
    throw error;
  }
  return result;
}

export function errorBox(error) {
  const box = el('div', { class: 'error', role: 'alert', tabindex: '-1' },
    el('strong', {}, error.message === 'Failed to fetch' ? 'Cannot reach the server. Check your connection and retry.' : error.message));
  const d = error.details;
  if (d?.missingStart) box.append(el('p', {}, 'Select a start scene in Story details.'));
  for (const [key, label] of [['unreachable', 'Unreachable'], ['deadEnds', 'Dead ends']]) {
    if (d?.[key]?.length) box.append(el('p', {}, label), el('ul', {}, d[key].map(s => el('li', {}, s.title + ' (#' + s.id + ')'))));
  }
  return box;
}

export function action(content, submit, pending = 'Saving…') {
  const output = el('div', { class: 'feedback', 'aria-live': 'polite' });
  const group = el('fieldset', {}, content);
  const form = el('form', { class: 'action' }, group, output);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (group.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    group.disabled = true;
    output.textContent = pending;
    const origin = location.hash;
    try {
      await submit(data, () => form.isConnected && origin === location.hash);
      if (form.isConnected) output.textContent = '';
    } catch (error) {
      const box = errorBox(error);
      output.replaceChildren(box);
      box.focus();
    } finally { group.disabled = false; }
  });
  return form;
}

export const status = text => { document.querySelector('#status').textContent = text; };
export function go(route) {
  if (location.hash === '#' + route) window.dispatchEvent(new Event('hashchange'));
  else location.hash = route;
}

export function panel(title, ...children) {
  return el('section', { class: 'panel' }, el('h2', {}, title), ...children);
}

export function folded(label, ...children) {
  return el('details', { class: 'fold' }, el('summary', {}, label), ...children);
}

export const back = (label, route) => a('← ' + label, route, 'back');
export function after(stillHere, route, message) {
  if (stillHere()) { go(route); status(message); }
}
