const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const lobbySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  password: {
    type: String,
    default: null,
  },
  maxPlayers: {
    type: Number,
    required: true,
    min: 2,
    max: 10,
    default: 6,
  },
  startingMoney: {
    type: Number,
    default: 1000,
    min: 100,
  },
  smallBlind: {
    type: Number,
    default: 1,
    min: 1,
  },
  bigBlind: {
    type: Number,
    default: 2,
    min: 1,
  },
  chipMode: {
    type: String,
    enum: ['casual', 'balance'],
    default: 'casual',
  },
  players: [
    {
      userId: mongoose.Schema.Types.ObjectId,
      username: String,
      joinedAt: { type: Date, default: Date.now },
    },
  ],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  status: {
    type: String,
    enum: ['waiting', 'playing', 'completed'],
    default: 'waiting',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

lobbySchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) {
    return;
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

lobbySchema.methods.verifyPassword = async function (candidatePassword) {
  if (!this.password) {
    return true;
  }
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('Lobby', lobbySchema);
