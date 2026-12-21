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

const { renderHtml } = await import('../dist/html.js');
const { initWebchat } = await import('../dist/widget.js');

const widgets = [];
after(async () => {
  for (const widget of widgets) widget.destroy();
  await window.happyDOM.abort();
  await window.happyDOM.close();
});

function html(text) {
  const div = document.createElement('div');
  div.append(renderHtml(text));
  return div;
}

function greetingBubbles(settings) {
  const widget = initWebchat({ url: 'http://127.0.0.1:9', projectToken: 'wc_test', fetchConfig: false, settings });
  widgets.push(widget);
  const hosts = document.querySelectorAll('[data-webchat]');
  const root = hosts[hosts.length - 1].shadowRoot;
  return root.querySelectorAll('.msg[data-role="assistant"] .bubble');
}

test('html keeps lists, emphasis, tables and safe links', () => {
  const div = html('<p>Hi <b>there</b></p><ul><li>One</li><li><a href="https://example.com">Two</a></li></ul><table><tr><td colspan="2">x</td></tr></table>');
  assert.equal(div.querySelector('p > b')?.textContent, 'there');
  assert.equal(div.querySelectorAll('ul > li').length, 2);
  const link = div.querySelector('a');
  assert.equal(link.getAttribute('href'), 'https://example.com');
  assert.equal(link.getAttribute('target'), '_blank');
  assert.equal(div.querySelector('td').getAttribute('colspan'), '2');
});

test('html drops scripts, handlers, styles and unsafe links', () => {
  const div = html('<p onclick="alert(1)" style="color:red">ok</p><script>alert(1)</script><a href="javascript:alert(1)">bad</a><img src="x" onerror="alert(1)"><iframe src="https://evil.example"></iframe>');
  assert.equal(div.querySelector('p').getAttribute('onclick'), null);
  assert.equal(div.querySelector('p').getAttribute('style'), null);
  assert.equal(div.querySelectorAll('script, iframe, img').length, 0);
  assert.equal(div.querySelectorAll('a').length, 0);
  assert.equal(div.textContent, 'okbad');
});

test('html keeps https images without their handlers', () => {
  const img = html('<img src="https://cdn.example/a.png" alt="A" onload="alert(1)">').querySelector('img');
  assert.equal(img.getAttribute('src'), 'https://cdn.example/a.png');
  assert.equal(img.getAttribute('alt'), 'A');
  assert.equal(img.getAttribute('onload'), null);
});

test('messageFormat html renders agent text as HTML', () => {
  const bubbles = greetingBubbles({ messageFormat: 'html', greetings: ['<b>Hello</b> **world**'] });
  const bubble = bubbles[0];
  assert.equal(bubble.dataset.format, 'html');
  assert.equal(bubble.querySelector('b')?.textContent, 'Hello');
  assert.equal(bubble.textContent, 'Hello **world**');
});

test('messageFormat raw shows the text as written', () => {
  const bubbles = greetingBubbles({ messageFormat: 'raw', greetings: ['<b>Hello</b> **world**'] });
  const bubble = bubbles[0];
  assert.equal(bubble.dataset.format, 'raw');
  assert.equal(bubble.classList.contains('md'), false);
  assert.equal(bubble.children.length, 0);
  assert.equal(bubble.textContent, '<b>Hello</b> **world**');
});

test('markdown stays the default', () => {
  const bubbles = greetingBubbles({ greetings: ['**Hello**'] });
  const bubble = bubbles[0];
  assert.equal(bubble.dataset.format, 'markdown');
  assert.equal(bubble.querySelector('strong')?.textContent, 'Hello');
});
