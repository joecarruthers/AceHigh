const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const { createAppServer } = require('../../index');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'integration-test-secret';

async function createIntegrationEnv() {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const { app, server, io } = createAppServer({
    socketOrigin: '*',
    socketMethods: ['GET', 'POST'],
  });

  await new Promise((resolve) => {
    server.listen(0, resolve);
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  async function clearDb() {
    const collections = Object.values(mongoose.connection.collections);
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
  }

  async function cleanup() {
    await new Promise((resolve) => io.close(resolve));
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    await mongod.stop();
  }

  return {
    app,
    server,
    io,
    baseUrl,
    api: request(app),
    clearDb,
    cleanup,
  };
}

module.exports = {
  createIntegrationEnv,
};
