/**
 * Markdown in agent-side bubbles: replies, greetings and error notices. The
 * visitor's own text stays literal. Runs the built SDK (dist/) in happy-dom:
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
for (const key of ['localStorage', 'sessionStorage']) {
  Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true });
}

const { renderMarkdown } = await import('../dist/markdown.js');
const { initWebchat } = await import('../dist/widget.js');

const widgets = [];
after(async () => {
  for (const widget of widgets) widget.destroy();
  await window.happyDOM.abort();
  await window.happyDOM.close();
});

/** Renders Markdown into a detached div. */
function md(text) {
  const div = document.createElement('div');
  div.append(renderMarkdown(text));
  return div;
}

test('a tel: link becomes a link, with no new tab', () => {
  const div = md('* [Sună la recepție: 0771 383 230](tel:+40771383230)');
  const a = div.querySelector('ul > li > a');
  assert.ok(a, 'the list item holds a link');
  assert.equal(a.getAttribute('href'), 'tel:+40771383230');
  assert.equal(a.textContent, 'Sună la recepție: 0771 383 230');
  assert.equal(a.getAttribute('target'), null);
  assert.doesNotMatch(div.textContent, /\]\(/, 'no Markdown source is left on screen');
});

test('a mailto: link opens no new tab; an https link does', () => {
  const mail = md('[Email us](mailto:hello@example.com)').querySelector('a');
  assert.equal(mail.getAttribute('target'), null);
  const web = md('[WhatsApp](https://wa.me/40771383230)').querySelector('a');
  assert.equal(web.getAttribute('target'), '_blank');
  assert.equal(web.getAttribute('rel'), 'noopener noreferrer');
});

test('a javascript: link stays as text', () => {
  const div = md('[click](javascript:alert(1))');
  assert.equal(div.querySelectorAll('a').length, 0);
});

test('greetings are Markdown', () => {
  const widget = initWebchat({
    url: 'http://127.0.0.1:9',
    projectToken: 'wc_test',
    fetchConfig: false,
    settings: { greetings: ['**Hello!** Call [reception](tel:+40771383230).', 'Plain line'] },
  });
  widgets.push(widget);
  const hosts = document.querySelectorAll('[data-webchat]');
  const root = hosts[hosts.length - 1].shadowRoot;
  const bubbles = root.querySelectorAll('.msg[data-role="assistant"] .bubble');
  assert.equal(bubbles.length, 2);
  assert.ok(bubbles[0].classList.contains('md'));
  assert.equal(bubbles[0].querySelector('strong')?.textContent, 'Hello!');
  assert.equal(bubbles[0].querySelector('a')?.getAttribute('href'), 'tel:+40771383230');
  assert.equal(bubbles[0].textContent, 'Hello! Call reception.');
  assert.equal(bubbles[1].textContent, 'Plain line');
});
