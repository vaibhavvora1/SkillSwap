import http from 'node:http';
import mongoose from 'mongoose';
import { io as createClient } from 'socket.io-client';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { attachSocketServer } from '../modules/chat/chat.socket.js';
import { clearTestDB, createVerifiedAgent, startTestDB, stopTestDB } from './testHelper.js';

let httpServer;
let ioServer;
let baseUrl;

beforeAll(async () => {
  app.set('testSkipRateLimit', true);
  await startTestDB();
  httpServer = http.createServer(app);
  ioServer = attachSocketServer(httpServer);
  app.set('io', ioServer);
  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => {
      const { port } = httpServer.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  ioServer?.close();
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await stopTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

function connectSocket({ cookie, origin = env.CLIENT_URL, auth, transports = ['websocket'] } = {}) {
  return createClient(baseUrl, {
    transports,
    reconnection: false,
    auth,
    extraHeaders: {
      ...(origin ? { Origin: origin } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
  });
}

describe('Socket.io Authentication & Room Authorization', () => {
  it('accepts authenticated HTTP polling and WebSocket upgrade transports', async () => {
    const user = await createVerifiedAgent({ name: 'Polling User', email: 'socket-poll@example.com' });
    const cookie = user.regRes.headers['set-cookie']
      .find((value) => value.startsWith('sa_access='))
      .split(';')[0];
    const client = connectSocket({ cookie, transports: ['polling', 'websocket'] });
    const connected = new Promise((resolve, reject) => {
      client.once('connect', resolve);
      client.once('connect_error', reject);
    });
    const upgraded = new Promise((resolve) => client.io.engine.once('upgrade', resolve));

    await connected;
    expect(client.connected).toBe(true);
    const transport = await Promise.race([
      upgraded,
      new Promise((resolve) => setTimeout(() => resolve(null), 5000)),
    ]);
    expect(transport?.name || client.io.engine.transport.name).toBe('websocket');
    client.close();
  });

  it('rejects a client without an HttpOnly access cookie (even if auth token is supplied)', async () => {
    const client = connectSocket({ auth: { token: 'fake-token' } });

    const err = await new Promise((resolve) => {
      client.on('connect_error', resolve);
    });
    expect(err.message).toBe('UNAUTHORIZED');
    client.close();
  });

  it('rejects a client with wrong Origin header', async () => {
    const userA = await createVerifiedAgent({ name: 'Alice', email: 'socka@example.com' });
    const cookie = userA.regRes.headers['set-cookie']
      .find((c) => c.startsWith('sa_access='))
      .split(';')[0];

    const client = connectSocket({ cookie, origin: 'https://evil.example.com' });
    const err = await new Promise((resolve) => {
      client.on('connect_error', resolve);
    });
    expect(err.message).toBe('ORIGIN_REJECTED');
    client.close();
  });

  it('blocks non-participants from joining a conversation and ignores spoofed senderId', async () => {
    const userA = await createVerifiedAgent({ name: 'Alice', email: 'sa@example.com' });
    const userB = await createVerifiedAgent({ name: 'Bob', email: 'sb@example.com' });
    const outsider = await createVerifiedAgent({ name: 'Outsider', email: 'sc@example.com' });

    const skillId = new mongoose.Types.ObjectId().toString();
    const sessionRes = await userA.agent
      .post('/api/sessions')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', userA.csrfToken)
      .send({
        teacherId: userB.user.id,
        skillId,
        startsAt: new Date(Date.now() + 86400000).toISOString(),
        durationMin: 60,
      });

    const convId = sessionRes.body.data.conversation._id;
    const cookieA = userA.regRes.headers['set-cookie']
      .find((c) => c.startsWith('sa_access='))
      .split(';')[0];
    const cookieOut = outsider.regRes.headers['set-cookie']
      .find((c) => c.startsWith('sa_access='))
      .split(';')[0];

    const clientA = connectSocket({ cookie: cookieA });
    const cookieB = userB.regRes.headers['set-cookie']
      .find((c) => c.startsWith('sa_access='))
      .split(';')[0];
    const clientB = connectSocket({ cookie: cookieB });
    const clientOut = connectSocket({ cookie: cookieOut });

    await Promise.all([
      new Promise((resolve) => clientA.on('connect', resolve)),
      new Promise((resolve) => clientB.on('connect', resolve)),
      new Promise((resolve) => clientOut.on('connect', resolve)),
    ]);

    // Outsider cannot join A<->B conversation
    const outAck = await new Promise((resolve) => {
      clientOut.emit('chat:join', { conversationId: convId }, resolve);
    });
    expect(outAck.ok).toBe(false);
    expect(outAck.code).toBe('NOT_FOUND');
    const outMessageAck = await new Promise((resolve) => {
      clientOut.emit('chat:message', { conversationId: convId, text: 'Not allowed' }, resolve);
    });
    expect(outMessageAck.ok).toBe(false);
    expect(outMessageAck.code).toBe('NOT_FOUND');

    // User A joins and sends message with spoofed senderId = outsider.user.id
    const aJoinAck = await new Promise((resolve) => {
      clientA.emit('chat:join', { conversationId: convId }, resolve);
    });
    expect(aJoinAck.ok).toBe(true);
    const presence = new Promise((resolve) => clientA.once('chat:presence', resolve));
    const bJoinAck = await new Promise((resolve) => {
      clientB.emit('chat:join', { conversationId: convId }, resolve);
    });
    expect(bJoinAck.ok).toBe(true);

    const typing = new Promise((resolve) => clientB.once('chat:typing', resolve));
    const typingAck = await new Promise((resolve) => {
      clientA.emit('chat:typing', { conversationId: convId, isTyping: true }, resolve);
    });
    expect(typingAck.ok).toBe(true);
    expect((await typing).userId).toBe(userA.user.id);
    expect(await presence).toMatchObject({ userId: userB.user.id, online: true });

    const msgAck = await new Promise((resolve) => {
      clientA.emit(
        'chat:message',
        { conversationId: convId, text: 'Real message', senderId: outsider.user.id },
        resolve,
      );
    });

    expect(msgAck.ok).toBe(true);
    expect(String(msgAck.message.senderId)).toBe(userA.user.id);
    expect(String(msgAck.message.senderId)).not.toBe(outsider.user.id);

    clientA.close();
    clientB.close();
    clientOut.close();
  });
});
