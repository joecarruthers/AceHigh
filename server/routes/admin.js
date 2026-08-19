const express = require('express');
const verifyToken = require('../middleware/verifyToken');
const Lobby = require('../models/Lobby');
const Game = require('../models/Game');
const User = require('../models/User');

module.exports = function(io) {
  const router = express.Router();

  router.use(verifyToken);
  router.use((req, res, next) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }
    return next();
  });

  //lists all lobbies for admin panel
  router.get('/lobbies', async (_req, res) => {
    try {
      const lobbies = await Lobby.find({})
        .select('name status players maxPlayers createdBy createdAt')
        .populate('createdBy', 'username')
        .sort({ createdAt: -1 });

      res.json({
        lobbies: lobbies.map((lobby) => ({
          id: lobby._id,
          name: lobby.name,
          status: lobby.status,
          currentPlayers: lobby.players.length,
          maxPlayers: lobby.maxPlayers,
          createdBy: lobby.createdBy?.username || 'unknown',
          createdAt: lobby.createdAt,
        })),
      });
    } catch (error) {
      console.error('Error fetching lobbies for admin:', error);
      res.status(500).json({ message: 'Error fetching lobbies' });
    }
  });

  //deletes any lobby as admin
  router.delete('/lobbies/:id', async (req, res) => {
    try {
      const lobby = await Lobby.findById(req.params.id);
      if (!lobby) {
        return res.status(404).json({ message: 'Lobby not found' });
      }

      await Lobby.findByIdAndDelete(req.params.id);
      await Game.deleteMany({ lobbyId: req.params.id });

      io.to(`lobby-${req.params.id}`).emit('lobby-deleted', {
        message: 'This lobby was deleted by an admin',
      });

      return res.json({ message: 'Lobby deleted successfully' });
    } catch (error) {
      console.error('Error deleting lobby as admin:', error);
      return res.status(500).json({ message: 'Error deleting lobby' });
    }
  });

  //lists users for admin panel
  router.get('/users', async (_req, res) => {
    try {
      const users = await User.find({})
        .select('username balance role createdAt updatedAt')
        .sort({ createdAt: -1 });

      return res.json({ users });
    } catch (error) {
      console.error('Error fetching users for admin:', error);
      return res.status(500).json({ message: 'Error fetching users' });
    }
  });

  //update user properties
  router.patch('/users/:id', async (req, res) => {
    try {
      const { username, balance, role, password } = req.body;
      const updates = {};

      if (username !== undefined) {
        if (!String(username).trim()) {
          return res.status(400).json({ message: 'Username cannot be empty' });
        }
        updates.username = String(username).trim().toLowerCase();
      }

      if (balance !== undefined) {
        if (Number.isNaN(Number(balance))) {
          return res.status(400).json({ message: 'Balance must be a number' });
        }
        updates.balance = Number(balance);
      }

      if (role !== undefined) {
        if (!['user', 'admin'].includes(role)) {
          return res.status(400).json({ message: 'Invalid role' });
        }
        updates.role = role;
      }

      const user = await User.findById(req.params.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      if (updates.username !== undefined) user.username = updates.username;
      if (updates.balance !== undefined) user.balance = updates.balance;
      if (updates.role !== undefined) user.role = updates.role;
      if (password !== undefined && String(password).trim()) {
        user.password = String(password);
      }

      await user.save();
      return res.json({ message: 'User updated successfully' });
    } catch (error) {
      console.error('Error updating user:', error);
      if (error.code === 11000) {
        return res.status(400).json({ message: 'Username already taken' });
      }
      return res.status(500).json({ message: 'Error updating user' });
    }
  });

  //delete user account
  router.delete('/users/:id', async (req, res) => {
    try {
      if (req.user._id.toString() === req.params.id) {
        return res.status(400).json({ message: 'Admin cannot delete their own account' });
      }

      const user = await User.findById(req.params.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      await User.findByIdAndDelete(req.params.id);

      //remove from any lobbies and games
      const lobbies = await Lobby.find({ 'players.userId': req.params.id });
      for (const lobby of lobbies) {
        lobby.players = lobby.players.filter((p) => p.userId.toString() !== req.params.id);
        if (lobby.createdBy.toString() === req.params.id && lobby.players.length > 0) {
          lobby.createdBy = lobby.players[0].userId;
        }
        if (lobby.players.length === 0) {
          await Lobby.findByIdAndDelete(lobby._id);
          io.to(`lobby-${lobby._id}`).emit('lobby-deleted', {
            message: 'Lobby closed by admin after user removal',
          });
        } else {
          await lobby.save();
          io.to(`lobby-${lobby._id}`).emit('lobby-updated', {
            currentPlayers: lobby.players.length,
            players: lobby.players,
            status: lobby.status,
            createdBy: lobby.createdBy,
          });
        }
      }

      const games = await Game.find({ 'players.userId': req.params.id });
      for (const game of games) {
        game.players = game.players.filter((p) => p.userId.toString() !== req.params.id);
        if (game.players.length < 2) {
          game.phase = 'completed';
          game.bettingComplete = true;
          const winner = game.players[0];
          game.winner = winner
            ? {
                userId: winner.userId,
                username: winner.username,
                hand: 'Last player standing (admin removed opponent)',
                amount: winner.chipStack,
              }
            : undefined;

          const lobby = await Lobby.findById(game.lobbyId);
          if (lobby) {
            lobby.status = 'waiting';
            await lobby.save();
          }

          await game.save();
          io.to(`lobby-${game.lobbyId}`).emit('game-state-update', game);
          io.to(`lobby-${game.lobbyId}`).emit('game-completed', {
            winner: game.winner,
            players: game.players,
            matchOver: true,
          });
        } else {
          await game.save();
          io.to(`lobby-${game.lobbyId}`).emit('game-state-update', game);
        }
      }

      return res.json({ message: 'User deleted successfully' });
    } catch (error) {
      console.error('Error deleting user:', error);
      return res.status(500).json({ message: 'Error deleting user' });
    }
  });

  return router;
};
