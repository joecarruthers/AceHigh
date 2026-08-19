const mongoose = require('mongoose');

const gameSchema = new mongoose.Schema({
  lobbyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Lobby',
    required: true,
  },
  players: [
    {
      userId: { type: mongoose.Schema.Types.ObjectId, required: true },
      username: { type: String, required: true },
      holeCards: [String], //e.g., ['AS', 'KH']
      chipStack: { type: Number, required: true },
      currentBet: { type: Number, default: 0 },
      totalBetThisRound: { type: Number, default: 0 },
      status: { type: String, enum: ['active', 'folded', 'all-in', 'idle'], default: 'active' },
      seatPosition: { type: Number, required: true },
      lastActionTime: Date,
      isActionRequired: { type: Boolean, default: false },
      hasActedThisRound: { type: Boolean, default: false },
    },
  ],
  communityCards: [String], //e.g., ['2H', '3D', '4C']
  deck: { type: [String], required: true },
  pot: { type: Number, default: 0 },
  sidePots: [{ amount: Number, eligiblePlayers: [mongoose.Schema.Types.ObjectId] }],
  currentPlayerIndex: { type: Number, default: 0 },
  phase: {
    type: String,
    enum: ['dealing', 'pre-flop', 'flop', 'turn', 'river', 'showdown', 'hand-completed', 'completed'],
    default: 'dealing',
    required: true,
  },
  smallBlind: { type: Number, required: true },
  bigBlind: { type: Number, required: true },
  startingMoney: { type: Number, required: true },
  chipMode: {
    type: String,
    enum: ['casual', 'balance'],
    default: 'casual',
  },
  dealerPosition: { type: Number, default: 0 },
  smallBlindPosition: { type: Number, default: 0 },
  bigBlindPosition: { type: Number, default: 0 },
  bettingComplete: { type: Boolean, default: false },
  winner: {
    userId: mongoose.Schema.Types.ObjectId,
    username: String,
    hand: String,
    amount: Number,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Game', gameSchema);
