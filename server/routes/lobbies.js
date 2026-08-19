const express = require('express');
const Lobby = require('../models/Lobby');
const Game = require('../models/Game');
const User = require('../models/User');
const verifyToken = require('../middleware/verifyToken');

module.exports = function(io) {
  const router = express.Router();

//list all available lobbies
router.get('/', async (req, res) => {
  try {
    const lobbies = await Lobby.find({ status: 'waiting' })
      .select('name maxPlayers players createdBy createdAt chipMode')
      .populate('createdBy', 'username')
      .sort({ createdAt: -1 });

    res.json({
      lobbies: lobbies.map((lobby) => ({
        id: lobby._id,
        name: lobby.name,
        currentPlayers: lobby.players.length,
        maxPlayers: lobby.maxPlayers,
        hasPassword: !!lobby.password,
        createdBy: lobby.createdBy.username,
        chipMode: lobby.chipMode,
        createdAt: lobby.createdAt,
      })),
    });
  } catch (error) {
    console.error('Error fetching lobbies:', error);
    res.status(500).json({ message: 'Error fetching lobbies' });
  }
});

//create a new lobby
router.post('/', verifyToken, async (req, res) => {
  try {
    const { name, password, maxPlayers, chipMode = 'casual', startingMoney } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Lobby name is required' });
    }

    if (!['casual', 'balance'].includes(chipMode)) {
      return res.status(400).json({ message: 'Invalid chip mode selected' });
    }

    const normalizedStartingMoney = Number(startingMoney || 1000);
    if (chipMode === 'casual' && (!Number.isFinite(normalizedStartingMoney) || normalizedStartingMoney < 100)) {
      return res.status(400).json({ message: 'Starting money must be at least 100 for casual games' });
    }

    const lobby = new Lobby({
      name: name.trim(),
      password: password || null,
      maxPlayers: maxPlayers || 6,
      startingMoney: normalizedStartingMoney,
      chipMode,
      createdBy: req.user._id,
      players: [
        {
          userId: req.user._id,
          username: req.user.username,
        },
      ],
    });

    await lobby.save();
    res.status(201).json({
      message: 'Lobby created successfully',
      lobby: {
        id: lobby._id,
        name: lobby.name,
        maxPlayers: lobby.maxPlayers,
        currentPlayers: lobby.players.length,
        hasPassword: !!lobby.password,
        chipMode: lobby.chipMode,
        startingMoney: lobby.startingMoney,
      },
    });
  } catch (error) {
    console.error('Error creating lobby:', error);
    res.status(500).json({ message: 'Error creating lobby' });
  }
});

//get a specific lobby
router.get('/:id', async (req, res) => {
  try {
    const lobby = await Lobby.findById(req.params.id)
      .populate('createdBy', 'username')
      .populate('players.userId', 'username');

    if (!lobby) {
      return res.status(404).json({ message: 'Lobby not found' });
    }

    res.json({
      id: lobby._id,
      name: lobby.name,
      maxPlayers: lobby.maxPlayers,
      currentPlayers: lobby.players.length,
      hasPassword: !!lobby.password,
      players: lobby.players.map((p) => ({
        userId: p.userId,
        username: p.username,
        joinedAt: p.joinedAt,
      })),
      createdBy: lobby.createdBy.username,
      status: lobby.status,
      chipMode: lobby.chipMode,
      startingMoney: lobby.startingMoney,
      smallBlind: lobby.smallBlind,
      bigBlind: lobby.bigBlind,
      createdAt: lobby.createdAt,
    });
  } catch (error) {
    console.error('Error fetching lobby:', error);
    res.status(500).json({ message: 'Error fetching lobby' });
  }
});

//update lobby settings (creator only)
router.patch('/:id/settings', verifyToken, async (req, res) => {
  try {
    const { startingMoney, smallBlind, bigBlind, chipMode } = req.body;
    const lobby = await Lobby.findById(req.params.id);

    if (!lobby) {
      return res.status(404).json({ message: 'Lobby not found' });
    }

    if (lobby.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the creator can modify settings' });
    }

    if (lobby.status !== 'waiting') {
      return res.status(400).json({ message: 'Cannot modify settings while game is in progress' });
    }

    if (chipMode !== undefined) {
      if (!['casual', 'balance'].includes(chipMode)) {
        return res.status(400).json({ message: 'Invalid chip mode selected' });
      }
      lobby.chipMode = chipMode;
    }

    if (startingMoney !== undefined) {
      const normalizedStartingMoney = Number(startingMoney);
      if (!Number.isFinite(normalizedStartingMoney) || normalizedStartingMoney < 100) {
        return res.status(400).json({ message: 'Starting money must be at least 100' });
      }
      lobby.startingMoney = normalizedStartingMoney;
    }

    if (smallBlind !== undefined) lobby.smallBlind = Number(smallBlind);
    if (bigBlind !== undefined) lobby.bigBlind = Number(bigBlind);

    await lobby.save();
    res.json({ message: 'Settings updated successfully' });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ message: 'Error updating settings' });
  }
});

