import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { WebSocketServer } from 'ws';
import { createWebchatClient } from '../dist/index.js';

async function until(check, what, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > deadline) assert.fail(`Timed out waiting: ${what}`);
    await sleep(5);
  }
}

function startAgent(port = 0, { silent = false, agentId = 'agent-1', reply = 'complete' } = {}) {
  const http = createServer();
  const wss = new WebSocketServer({ server: http });
  const agent = { sockets: new Set(), tokens: [], received: [], reply };
  wss.on('connection', (ws) => {
    agent.sockets.add(ws);
    ws.on('close', () => agent.sockets.delete(ws));
    if (silent) return;
    const emit = (name, data) => ws.send(`42${JSON.stringify([name, data])}`);
    ws.on('message', (raw) => {
      const packet = String(raw);
      if (packet.startsWith('40')) {
        const { token } = JSON.parse(packet.slice(2));
        agent.tokens.push(token);
        ws.send('40{"sid":"namespace"}');
        emit('session:ready', { protocolVersion: 1, sessionId: token.slice('token-'.length), agentId, agentName: '', provider: '', model: '', historyLength: agent.received.length });
      } else if (packet.startsWith('42')) {
        const [name, event] = JSON.parse(packet.slice(2));
        if (name !== 'chat:send') return;
        agent.received.push(event.text);
        const messageId = `reply-${event.id}`;
        emit('chat:started', { messageId, replyTo: event.id });
        emit('chat:delta', { messageId, text: 'Hel' });
        if (agent.reply === 'complete') emit('chat:complete', { messageId, replyTo: event.id, text: `Re: ${event.text}`, finishReason: 'stop' });
      }
    });
    ws.send('0{"sid":"engine","upgrades":[],"pingInterval":25000,"pingTimeout":20000,"maxPayload":1000000}');
  });
  agent.stop = () => new Promise((resolve) => {
    for (const ws of agent.sockets) ws.terminate();
    wss.close();
    http.close(resolve);
  });
  return new Promise((resolve) => {
    http.listen(port, '127.0.0.1', () => {
      agent.port = http.address().port;
      resolve(agent);
    });
  });
}

function clientFor(t, port, options = {}) {
  let minted = 0;
  const client = createWebchatClient({
    url: `http://127.0.0.1:${port}`,
    projectToken: 'wc_test',
    transport: 'websocket',
    tokenProvider: async ({ sessionId }) => {
      const id = sessionId ?? `session-${(minted += 1)}`;
      return { token: `token-${id}`, sessionId: id, agentId: 'agent-1' };
    },
    ...options,
  });
  t.after(() => client.destroy());
  return client;
}

test('two sends during a server restart use one socket and keep the session', async (t) => {
  let agent = await startAgent();
  t.after(() => agent.stop());
  const client = clientFor(t, agent.port);
  await client.send('before');
  const { sessionId } = client;

  const { port } = agent;
  await agent.stop();
  await until(() => client.status === 'reconnecting', 'the client sees the outage');
  const replies = Promise.all([client.send('one'), client.send('two')]);
  agent = await startAgent(port);

  assert.deepEqual((await replies).map((message) => message.text), ['Re: one', 'Re: two']);
  await sleep(2500);
  assert.equal(agent.sockets.size, 1);
  assert.deepEqual(agent.received, ['one', 'two']);
  assert.deepEqual(agent.tokens, [`token-${sessionId}`]);
  assert.equal(client.sessionId, sessionId);
  assert.deepEqual(client.messages.map((message) => message.text), ['before', 'Re: before', 'one', 'two', 'Re: one', 'Re: two']);

  client.disconnect();
  await until(() => agent.sockets.size === 0, 'no socket after disconnect()');
  assert.equal(client.status, 'disconnected');
});

