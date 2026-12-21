/**
 * The text launcher, with and without an icon on the left of the text. Runs
 * the built widget (dist/) in happy-dom:
 *
 *   npm test
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

const window = new Window({ url: 'https://customer.example/' });
// The widget reads browser globals (document, Node, DOMParser, ...) at call time.
for (const key of Object.getOwnPropertyNames(window)) {
  if (key in globalThis) continue;
  try {
    globalThis[key] = window[key];
  } catch {
    // Read-only on this Node; the widget does not need it.
  }
}
globalThis.window = window;
globalThis.document = window.document;
// Node has its own (file-backed) storage globals; the widget gets the page's.
for (const key of ['localStorage', 'sessionStorage']) {
  Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true });
}

const { initWebchat } = await import('../dist/widget.js');

const widgets = [];
after(async () => {
  for (const widget of widgets) widget.destroy();
  await window.happyDOM.abort();
  await window.happyDOM.close();
});

/** Mounts a widget with only local settings and returns its shadow root. */
function mount(settings) {
  const widget = initWebchat({
    url: 'http://127.0.0.1:9',
    projectToken: 'wc_test',
    fetchConfig: false,
    settings,
  });
  widgets.push(widget);
  const host = document.querySelectorAll('[data-webchat]');
  return host[host.length - 1].shadowRoot;
}

const launcherOf = (settings) => mount(settings).querySelector('.launcher');

test('text without launcherTextIcon shows the text alone', () => {
  const button = launcherOf({ launcherText: 'Ask AI' });
  assert.equal(button.dataset.text, 'true');
  assert.equal(button.dataset.icon, 'false');
  assert.equal(button.querySelector('svg'), null);
  assert.equal(button.textContent, 'Ask AI');
});

test('launcherTextIcon puts the glyph before the text', () => {
  const button = launcherOf({ launcherText: 'Ask AI', launcherTextIcon: 'spark' });
  assert.equal(button.dataset.text, 'true');
  assert.equal(button.dataset.icon, 'true');
  assert.equal(button.children.length, 2);
  assert.equal(button.children[0].tagName.toLowerCase(), 'svg');
  assert.equal(button.children[1].textContent, 'Ask AI');
});

test('an unknown launcherTextIcon falls back to the bubble glyph', () => {
  const button = launcherOf({ launcherText: 'Chat', launcherTextIcon: 'nope' });
  assert.equal(button.dataset.icon, 'true');
  assert.ok(button.querySelector('svg'));
});

test('launcherTextIcon does nothing when an icon or an image wins over the text', () => {
  const glyph = launcherOf({ launcherText: 'Ask AI', launcherIcon: 'plane', launcherTextIcon: 'spark' });
  assert.equal(glyph.dataset.text, 'false');
  assert.equal(glyph.dataset.icon, 'false');
  assert.equal(glyph.textContent, '');
  const image = launcherOf({ launcherText: 'Ask AI', launcherIconUrl: 'https://cdn.example/x.png', launcherTextIcon: 'spark' });
  assert.equal(image.dataset.icon, 'false');
  assert.ok(image.querySelector('img'));
});
