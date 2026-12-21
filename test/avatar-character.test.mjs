import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

const window = new Window({ url: 'https://customer.example/' });
for (const key of Object.getOwnPropertyNames(window)) {
  if (key in globalThis) continue;
  try {
    globalThis[key] = window[key];
  } catch {}
}
globalThis.window = window;
globalThis.document = window.document;
for (const key of ['localStorage', 'sessionStorage']) {
  Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true });
}

const { initWebchat } = await import('../dist/widget.js');
const { avatarSvg } = await import('../dist/avatars.js');

const widgets = [];
after(async () => {
  for (const widget of widgets) widget.destroy();
  await window.happyDOM.abort();
  await window.happyDOM.close();
});

function mount(settings) {
  const widget = initWebchat({ url: 'http://127.0.0.1:9', projectToken: 'wc_test', fetchConfig: false, settings });
  widgets.push(widget);
  const host = document.querySelectorAll('[data-webchat]');
  return { widget, shadow: host[host.length - 1].shadowRoot };
}

test('avatarSvg paints the body in the main colour', () => {
  const svg = avatarSvg('sprout', '#6b5ce0');
  assert.match(svg, /^<svg /);
  assert.match(svg, /stop-color="#6b5ce0"/);
});

test('every character gets its own gradient ids', () => {
  const first = /id="(wcav\d+)-body"/.exec(avatarSvg('drop', '#112233'))[1];
  const second = /id="(wcav\d+)-body"/.exec(avatarSvg('drop', '#112233'))[1];
  assert.notEqual(first, second);
});

test('a character wins over avatarUrl in the header and on the launcher', () => {
  const { shadow } = mount({ avatarCharacter: 'sunny', avatarUrl: 'https://cdn.example/a.png', launcherIcon: '', colors: { launcher: '#22a06b' } });
  const header = shadow.querySelector('.header .avatar');
  assert.ok(header.classList.contains('character'));
  assert.ok(header.querySelector('svg'));
  assert.equal(header.querySelector('img'), null);
  assert.match(header.innerHTML, /#22a06b/);
  const launcher = shadow.querySelector('.launcher');
  assert.equal(launcher.dataset.character, 'true');
  assert.ok(launcher.querySelector('svg'));
});

test('a launcher glyph still wins over the character', () => {
  const { shadow } = mount({ avatarCharacter: 'drop', launcherIcon: 'plane' });
  assert.equal(shadow.querySelector('.launcher').dataset.character, 'false');
});

test('an unknown character falls back to avatarUrl', () => {
  const { shadow } = mount({ avatarCharacter: 'robot', avatarUrl: 'https://cdn.example/a.png' });
  const header = shadow.querySelector('.header .avatar');
  assert.ok(header.querySelector('img'));
  assert.equal(header.classList.contains('character'), false);
});