test('without a send, the socket reconnects by itself and stays the only one', async (t) => {
  let agent = await startAgent();
  t.after(() => agent.stop());
  const client = clientFor(t, agent.port);
  await client.connect();
  const { port } = agent;
  await agent.stop();
  await until(() => client.status === 'reconnecting', 'the client sees the outage');
  agent = await startAgent(port);
  await until(() => client.status === 'connected', 'the client is back', 10_000);
  assert.equal((await client.send('hi')).text, 'Re: hi');
  assert.equal(agent.sockets.size, 1);
});

test('a reply in progress at the outage fails with disconnected', async (t) => {
  const agent = await startAgent(0, { reply: 'hang' });
  const client = clientFor(t, agent.port);
  const reply = client.send('hi');
  reply.catch(() => undefined);
  await until(() => client.messages.at(-1)?.text === 'Hel', 'the reply starts');
  await agent.stop();
  await assert.rejects(reply, { code: 'disconnected' });
  assert.equal(client.messages.at(-1).status, 'error');
  assert.equal(client.messages.at(-1).errorCode, 'disconnected');
});

test('disconnect() during the handshake closes the socket and ends connect()', async (t) => {
  const agent = await startAgent(0, { silent: true });
  t.after(() => agent.stop());
  const client = clientFor(t, agent.port);
  const attempt = client.connect();
  attempt.catch(() => undefined);
  await until(() => agent.sockets.size === 1, 'the socket opens');
  client.disconnect();
  await assert.rejects(attempt, { code: 'cancelled' });
  await until(() => agent.sockets.size === 0, 'the socket closes');
});

for (const transport of ['websocket', 'http']) {
  test(`disconnect() while the token is minted opens nothing (${transport})`, async (t) => {
    const agent = await startAgent();
    t.after(() => agent.stop());
    const mints = [];
    const client = clientFor(t, agent.port, {
      transport,
      tokenProvider: () => new Promise((resolve) => mints.push(resolve)),
    });
    const ready = [];
    client.on('ready', (event) => ready.push(event.sessionId));
    const first = client.connect();
    first.catch(() => undefined);
    await until(() => mints.length === 1, 'the first mint');
    client.newSession();
    const second = client.connect();
    await until(() => mints.length === 2, 'the second mint');
    mints[1]({ token: 'token-new', sessionId: 'new', agentId: 'agent-1' });
    await second;
    mints[0]({ token: 'token-old', sessionId: 'old', agentId: 'agent-1' });
    await assert.rejects(first, { code: 'cancelled' });
    await sleep(100);
    assert.deepEqual(ready, ['new']);
    assert.equal(client.sessionId, 'new');
    assert.equal(client.status, 'connected');
    assert.deepEqual(agent.tokens, transport === 'http' ? [] : ['token-new']);
    client.disconnect();
    await until(() => agent.sockets.size === 0, 'no socket after disconnect()');
    assert.equal(client.sessionId, 'new');
  });
}

test('a different agent still ends connect() with agent_mismatch', async (t) => {
  const agent = await startAgent(0, { agentId: 'agent-2' });
  t.after(() => agent.stop());
  const client = clientFor(t, agent.port);
  await assert.rejects(client.connect(), { code: 'agent_mismatch' });
  await until(() => agent.sockets.size === 0, 'the socket closes');
});

test('an HTTP reply cut by disconnect() fails once and later events are ignored', async (t) => {
  const encoder = new TextEncoder();
  const client = clientFor(t, 9, {
    transport: 'http',
    fetch: async (_url, { signal }) => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('event: started\ndata: {"messageId":"r1","replyTo":"x"}\n\n'));
        signal.addEventListener('abort', () => controller.error(new Error('aborted')));
      },
    })),
  });
  const errors = [];
  client.on('error', (error) => errors.push(error.code));
  const reply = client.send('hi');
  reply.catch(() => undefined);
  await until(() => client.messages.length === 2, 'the reply starts');
  client.disconnect();
  await assert.rejects(reply, { code: 'disconnected' });
  await sleep(50);
  assert.deepEqual(errors, []);
});
