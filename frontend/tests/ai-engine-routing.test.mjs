import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {createAgent} from '../server/agent.mjs';
import {createSupportHandler} from '../server/http.mjs';

test('site assistant goes through ai-engine sync endpoint and passes web provider', async () => {
  const received = [];
  const engine = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    received.push({url: req.url, method: req.method, body: JSON.parse(body)});
    res.writeHead(200, {'Content-Type': 'application/json'});
    res.end(JSON.stringify({text: 'ИИ-ответ из ai-engine про уход за американским булли.'}));
  });
  engine.listen(0, '127.0.0.1');
  await once(engine, 'listening');
  const engineBase = `http://127.0.0.1:${engine.address().port}`;
  try {
    const agent = createAgent({enabled: true, engineBase, engineTimeoutMs: 5000});
    const reply = await agent.reply({message: 'Сколько стоит уход за американским булли 18 кг?', session: 'thread-1', userId: 42});
    assert.equal(reply.mode, 'ai');
    assert.equal(reply.provider, 'ai-engine');
    assert.match(reply.answer, /ai-engine/);
    assert.equal(received.length, 1);
    assert.equal(received[0].url, '/api/v0.0.1/chat/message');
    assert.equal(received[0].method, 'POST');
    assert.equal(received[0].body.provider, 'web');
    assert.equal(received[0].body.user_id, 42);
    assert.equal(received[0].body.external_id, '42');
    assert.equal(received[0].body.channel, 'thread-1');
    assert.equal(Number.isNaN(Date.parse(received[0].body.received_at)), false);
    assert.match(received[0].body.received_at, /^\d{4}-\d{2}-\d{2}T.*Z$/);
    assert.ok(received[0].body.message_id);
    assert.equal(agent.status().provider, 'ai-engine');
  } finally {
    engine.closeAllConnections();
    await new Promise(resolve => engine.close(resolve));
  }
});

test('anonymous site visitor is sent as guest user_id=0 with session as external id', async () => {
  const received = [];
  const engine = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    received.push(JSON.parse(body));
    res.writeHead(200, {'Content-Type': 'application/json'});
    res.end(JSON.stringify({text: 'Ответ помощника.'}));
  });
  engine.listen(0, '127.0.0.1');
  await once(engine, 'listening');
  const engineBase = `http://127.0.0.1:${engine.address().port}`;
  try {
    const agent = createAgent({enabled: true, engineBase, engineTimeoutMs: 5000});
    await agent.reply({message: 'Цена для мальтипу', session: 'guest-thread'});
    assert.equal(received[0].user_id, 0);
    assert.equal(received[0].external_id, 'guest-thread');
    assert.equal(received[0].provider, 'web');
    assert.match(received[0].received_at, /^\d{4}-\d{2}-\d{2}T.*Z$/);
  } finally {
    engine.closeAllConnections();
    await new Promise(resolve => engine.close(resolve));
  }
});

test('engine failure falls back to the built-in reference answer', async () => {
  const engine = http.createServer((req, res) => { res.writeHead(503); res.end('down'); });
  engine.listen(0, '127.0.0.1');
  await once(engine, 'listening');
  const engineBase = `http://127.0.0.1:${engine.address().port}`;
  try {
    const agent = createAgent({enabled: true, engineBase, engineTimeoutMs: 5000});
    const reply = await agent.reply({message: 'Цена для мальтипу', session: 'thread-2'});
    assert.equal(reply.mode, 'reference');
    assert.match(reply.notice, /недоступен|перегружен/);
    assert.match(reply.answer, /4 200/);
  } finally {
    engine.closeAllConnections();
    await new Promise(resolve => engine.close(resolve));
  }
});

test('CORE_API_URL must be the full API base including /api/v0.0.1', () => {
  assert.throws(() => createSupportHandler(createAgent(), {coreBase: 'http://127.0.0.1:30010'}), /api\/v0\.0\.1/);
  assert.doesNotThrow(() => createSupportHandler(createAgent(), {coreBase: 'http://127.0.0.1:30010/api/v0.0.1'}));
  assert.doesNotThrow(() => createSupportHandler(createAgent(), {coreBase: 'http://127.0.0.1:30010/api/v0.0.1/'}));
});
