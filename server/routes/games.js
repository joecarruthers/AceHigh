const express = require('express');
const verifyToken = require('../middleware/verifyToken');
const Game = require('../models/Game');
const Lobby = require('../models/Lobby');
const User = require('../models/User');
const { createDeck, dealCards, evaluateHand, determineWinner, calculateSidePotPayouts } = require('../utils/poker');

module.exports = function(io) {
const router = express.Router();

//helper: get active players (not folded)
function getActivePlayers(game) {
  //players who are all-in (chipStack === 0) are still in the hand until showdown.
  return game.players.filter(p => p.status !== 'folded');
}

//helper: find next active player to act
function findNextActivePlayer(game, startIndex) {
  const players = game.players;
  for (let i = 1; i <= players.length; i++) {
    const nextIndex = (startIndex + i) % players.length;
    const player = players[nextIndex];
    if (player.status !== 'folded' && player.chipStack > 0) {
      return nextIndex;
    }
  }
  return -1;
}

//helper: sync account balances with in game chip stacks for balance mode tables
async function syncUserBalances(game, extraPlayers = []) {
  if (game.chipMode !== 'balance') return;

  const playerBalances = new Map();
  [...game.players, ...extraPlayers].forEach((player) => {
    if (!player || !player.userId) return;
    playerBalances.set(player.userId.toString(), Math.max(0, Number(player.chipStack || 0)));
  });

  await Promise.all(
    Array.from(playerBalances.entries()).map(([userId, balance]) =>
      User.findByIdAndUpdate(userId, { balance })
    )
  );
}

//helper: check if betting round is complete
function isBettingRoundComplete(game) {
  const activePlayers = getActivePlayers(game);

  //if only 1 player left, betting is complete (others folded)
  if (activePlayers.length <= 1) return true;

  const maxBet = Math.max(...game.players.map(p => p.currentBet));

  //all-in players do not need further action; others must act and match max bet.
  return activePlayers.every(p => {
    if (p.status === 'all-in' || p.chipStack === 0) return true;
    return p.hasActedThisRound && p.currentBet === maxBet;
  });
}

//helper: progress to next phase
function progressPhase(game) {
  //reset current bets and acted flags for next betting round
  game.players.forEach(p => {
    if (p.status !== 'folded') {
      p.totalBetThisRound += p.currentBet;
      p.currentBet = 0;
      p.isActionRequired = false;
      p.hasActedThisRound = false;
    }
  });

  switch (game.phase) {
    case 'pre-flop':
      game.phase = 'flop';
      //deal 3 community cards
      game.communityCards = dealCards(game.deck, 3);
      break;
    case 'flop':
      game.phase = 'turn';
      //deal 1 community card
      game.communityCards.push(dealCards(game.deck, 1)[0]);
      break;
    case 'turn':
      game.phase = 'river';
      //deal 1 community card
      game.communityCards.push(dealCards(game.deck, 1)[0]);
      break;
    case 'river':
      game.phase = 'showdown';
      break;
  }

  //set action to first active player
  if (game.phase !== 'showdown') {
    const firstActiveIndex = game.players.findIndex(p => p.status !== 'folded' && p.chipStack > 0);
    if (firstActiveIndex !== -1) {
      game.currentPlayerIndex = firstActiveIndex;
      game.players[firstActiveIndex].isActionRequired = true;
    }
  }
}

//helper: resolve showdown and determine winner
function resolveShowdown(game) {
  const activePlayers = getActivePlayers(game);
  
  if (activePlayers.length === 0) {
    //everyone folded, give pot to last remaining player
    const lastPlayer = game.players.find(p => p.status !== 'folded');
    if (lastPlayer) {
      lastPlayer.chipStack += game.pot;
      game.winner = {
        userId: lastPlayer.userId,
        username: lastPlayer.username,
        hand: 'Opponents folded',
        amount: game.pot,
      };
    }
  } else if (activePlayers.length === 1) {
    //only one player left, they win the entire uncontested pot
    const winner = activePlayers[0];
    winner.chipStack += game.pot;
    game.winner = {
      userId: winner.userId,
      username: winner.username,
      hand: 'Opponents folded',
      amount: game.pot,
    };
    game.sidePots = [];
  } else {
    //multiple players in showdown, award main/side pots separately
    const { payouts, sidePots } = calculateSidePotPayouts(game.players, game.communityCards);
    game.sidePots = sidePots;

    let topWinner = null;
    let topAward = -1;

    game.players.forEach((player) => {
      const award = payouts.get(player.userId.toString()) || 0;
      if (award > 0) {
        player.chipStack += award;
      }
      if (award > topAward) {
        topAward = award;
        topWinner = player;
      }
    });

    if (topWinner) {
      const winningHand = evaluateHand(topWinner.holeCards, game.communityCards);
      game.winner = {
        userId: topWinner.userId,
        username: topWinner.username,
        amount: topAward,
        hand: ['High Card', 'One Pair', 'Two Pair', 'Three of a Kind', 'Straight', 'Flush', 'Full House', 'Four of a Kind', 'Straight Flush'][winningHand.handType] || 'Unknown',
      };
    }
  }

  game.phase = 'hand-completed';
  game.bettingComplete = true;
}

//helper to start the next hand (called automatically after a hand ends)
async function startNextHand(gameId, io) {
  try {
    const game = await Game.findById(gameId);
    if (!game || game.phase !== 'hand-completed') return;

    const lobbyRoom = `lobby-${game.lobbyId}`;

    //collect and remove broke players (reverse iterate to avoid index shift)
    const brokePlayers = [];
    for (let i = game.players.length - 1; i >= 0; i--) {
      if (game.players[i].chipStack <= 0) {
        brokePlayers.unshift(game.players[i].toObject());
        game.players.splice(i, 1);
      }
    }

    //remove broke players from lobby and notify them
    if (brokePlayers.length > 0) {
      const lobby = await Lobby.findById(game.lobbyId);
      if (lobby) {
        for (const bp of brokePlayers) {
          const idx = lobby.players.findIndex(
            p => p.userId.toString() === bp.userId.toString()
          );
          if (idx !== -1) lobby.players.splice(idx, 1);
        }
        await lobby.save();
      }
      brokePlayers.forEach(bp => {
        io.to(lobbyRoom).emit('player-broke', {
          userId: bp.userId.toString(),
          username: bp.username,
        });
      });
    }

    const numPlayers = game.players.length;

    //end the match when fewer than 2 players remain
    if (numPlayers < 2) {
      const matchWinner = game.players[0];
      game.phase = 'completed';
      if (matchWinner) {
        game.winner = {
          userId: matchWinner.userId,
          username: matchWinner.username,
          hand: 'Last player standing',
          amount: matchWinner.chipStack,
        };
      }
      await game.save();
      await syncUserBalances(game, brokePlayers);
      const lobby = await Lobby.findById(game.lobbyId);
      if (lobby) { lobby.status = 'waiting'; await lobby.save(); }
      io.to(lobbyRoom).emit('game-completed', {
        winner: game.winner,
        players: game.players,
        matchOver: true,
      });
      return;
    }

    //rotate dealer and compute blind positions
    game.dealerPosition = (game.dealerPosition + 1) % numPlayers;
    const smallBlindPos = (game.dealerPosition + 1) % numPlayers;
    const bigBlindPos   = (game.dealerPosition + 2) % numPlayers;

    //reset all players for the new hand
    game.players.forEach(p => {
      p.status = 'active';
      p.currentBet = 0;
      p.totalBetThisRound = 0;
      p.isActionRequired = false;
      p.hasActedThisRound = false;
      p.holeCards = [];
    });

    //fresh deck and hole cards
    const deck = createDeck();
    game.players.forEach(p => {
      p.holeCards = [dealCards(deck, 1)[0], dealCards(deck, 1)[0]];
    });

    //post blinds
    let pot = 0;
    const sbAmount = Math.min(game.smallBlind, game.players[smallBlindPos].chipStack);
    game.players[smallBlindPos].currentBet = sbAmount;
    game.players[smallBlindPos].chipStack  -= sbAmount;
    pot += sbAmount;

    const bbAmount = Math.min(game.bigBlind, game.players[bigBlindPos].chipStack);
    game.players[bigBlindPos].currentBet = bbAmount;
    game.players[bigBlindPos].chipStack  -= bbAmount;
    pot += bbAmount;

    const firstToAct = (bigBlindPos + 1) % numPlayers;
    game.players[firstToAct].isActionRequired = true;

    game.deck               = deck;
    game.communityCards     = [];
    game.pot                = pot;
    game.currentPlayerIndex = firstToAct;
    game.phase              = 'pre-flop';
    game.bettingComplete    = false;
    game.smallBlindPosition = smallBlindPos;
    game.bigBlindPosition   = bigBlindPos;
    game.winner             = undefined;

    await game.save();
    await syncUserBalances(game, brokePlayers);
    io.to(lobbyRoom).emit('game-state-update', game);
  } catch (err) {
    console.error('Error starting next hand:', err);
  }
}

//GET /api/games/lobby/:lobbyId - get game for a lobby
router.get('/lobby/:lobbyId', verifyToken, async (req, res) => {
  try {
    const { lobbyId } = req.params;
    
    //find game by lobby ID
    const game = await Game.findOne({ lobbyId }).populate('players.userId', 'username');
    
    if (!game) {
      return res.status(404).json({ message: 'Game not found' });
    }

    res.json(game);
  } catch (error) {
    console.error('Error fetching game:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

//POST /api/games - create a new game from a lobby
router.post('/', verifyToken, async (req, res) => {
  try {
    const { lobbyId } = req.body;

    if (!lobbyId) {
      return res.status(400).json({ message: 'lobbyId is required' });
    }

    const userId = req.user._id;

    //validate lobby exists and user is creator
    const lobby = await Lobby.findById(lobbyId);
    if (!lobby) {
      return res.status(404).json({ message: 'Lobby not found' });
    }

    if (lobby.createdBy.toString() !== userId.toString()) {
      return res.status(403).json({ message: 'Only lobby creator can start game' });
    }

    if (lobby.players.length < 2) {
      return res.status(400).json({ message: 'Need at least 2 players to start game' });
    }

    //check if game already exists for this lobby
    const existingGame = await Game.findOne({ lobbyId });
    if (existingGame && existingGame.phase !== 'completed') {
      return res.status(400).json({ message: 'Game already in progress for this lobby' });
    }

    //create new game
    let deck = createDeck();

    const users = await User.find({ _id: { $in: lobby.players.map((player) => player.userId) } }).select('_id balance');
    const balanceByUserId = new Map(users.map((user) => [user._id.toString(), user.balance]));

    if (lobby.chipMode === 'balance' && users.some((user) => user.balance <= 0)) {
      return res.status(400).json({ message: 'All players need a positive account balance for balance mode games' });
    }
    
    const gamePlayers = lobby.players.map((player, index) => ({
      userId: player.userId,
      username: player.username,
      holeCards: [],
      chipStack: lobby.chipMode === 'balance'
        ? (balanceByUserId.get(player.userId.toString()) ?? 0)
        : lobby.startingMoney,
      currentBet: 0,
      totalBetThisRound: 0,
      status: 'active',
      seatPosition: index,
    }));

    //deal initial hole cards
    gamePlayers.forEach(player => {
      player.holeCards = [dealCards(deck, 1)[0], dealCards(deck, 1)[0]];
    });

    const game = new Game({
      lobbyId,
      players: gamePlayers,
      deck,
      communityCards: [],
      pot: 0,
      currentPlayerIndex: 0,
      phase: 'pre-flop',
      smallBlind: lobby.smallBlind,
      bigBlind: lobby.bigBlind,
      startingMoney: lobby.startingMoney,
      chipMode: lobby.chipMode,
      dealerPosition: 0,
      smallBlindPosition: 0,
      bigBlindPosition: 1 % gamePlayers.length,
    });

    //post blind bets
    if (game.players.length >= 2) {
      //small blind (player 0)
      const smallBlindAmount = Math.min(lobby.smallBlind, game.players[0].chipStack);
      game.players[0].currentBet = smallBlindAmount;
      game.players[0].chipStack -= smallBlindAmount;
      game.pot += smallBlindAmount;

      //big blind (player 1 or wrap around)
      const bigBlindIndex = 1 % game.players.length;
      const bigBlindAmount = Math.min(lobby.bigBlind, game.players[bigBlindIndex].chipStack);
      game.players[bigBlindIndex].currentBet = bigBlindAmount;
      game.players[bigBlindIndex].chipStack -= bigBlindAmount;
      game.pot += bigBlindAmount;

      //current player to act is next player after big blind
      let actionIndex = (bigBlindIndex + 1) % game.players.length;
      game.currentPlayerIndex = actionIndex;
      game.players[actionIndex].isActionRequired = true;
    }

    await game.save();
    await syncUserBalances(game);

    //update lobby status
    lobby.status = 'playing';
    await lobby.save();

    io.to(`lobby-${lobbyId}`).emit('lobby-updated', {
      status: 'playing',
      currentPlayers: lobby.players.length,
      players: lobby.players,
    });

    io.to(`lobby-${lobbyId}`).emit('game-started', {
      lobbyId,
      gameId: game._id,
    });

    res.status(201).json(game);
  } catch (error) {
    console.error('Error creating game:', error);
    res.status(500).json({ message: error.message || 'Internal server error' });
  }
});

//POST /api/games/:gameId/action - handle player action
router.post('/:gameId/action', verifyToken, async (req, res) => {
  try {
    const { gameId } = req.params;
    const { action, amount } = req.body;
    const userId = req.user._id;

    const game = await Game.findById(gameId);
    if (!game) {
      return res.status(404).json({ message: 'Game not found' });
    }

    //game must not be completed
    if (game.phase === 'completed' || game.phase === 'hand-completed') {
      return res.status(400).json({ message: 'Game is already completed' });
    }

    //validate it's current player's turn
    const currentPlayer = game.players[game.currentPlayerIndex];
    if (!currentPlayer || currentPlayer.userId.toString() !== userId.toString()) {
      return res.status(403).json({ message: 'Not your turn' });
    }

    if (currentPlayer.status === 'folded') {
      return res.status(400).json({ message: 'You have already folded' });
    }

    const maxBet = Math.max(...game.players.map(p => p.currentBet));

    //handle player action
    switch (action) {
      case 'fold':
        currentPlayer.status = 'folded';
        currentPlayer.isActionRequired = false;
        currentPlayer.hasActedThisRound = true;
        break;
        
      case 'check':
        //can only check if no bet to match
        if (currentPlayer.currentBet < maxBet) {
          return res.status(400).json({ message: 'Cannot check, must call or fold' });
        }
        currentPlayer.isActionRequired = false;
        currentPlayer.hasActedThisRound = true;
        break;
        
      case 'call':
        const amountToCall = Math.max(0, maxBet - currentPlayer.currentBet);
        if (amountToCall >= currentPlayer.chipStack) {
          //player is all in
          const allInAmount = currentPlayer.chipStack;
          currentPlayer.chipStack = 0;
          currentPlayer.currentBet += allInAmount;
          game.pot += allInAmount;
          currentPlayer.status = 'all-in';
        } else {
          currentPlayer.chipStack -= amountToCall;
          currentPlayer.currentBet += amountToCall;
          game.pot += amountToCall;
        }
        currentPlayer.isActionRequired = false;
        currentPlayer.hasActedThisRound = true;
        break;
        
      case 'raise':
        if (amount <= currentPlayer.currentBet) {
          return res.status(400).json({ message: 'Raise amount must be higher than current bet' });
        }
        if (amount > currentPlayer.chipStack + currentPlayer.currentBet) {
          return res.status(400).json({ message: 'Insufficient chips for raise' });
        }
        const raiseAmount = amount - currentPlayer.currentBet;
        if (raiseAmount === currentPlayer.chipStack) {
          currentPlayer.status = 'all-in';
        }
        currentPlayer.chipStack -= raiseAmount;
        currentPlayer.currentBet = amount;
        game.pot += raiseAmount;
        currentPlayer.isActionRequired = false;
        currentPlayer.hasActedThisRound = true;
        //reset other active players so they must respond to the raise
        game.players.forEach(p => {
          if (p !== currentPlayer && p.status === 'active') {
            p.hasActedThisRound = false;
          }
        });
        break;
        
      case 'all-in':
        const allInContribution = currentPlayer.chipStack;
        currentPlayer.chipStack = 0;
        currentPlayer.currentBet += allInContribution;
        currentPlayer.status = 'all-in';
        game.pot += allInContribution;
        currentPlayer.isActionRequired = false;
        currentPlayer.hasActedThisRound = true;
        //if the all-in acts as a raise, other active players need to respond
        if (currentPlayer.currentBet > maxBet) {
          game.players.forEach(p => {
            if (p !== currentPlayer && p.status === 'active') {
              p.hasActedThisRound = false;
            }
          });
        }
        break;
        
      default:
        return res.status(400).json({ message: 'Invalid action' });
    }

    //check if betting round is complete
    if (isBettingRoundComplete(game)) {
      const activePlayers = getActivePlayers(game);
      
      if (activePlayers.length <= 1) {
        //everyone folded, resolve showdown
        resolveShowdown(game);
      } else if (game.phase === 'river') {
        //river betting complete, move to showdown
        resolveShowdown(game);
      } else {
        //progress to next phase
        progressPhase(game);
      }
    } else {
      //move to next active player
      const nextIndex = findNextActivePlayer(game, game.currentPlayerIndex);
      if (nextIndex !== -1) {
        game.currentPlayerIndex = nextIndex;
        game.players[nextIndex].isActionRequired = true;
      }
    }

    await game.save();
    await syncUserBalances(game);

    //broadcast updated game state to all players in the lobby room
    io.to(`lobby-${game.lobbyId}`).emit('game-state-update', game);

    //if a hand just ended, notify players and schedule next hand in 5s
    if (game.phase === 'hand-completed') {
      io.to(`lobby-${game.lobbyId}`).emit('hand-completed', {
        winner: game.winner,
        players: game.players,
      });
      setTimeout(() => startNextHand(gameId, io), 5000);
    }

    res.json(game);
  } catch (error) {
    console.error('Error handling action:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

return router;
};
