const { io: createClient } = require('socket.io-client');
const Game = require('../../models/Game');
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

function waitForMatchingGameStateUpdate(socket, gameId) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('game-state-update', handler);
      reject(new Error('Did not receive game-state-update in time'));
    }, 5000);

    const handler = (payload) => {
      if (String(payload._id) === String(gameId)) {
        clearTimeout(timer);
        socket.off('game-state-update', handler);
        resolve(payload);
      }
    };

    socket.on('game-state-update', handler);
  });
}

describe('State Synchronization Integration', () => {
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

  async function registerAndLogin(username, password) {
    const registerRes = await env.api
      .post('/api/auth/register')
      .send({ username, password });

    expect(registerRes.status).toBe(201);

    const loginRes = await env.api
      .post('/api/auth/login')
      .send({ username, password });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();

    return loginRes.body.token;
  }

  test('REST betting action updates MongoDB state and broadcasts game-state-update to room', async () => {
    const creatorToken = await registerAndLogin('creator_user', 'creator_pass');
    const joinerToken = await registerAndLogin('joiner_user', 'joiner_pass');

    const createLobbyRes = await env.api
      .post('/api/lobbies')
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({ name: 'Sync Lobby', maxPlayers: 6, chipMode: 'casual', startingMoney: 1000 });

    expect(createLobbyRes.status).toBe(201);
    const lobbyId = createLobbyRes.body.lobby.id;

    const joinLobbyRes = await env.api
      .post(`/api/lobbies/${lobbyId}/join`)
      .set('Authorization', `Bearer ${joinerToken}`)
      .send({});

    expect(joinLobbyRes.status).toBe(200);

    const startLobbyRes = await env.api
      .post(`/api/lobbies/${lobbyId}/start`)
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({});

    expect(startLobbyRes.status).toBe(200);

    const createGameRes = await env.api
      .post('/api/games')
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({ lobbyId });

    expect(createGameRes.status).toBe(201);

    const gameId = createGameRes.body._id;
    const initialPot = createGameRes.body.pot;
    const currentPlayer = createGameRes.body.players[createGameRes.body.currentPlayerIndex];
    const maxBet = Math.max(...createGameRes.body.players.map((player) => player.currentBet));

    const tokenByUsername = {
      creator_user: creatorToken,
      joiner_user: joinerToken,
    };

    const actorToken = tokenByUsername[currentPlayer.username];
    const action = currentPlayer.currentBet === maxBet ? 'check' : 'call';

    const watcherSocket = createClient(env.baseUrl, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    });

    await waitForConnect(watcherSocket);
    watcherSocket.emit('join-lobby', lobbyId, 'watcher');

    const gameStatePromise = waitForMatchingGameStateUpdate(watcherSocket, gameId);

    const actionRes = await env.api
      .post(`/api/games/${gameId}/action`)
      .set('Authorization', `Bearer ${actorToken}`)
      .send({ action });

    expect(actionRes.status).toBe(200);

    const emittedPayload = await gameStatePromise;
    expect(String(emittedPayload._id)).toBe(String(gameId));

    const updatedGame = await Game.findById(gameId).lean();
    expect(updatedGame).toBeTruthy();
    expect(updatedGame.pot).toBeGreaterThanOrEqual(initialPot);

    watcherSocket.close();
  });
});
