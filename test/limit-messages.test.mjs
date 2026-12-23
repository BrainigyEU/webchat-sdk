import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createWebchatClient } from '../dist/client.js';
import { limitMessage } from '../dist/limit-messages.js';

const servers = [];
after(() => {
  for (const server of servers) server.close();
});

test('every language has its own line for the demo and the preview limit', () => {
  const english = [limitMessage('quota_exceeded', 'en', 'demo'), limitMessage('quota_exceeded', 'en', 'preview')];
  assert.match(english[0], /Claim this agent/);
  assert.match(english[1], /monthly limit/);
  for (const language of ['de', 'ro', 'fr', 'es', 'it']) {
    const lines = [limitMessage('quota_exceeded', language, 'demo'), limitMessage('session_quota_exceeded', language, 'preview')];
    assert.ok(lines.every((line) => line && !english.includes(line)), language);
  }
  assert.equal(limitMessage('quota_exceeded', 'pl', 'demo'), english[0]);
});

test('without a known limit the line is the one for visitors', () => {
  assert.match(limitMessage('quota_exceeded', 'en'), /can't answer more questions/);
  assert.match(limitMessage('quota_exceeded', 'en', 'something-new'), /can't answer more questions/);
});

test('the limit of a refused question lands on its message', async () => {
  const server = createServer((request, response) => {
    if (request.url === '/chat/stream') {
      response.writeHead(200, { 'content-type': 'text/event-stream' });
      response.write('event: started\ndata: {"messageId":"m1","replyTo":"r1"}\n\n');
      response.end('event: error\ndata: {"messageId":"m1","code":"quota_exceeded","limit":"demo","message":"Used up."}\n\n');
      return;
    }
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end('{}');
  });
  servers.push(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const client = createWebchatClient({
    url: `http://127.0.0.1:${server.address().port}`,
    projectToken: 'wc_test',
    transport: 'http',
    tokenProvider: async () => ({ token: 't', sessionId: 's1', agentId: 'a1', protocolVersion: 1 }),
  });
  await assert.rejects(client.send('Hi'), (error) => error.code === 'quota_exceeded');
  const failed = client.messages.find((message) => message.status === 'error');
  assert.deepEqual([failed.errorCode, failed.errorLimit], ['quota_exceeded', 'demo']);
});
