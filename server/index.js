require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');

const authRoutes = require('./routes/auth');
const lobbiesRoutes = require('./routes/lobbies');
const gamesRoutes = require('./routes/games');
const adminRoutes = require('./routes/admin');
const User = require('./models/User');
const Game = require('./models/Game');

async function ensureDefaultAdminUser() {
    const adminUsername = (process.env.ADMIN_USERNAME || '').trim().toLowerCase();
    const adminPassword = (process.env.ADMIN_PASSWORD || '').trim();

    if (!adminUsername || !adminPassword) {
        return;
    }

    const existingAdmin = await User.findOne({ username: adminUsername });
    if (!existingAdmin) {
        const adminUser = new User({
            username: adminUsername,
            password: adminPassword,
            role: 'admin',
            balance: 1000,
        });
        await adminUser.save();
        console.log(`Default admin user created: ${adminUsername}`);
        return;
    }

    if (existingAdmin.role !== 'admin') {
        existingAdmin.role = 'admin';
        await existingAdmin.save();
        console.log(`User promoted to admin: ${adminUsername}`);
    }
}

async function connectDatabase(mongoUri = process.env.MONGODB_URI) {
    if (!mongoUri) {
        throw new Error('MONGODB_URI is not configured');
    }

    await mongoose.connect(mongoUri);
    console.log('Successfully connected to MongoDB');
}

function createAppServer(options = {}) {
    const app = express();
    const server = http.createServer(app);
    const io = new Server(server, {
        cors: {
            origin: options.socketOrigin || ['http://localhost:5173', 'http://localhost:5174'],
            methods: options.socketMethods || ['GET', 'POST'],
        },
    });

    app.use(cors());
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    app.use('/api/lobbies', lobbiesRoutes(io));
    app.use('/api/games', gamesRoutes(io));
    app.use('/api/admin', adminRoutes(io));

    app.get('/', (req, res) => {
        res.send('Ace High Poker Server is running!');
    });

    async function autoFoldDisconnectedPlayer(lobbyId, userId) {
        if (!lobbyId || !userId) {
            return;
        }

        if (!mongoose.Types.ObjectId.isValid(String(lobbyId))) {
            return;
        }

        try {
            const game = await Game.findOne({
                lobbyId,
                phase: { $in: ['pre-flop', 'flop', 'turn', 'river'] },
            });

            if (!game) {
                return;
            }

            const disconnectedIndex = game.players.findIndex(
                (player) => player.userId.toString() === String(userId)
            );

            if (disconnectedIndex === -1) {
                return;
            }

            const disconnectedPlayer = game.players[disconnectedIndex];
            if (
                disconnectedPlayer.status === 'folded' ||
                disconnectedPlayer.status === 'all-in' ||
                disconnectedPlayer.chipStack <= 0
            ) {
                return;
            }

            const wasCurrentPlayer = game.currentPlayerIndex === disconnectedIndex;

            disconnectedPlayer.status = 'folded';
            disconnectedPlayer.isActionRequired = false;
            disconnectedPlayer.hasActedThisRound = true;

            if (wasCurrentPlayer) {
                let nextIndex = -1;
                for (let i = 1; i <= game.players.length; i++) {
                    const candidateIndex = (disconnectedIndex + i) % game.players.length;
                    const candidate = game.players[candidateIndex];
                    if (candidate.status === 'active' && candidate.chipStack > 0) {
                        nextIndex = candidateIndex;
                        break;
                    }
                }

                game.players.forEach((player) => {
                    player.isActionRequired = false;
                });

                if (nextIndex !== -1) {
                    game.currentPlayerIndex = nextIndex;
                    game.players[nextIndex].isActionRequired = true;
                }
            }

            await game.save();

            io.to(`lobby-${lobbyId}`).emit('player-auto-folded', {
                userId: String(userId),
                message: 'A disconnected player was auto-folded for this hand.',
            });
            io.to(`lobby-${lobbyId}`).emit('game-state-update', game);
        } catch (error) {
            console.error('Error auto-folding disconnected player:', error);
        }
    }

    const lobbySockets = new Map();

    io.on('connection', (socket) => {

        socket.on('join-lobby', (lobbyId, userId) => {
            socket.join(`lobby-${lobbyId}`);
            lobbySockets.set(socket.id, { lobbyId, userId });

            io.to(`lobby-${lobbyId}`).emit('player-joined', {
                playerId: userId,
                message: `Player ${userId} has joined the lobby`,
            });
        });

        socket.on('leave-lobby', (lobbyId) => {
            socket.leave(`lobby-${lobbyId}`);
            lobbySockets.delete(socket.id);

            io.to(`lobby-${lobbyId}`).emit('player-left', {
                message: 'A player has left the lobby',
            });
        });

        socket.on('disconnect', async () => {
            const connection = lobbySockets.get(socket.id);
            if (connection) {
                io.to(`lobby-${connection.lobbyId}`).emit('player-left', {
                    message: 'A player has disconnected',
                });
                await autoFoldDisconnectedPlayer(connection.lobbyId, connection.userId);
            }
            lobbySockets.delete(socket.id);
        });
    });

    return { app, server, io };
}

async function startServer(options = {}) {
    const shouldConnectDb = options.connectDatabase !== false;
    const shouldEnsureAdmin = options.ensureAdmin !== false;
    const port = options.port || process.env.PORT || 3001;

    if (shouldConnectDb) {
        await connectDatabase(options.mongoUri);
    }

    if (shouldEnsureAdmin && shouldConnectDb) {
        await ensureDefaultAdminUser();
    }

    const { app, server, io } = createAppServer(options);

    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, resolve);
    });

    console.log(`Server is running on http://localhost:${port}`);
    return { app, server, io };
}

if (require.main === module) {
    startServer().catch((error) => {
        console.error('Failed to start server:', error);
        process.exit(1);
    });
}

module.exports = {
    createAppServer,
    startServer,
    connectDatabase,
    ensureDefaultAdminUser,
};