//kick a player (creator only)
router.post('/:id/kick/:userId', verifyToken, async (req, res) => {
  try {
    const lobby = await Lobby.findById(req.params.id);

    if (!lobby) {
      return res.status(404).json({ message: 'Lobby not found' });
    }

    if (lobby.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the creator can kick players' });
    }

    lobby.players = lobby.players.filter((p) => p.userId.toString() !== req.params.userId);
    await lobby.save();

    res.json({ message: 'Player kicked successfully' });
  } catch (error) {
    console.error('Error kicking player:', error);
    res.status(500).json({ message: 'Error kicking player' });
  }
});

//start the game (creator only)
router.post('/:id/start', verifyToken, async (req, res) => {
  try {
    const lobby = await Lobby.findById(req.params.id);

    if (!lobby) {
      return res.status(404).json({ message: 'Lobby not found' });
    }

    if (lobby.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the creator can start the game' });
    }

    if (lobby.players.length < 2) {
      return res.status(400).json({ message: 'Need at least 2 players to start' });
    }

    if (lobby.chipMode === 'balance') {
      const users = await User.find({ _id: { $in: lobby.players.map((p) => p.userId) } }).select('balance');
      const invalidBalance = users.some((user) => user.balance <= 0);
      if (invalidBalance) {
        return res.status(400).json({ message: 'All players need a positive account balance for balance mode games' });
      }
    }

    lobby.status = 'playing';
    await lobby.save();

    res.json({ message: 'Game started successfully' });
  } catch (error) {
    console.error('Error starting game:', error);
    res.status(500).json({ message: 'Error starting game' });
  }
});

//join a lobby
router.post('/:id/join', verifyToken, async (req, res) => {
  try {
    const { password } = req.body;
    const lobby = await Lobby.findById(req.params.id);

    if (!lobby) {
      return res.status(404).json({ message: 'Lobby not found' });
    }

    if (lobby.status !== 'waiting') {
      return res.status(400).json({ message: 'Lobby is not accepting new players' });
    }

    if (lobby.players.length >= lobby.maxPlayers) {
      return res.status(400).json({ message: 'Lobby is full' });
    }

    if (lobby.password) {
      const isValidPassword = await lobby.verifyPassword(password);
      if (!isValidPassword) {
        return res.status(401).json({ message: 'Invalid lobby password' });
      }
    }

    const alreadyJoined = lobby.players.some((p) => p.userId.toString() === req.user._id.toString());
    if (alreadyJoined) {
      return res.status(400).json({ message: 'You are already in this lobby' });
    }

    lobby.players.push({
      userId: req.user._id,
      username: req.user.username,
    });

    await lobby.save();

    //broadcast a realtime update so users currently viewing the lobby refresh immediately.
    io.to(`lobby-${lobby._id}`).emit('player-joined', {
      playerId: req.user._id,
      username: req.user.username,
      message: `${req.user.username} joined the lobby`,
    });

    io.to(`lobby-${lobby._id}`).emit('lobby-updated', {
      currentPlayers: lobby.players.length,
      players: lobby.players,
    });

    res.json({ message: 'Successfully joined lobby' });
  } catch (error) {
    console.error('Error joining lobby:', error);
    res.status(500).json({ message: 'Error joining lobby' });
  }
});

