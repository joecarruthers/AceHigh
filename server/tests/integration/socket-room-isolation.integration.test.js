const { io: createClient } = require('socket.io-client');
const { createIntegrationEnv } = require('./setup');

jest.setTimeout(60000);

function waitForConnect(socket) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Socket connect timeout')), 5000);
    socket.on('connect', () => {
      clearTimeout(timer);
      resolve();
    });
    socket.on('connect_error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('Socket Room Isolation Integration', () => {
  let env;

  beforeAll(async () => {
    env = await createIntegrationEnv();
  });

  afterAll(async () => {
    await env.cleanup();
  });

  beforeEach(async () => {
    await env.clearDb();
  });

  test('player-joined for Lobby A is not broadcast to Lobby B clients', async () => {
    const socketOptions = {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    };

    const listenerA = createClient(env.baseUrl, socketOptions);
    const listenerB = createClient(env.baseUrl, socketOptions);
    const actor = createClient(env.baseUrl, socketOptions);

    await Promise.all([
      waitForConnect(listenerA),
      waitForConnect(listenerB),
      waitForConnect(actor),
    ]);

    listenerA.emit('join-lobby', 'LobbyA', 'listenerA');
    listenerB.emit('join-lobby', 'LobbyB', 'listenerB');

    let lobbyAEvents = 0;
    let lobbyBEvents = 0;

    listenerA.on('player-joined', (payload) => {
      if (payload.playerId === 'actorA') {
        lobbyAEvents += 1;
      }
    });

    listenerB.on('player-joined', (payload) => {
      if (payload.playerId === 'actorA') {
        lobbyBEvents += 1;
      }
    });

    actor.emit('join-lobby', 'LobbyA', 'actorA');
    await delay(300);

    expect(lobbyAEvents).toBeGreaterThanOrEqual(1);
    expect(lobbyBEvents).toBe(0);

    listenerA.close();
    listenerB.close();
    actor.close();
  });
});
