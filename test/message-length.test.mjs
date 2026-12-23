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

const refusal = { error: 'A message can have at most 4000 characters.', code: 'invalid_message' };
const widgets = [];
after(async () => {
  for (const widget of widgets) widget.destroy();
  await window.happyDOM.abort();
  await window.happyDOM.close();
});

function mount(language) {
  const widget = initWebchat({
    url: 'http://127.0.0.1:9',
    projectToken: 'wc_test',
    fetchConfig: false,
    transport: 'http',
    settings: { language },
    tokenProvider: async () => ({ token: 'token', sessionId: 's-1' }),
    fetch: async (url, init) => {
      assert.match(String(url), /\/chat\/stream$/);
      const { id, message } = JSON.parse(init.body);
      if (message.length > 4000) return Response.json(refusal, { status: 400 });
      const frames = [
        ['started', { messageId: `r-${id}`, replyTo: id }],
        ['done', { messageId: `r-${id}`, replyTo: id, text: 'Fine.', finishReason: 'stop' }],
      ];
      return new Response(frames.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join(''));
    },
  });
  widgets.push(widget);
  const hosts = document.querySelectorAll('[data-webchat]');
  return { widget, root: hosts[hosts.length - 1].shadowRoot };
}

test('the input stops at 4,000 characters', () => {
  assert.equal(mount('en').root.querySelector('.composer input').maxLength, 4000);
});

for (const [language, line] of [['en', /too long.*4,000 characters/], ['de', /zu lang.*4\.000 Zeichen/]]) {
  test(`a longer send() rejects, tells the visitor why (${language}), and the next one works`, async () => {
    const { widget, root } = mount(language);
    await assert.rejects(widget.client.send('x'.repeat(4001)), { code: 'invalid_message', message: refusal.error });
    assert.match(root.textContent, line);
    const reply = await widget.client.send('x'.repeat(4000));
    assert.equal(reply.text, 'Fine.');
  });
}