//leave a lobby (and active game if in progress)
router.post('/:id/leave', verifyToken, async (req, res) => {
  try {
    const lobby = await Lobby.findById(req.params.id);

    if (!lobby) {
      return res.status(404).json({ message: 'Lobby not found' });
    }

    const userIdStr = req.user._id.toString();
    const lobbyPlayerIndex = lobby.players.findIndex((p) => p.userId.toString() === userIdStr);

    if (lobbyPlayerIndex === -1) {
      return res.json({ message: 'Player already left lobby' });
    }

    const leavingPlayer = lobby.players[lobbyPlayerIndex];
    lobby.players.splice(lobbyPlayerIndex, 1);

    //reassign lobby creator if needed
    if (lobby.createdBy.toString() === userIdStr && lobby.players.length > 0) {
      lobby.createdBy = lobby.players[0].userId;
    }

    //handle active game state for this lobby
    const activeGame = await Game.findOne({
      lobbyId: lobby._id,
      phase: { $in: ['dealing', 'pre-flop', 'flop', 'turn', 'river', 'showdown', 'hand-completed'] },
    });

    if (activeGame) {
      const gamePlayerIndex = activeGame.players.findIndex((p) => p.userId.toString() === userIdStr);

      if (gamePlayerIndex !== -1) {
        const wasCurrentPlayer = activeGame.currentPlayerIndex === gamePlayerIndex;
        const leavingGamePlayer = activeGame.players[gamePlayerIndex].toObject();
        activeGame.players.splice(gamePlayerIndex, 1);

        if (lobby.chipMode === 'balance') {
          await User.findByIdAndUpdate(userIdStr, { balance: Math.max(0, Number(leavingGamePlayer.chipStack || 0)) });
        }

        if (activeGame.players.length < 2) {
          const winner = activeGame.players[0];
          activeGame.phase = 'completed';
          activeGame.bettingComplete = true;
          activeGame.winner = winner
            ? {
                userId: winner.userId,
                username: winner.username,
                hand: 'Last player standing (opponent left)',
                amount: winner.chipStack,
              }
            : undefined;

          lobby.status = 'waiting';
          await activeGame.save();
          if (lobby.chipMode === 'balance') {
            await Promise.all(
              activeGame.players.map((player) =>
                User.findByIdAndUpdate(player.userId, { balance: Math.max(0, Number(player.chipStack || 0)) })
              )
            );
          }
          await lobby.save();

          io.to(`lobby-${lobby._id}`).emit('player-left', {
            userId: userIdStr,
            username: leavingPlayer.username,
            message: `${leavingPlayer.username} left the game`,
          });

          io.to(`lobby-${lobby._id}`).emit('lobby-updated', {
            currentPlayers: lobby.players.length,
            players: lobby.players,
            status: lobby.status,
            createdBy: lobby.createdBy,
          });

          io.to(`lobby-${lobby._id}`).emit('game-state-update', activeGame);
          io.to(`lobby-${lobby._id}`).emit('game-completed', {
            winner: activeGame.winner,
            players: activeGame.players,
            matchOver: true,
            reason: 'player-left',
          });

          return res.json({ message: 'Left lobby and game ended' });
        }

        //keep turn state valid after removing a player mid-hand
        if (activeGame.currentPlayerIndex >= activeGame.players.length) {
          activeGame.currentPlayerIndex = 0;
        }

        if (wasCurrentPlayer) {
          let nextIndex = -1;
          for (let i = 0; i < activeGame.players.length; i++) {
            const idx = (gamePlayerIndex + i) % activeGame.players.length;
            const p = activeGame.players[idx];
            if (p.status === 'active' && p.chipStack > 0) {
              nextIndex = idx;
              break;
            }
          }

          activeGame.players.forEach((p) => {
            p.isActionRequired = false;
          });

          if (nextIndex !== -1) {
            activeGame.currentPlayerIndex = nextIndex;
            activeGame.players[nextIndex].isActionRequired = true;
          }
        }

        await activeGame.save();
        if (lobby.chipMode === 'balance') {
          await Promise.all(
            activeGame.players.map((player) =>
              User.findByIdAndUpdate(player.userId, { balance: Math.max(0, Number(player.chipStack || 0)) })
            )
          );
        }
        io.to(`lobby-${lobby._id}`).emit('game-state-update', activeGame);
      }
    }

    if (lobby.players.length === 0) {
      await Lobby.findByIdAndDelete(lobby._id);
      io.to(`lobby-${lobby._id}`).emit('lobby-deleted', {
        message: 'Lobby closed because all players left',
      });
      return res.json({ message: 'Left lobby and lobby was deleted' });
    }

    await lobby.save();

    io.to(`lobby-${lobby._id}`).emit('player-left', {
      userId: userIdStr,
      username: leavingPlayer.username,
      message: `${leavingPlayer.username} left the lobby`,
    });

    io.to(`lobby-${lobby._id}`).emit('lobby-updated', {
      currentPlayers: lobby.players.length,
      players: lobby.players,
      status: lobby.status,
      createdBy: lobby.createdBy,
    });

    res.json({ message: 'Left lobby successfully' });
  } catch (error) {
    console.error('Error leaving lobby:', error);
    res.status(500).json({ message: 'Error leaving lobby' });
  }
});

//delete a lobby (only creator)
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const lobby = await Lobby.findById(req.params.id);

    if (!lobby) {
      return res.status(404).json({ message: 'Lobby not found' });
    }

    if (lobby.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the creator can delete this lobby' });
    }

    const lobbyId = req.params.id;

    //broadcast lobby-deleted event to all players in the lobby
    io.to(`lobby-${lobbyId}`).emit('lobby-deleted', {
      message: 'The lobby has been deleted by the creator',
    });

    await Lobby.findByIdAndDelete(lobbyId);
    res.json({ message: 'Lobby deleted successfully' });
  } catch (error) {
    console.error('Error deleting lobby:', error);
    res.status(500).json({ message: 'Error deleting lobby' });
  }
});

  return router;
};
