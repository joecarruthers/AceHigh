//deck utility for poker
const SUITS = ['H', 'D', 'C', 'S']; //hearts, diamonds, clubs, spades
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const RANK_VALUES = { '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, 'T': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14 };

//hand rankings (higher = better)
const HAND_RANKS = {
  HIGH_CARD: 0,
  ONE_PAIR: 1,
  TWO_PAIR: 2,
  THREE_OF_A_KIND: 3,
  STRAIGHT: 4,
  FLUSH: 5,
  FULL_HOUSE: 6,
  FOUR_OF_A_KIND: 7,
  STRAIGHT_FLUSH: 8,
};

function createDeck() {
  const deck = [];
  for (let suit of SUITS) {
    for (let rank of RANKS) {
      deck.push(rank + suit);
    }
  }
  return shuffleDeck(deck);
}

function shuffleDeck(deck) {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function dealCards(deck, numCards) {
  return deck.splice(0, numCards);
}

function rankToValue(rank) {
  return RANK_VALUES[rank];
}

//get all possible 5-card combinations from 7 cards (2 hole + 5 community)
function getCombinations(cards, size) {
  const combinations = [];
  const recurse = (start, current) => {
    if (current.length === size) {
      combinations.push([...current]);
      return;
    }
    for (let i = start; i < cards.length; i++) {
      current.push(cards[i]);
      recurse(i + 1, current);
      current.pop();
    }
  };
  recurse(0, []);
  return combinations;
}

//get rank counts and suit counts from 5 cards
function analyzeHand(fiveCards) {
  const rankCounts = {};
  const suitCounts = {};
  
  fiveCards.forEach(card => {
    const rank = card[0];
    const suit = card[1];
    rankCounts[rank] = (rankCounts[rank] || 0) + 1;
    suitCounts[suit] = (suitCounts[suit] || 0) + 1;
  });
  
  return { rankCounts, suitCounts };
}

//check if hand is a flush
function isFlush(fiveCards) {
  const { suitCounts } = analyzeHand(fiveCards);
  return Object.values(suitCounts).some(count => count === 5);
}

//check if hand is a straight
function isStraight(fiveCards) {
  const values = fiveCards
    .map(card => rankToValue(card[0]))
    .sort((a, b) => a - b);
  
  //regular straight
  if (values[4] - values[0] === 4 && new Set(values).size === 5) {
    return true;
  }
  
  //ace-low straight (A-2-3-4-5)
  if (values[4] === 14 && values[0] === 2 && values[1] === 3 && values[2] === 4 && values[3] === 5) {
    return true;
  }
  
  return false;
}

//evaluate a single 5-card hand
function evaluateFiveCardHand(fiveCards) {
  const { rankCounts, suitCounts } = analyzeHand(fiveCards);
  const counts = Object.values(rankCounts).sort((a, b) => b - a);
  const countStr = counts.join(',');
  
  const isFlushHand = isFlush(fiveCards);
  const isStraightHand = isStraight(fiveCards);
  
  //determine hand type and get kicker values for tiebreaking
  let handType, kickers;
  
  if (isFlushHand && isStraightHand) {
    const values = fiveCards.map(card => rankToValue(card[0])).sort((a, b) => b - a);
    handType = HAND_RANKS.STRAIGHT_FLUSH;
    kickers = values;
  } else if (countStr === '4,1') {
    handType = HAND_RANKS.FOUR_OF_A_KIND;
    const sorted = Object.entries(rankCounts).sort((a, b) => b[1] - a[1]);
    kickers = [rankToValue(sorted[0][0]), rankToValue(sorted[1][0])];
  } else if (countStr === '3,2') {
    handType = HAND_RANKS.FULL_HOUSE;
    const sorted = Object.entries(rankCounts).sort((a, b) => b[1] - a[1]);
    kickers = [rankToValue(sorted[0][0]), rankToValue(sorted[1][0])];
  } else if (isFlushHand) {
    handType = HAND_RANKS.FLUSH;
    kickers = fiveCards.map(card => rankToValue(card[0])).sort((a, b) => b - a);
  } else if (isStraightHand) {
    handType = HAND_RANKS.STRAIGHT;
    let values = fiveCards.map(card => rankToValue(card[0])).sort((a, b) => b - a);
    //for ace-low straight, treat as 5-4-3-2-1
    if (values[0] === 14 && values[1] === 5) {
      values = [5, 4, 3, 2, 1];
    }
    kickers = values;
  } else if (countStr === '3,1,1') {
    handType = HAND_RANKS.THREE_OF_A_KIND;
    const sorted = Object.entries(rankCounts).sort((a, b) => b[1] - a[1]);
    kickers = sorted.map(([rank, _]) => rankToValue(rank)).sort((a, b) => b - a);
  } else if (countStr === '2,2,1') {
    handType = HAND_RANKS.TWO_PAIR;
    const pairs = Object.entries(rankCounts)
      .filter(([_, count]) => count === 2)
      .map(([rank, _]) => rankToValue(rank))
      .sort((a, b) => b - a);
    const kicker = Object.entries(rankCounts)
      .filter(([_, count]) => count === 1)
      .map(([rank, _]) => rankToValue(rank))[0];
    kickers = [...pairs, kicker];
  } else if (countStr === '2,1,1,1') {
    handType = HAND_RANKS.ONE_PAIR;
    const sorted = Object.entries(rankCounts).sort((a, b) => b[1] - a[1]);
    kickers = sorted.map(([rank, _]) => rankToValue(rank)).sort((a, b) => b - a);
  } else {
    handType = HAND_RANKS.HIGH_CARD;
    kickers = fiveCards.map(card => rankToValue(card[0])).sort((a, b) => b - a);
  }
  
  //return a score that can be compared
  //hand category must dominate kickers, so use a large multiplier
  const kickerScore = kickers.reduce((sum, k, i) => sum + (k * Math.pow(100, 4 - i)), 0);
  const score = handType * Math.pow(100, 5) + kickerScore;
  return { handType, kickers, score };
}

//full hand evaluation - finds best 5-card hand from hole cards + community cards
function evaluateHand(holeCards, communityCards) {
  const allCards = [...holeCards, ...communityCards];
  
  //if there is not 7 cards yet, just evaluate whats there
  if (allCards.length < 5) {
    const values = allCards.map(card => rankToValue(card[0])).sort((a, b) => b - a);
    return { handType: HAND_RANKS.HIGH_CARD, kickers: values };
  }
  
  //generate all 5-card combinations and find the best one
  const combinations = getCombinations(allCards, 5);
  let bestHand = null;
  
  combinations.forEach(combo => {
    const hand = evaluateFiveCardHand(combo);
    if (!bestHand || hand.score > bestHand.score) {
      bestHand = hand;
    }
  });
  
  return bestHand;
}

//determine winner from multiple hands
function determineWinner(playerHands) {
  let bestPlayer = null;
  let bestScore = -1;
  
  Object.entries(playerHands).forEach(([userId, hand]) => {
    if (hand.score > bestScore) {
      bestScore = hand.score;
      bestPlayer = userId;
    }
  });
  
  return bestPlayer;
}

function calculateSidePotPayouts(players, communityCards) {
  const contributions = players
    .map((player) => ({
      userId: player.userId,
      username: player.username,
      holeCards: player.holeCards || [],
      status: player.status,
      contribution: Number(player.totalBetThisRound || 0) + Number(player.currentBet || 0),
    }))
    .filter((player) => player.contribution > 0);

  const payouts = new Map();
  const sidePots = [];

  if (contributions.length === 0) {
    return { payouts, sidePots };
  }

  const levels = [...new Set(contributions.map((player) => player.contribution))].sort((a, b) => a - b);
  let previousLevel = 0;

  for (const level of levels) {
    const potContributors = contributions.filter((player) => player.contribution >= level);
    const potAmount = (level - previousLevel) * potContributors.length;
    previousLevel = level;

    if (potAmount <= 0) continue;

    const eligiblePlayers = potContributors.filter((player) => player.status !== 'folded');
    if (eligiblePlayers.length === 0) continue;

    let bestScore = -1;
    let winningPlayers = [];

    eligiblePlayers.forEach((player) => {
      const hand = evaluateHand(player.holeCards, communityCards);
      if (hand.score > bestScore) {
        bestScore = hand.score;
        winningPlayers = [player];
      } else if (hand.score === bestScore) {
        winningPlayers.push(player);
      }
    });

    const baseShare = Math.floor(potAmount / winningPlayers.length);
    let remainder = potAmount % winningPlayers.length;

    winningPlayers.forEach((player) => {
      const extraChip = remainder > 0 ? 1 : 0;
      remainder = Math.max(0, remainder - 1);
      const award = baseShare + extraChip;
      const key = player.userId.toString();
      payouts.set(key, (payouts.get(key) || 0) + award);
    });

    sidePots.push({
      amount: potAmount,
      eligiblePlayers: winningPlayers.map((player) => player.userId),
    });
  }

  return { payouts, sidePots };
}

module.exports = {
  createDeck,
  shuffleDeck,
  dealCards,
  rankToValue,
  evaluateHand,
  determineWinner,
  calculateSidePotPayouts,
  HAND_RANKS,
};
