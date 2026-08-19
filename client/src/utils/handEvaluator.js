const RANK_VALUES = { '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, T: 10, J: 11, Q: 12, K: 13, A: 14 };

const HAND_TYPES = {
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

const HAND_TYPE_LABELS = {
  [HAND_TYPES.HIGH_CARD]: 'High Card',
  [HAND_TYPES.ONE_PAIR]: 'Pair',
  [HAND_TYPES.TWO_PAIR]: 'Two Pair',
  [HAND_TYPES.THREE_OF_A_KIND]: 'Three of a Kind',
  [HAND_TYPES.STRAIGHT]: 'Straight',
  [HAND_TYPES.FLUSH]: 'Flush',
  [HAND_TYPES.FULL_HOUSE]: 'Full House',
  [HAND_TYPES.FOUR_OF_A_KIND]: 'Four of a Kind',
  [HAND_TYPES.STRAIGHT_FLUSH]: 'Straight Flush',
};

function rankToValue(rank) {
  return RANK_VALUES[rank];
}

function getCombinations(cards, size) {
  const combinations = [];

  function recurse(start, current) {
    if (current.length === size) {
      combinations.push([...current]);
      return;
    }

    for (let i = start; i < cards.length; i++) {
      current.push(cards[i]);
      recurse(i + 1, current);
      current.pop();
    }
  }

  recurse(0, []);
  return combinations;
}

function analyzeCards(cards) {
  const rankCounts = {};
  const suitCounts = {};

  cards.forEach((card) => {
    const rank = card[0];
    const suit = card[1];
    rankCounts[rank] = (rankCounts[rank] || 0) + 1;
    suitCounts[suit] = (suitCounts[suit] || 0) + 1;
  });

  return { rankCounts, suitCounts };
}

function isFlush(fiveCards) {
  const { suitCounts } = analyzeCards(fiveCards);
  return Object.values(suitCounts).some((count) => count === 5);
}

function isStraight(fiveCards) {
  const values = fiveCards
    .map((card) => rankToValue(card[0]))
    .sort((a, b) => a - b);

  if (values[4] - values[0] === 4 && new Set(values).size === 5) {
    return true;
  }

  //a-2-3-4-5
  if (values[4] === 14 && values[0] === 2 && values[1] === 3 && values[2] === 4 && values[3] === 5) {
    return true;
  }

  return false;
}

function evaluateFiveCardHand(fiveCards) {
  const { rankCounts } = analyzeCards(fiveCards);
  const counts = Object.values(rankCounts).sort((a, b) => b - a);
  const countPattern = counts.join(',');

  const flush = isFlush(fiveCards);
  const straight = isStraight(fiveCards);

  let handType = HAND_TYPES.HIGH_CARD;

  if (flush && straight) {
    handType = HAND_TYPES.STRAIGHT_FLUSH;
  } else if (countPattern === '4,1') {
    handType = HAND_TYPES.FOUR_OF_A_KIND;
  } else if (countPattern === '3,2') {
    handType = HAND_TYPES.FULL_HOUSE;
  } else if (flush) {
    handType = HAND_TYPES.FLUSH;
  } else if (straight) {
    handType = HAND_TYPES.STRAIGHT;
  } else if (countPattern === '3,1,1') {
    handType = HAND_TYPES.THREE_OF_A_KIND;
  } else if (countPattern === '2,2,1') {
    handType = HAND_TYPES.TWO_PAIR;
  } else if (countPattern === '2,1,1,1') {
    handType = HAND_TYPES.ONE_PAIR;
  }

  return handType;
}

function evaluatePartialHand(cards) {
  const { rankCounts } = analyzeCards(cards);
  const counts = Object.values(rankCounts).sort((a, b) => b - a);

  if (counts[0] === 4) return HAND_TYPES.FOUR_OF_A_KIND;
  if (counts[0] === 3) return HAND_TYPES.THREE_OF_A_KIND;

  const pairCount = counts.filter((count) => count === 2).length;
  if (pairCount >= 2) return HAND_TYPES.TWO_PAIR;
  if (pairCount === 1) return HAND_TYPES.ONE_PAIR;

  return HAND_TYPES.HIGH_CARD;
}

export function getCurrentHandLabel(holeCards = [], communityCards = []) {
  const allCards = [...holeCards, ...communityCards].filter(Boolean);

  if (allCards.length === 0) {
    return 'No Cards';
  }

  if (allCards.length < 5) {
    const partialHandType = evaluatePartialHand(allCards);
    return HAND_TYPE_LABELS[partialHandType] || 'High Card';
  }

  const combinations = getCombinations(allCards, 5);
  let bestHandType = HAND_TYPES.HIGH_CARD;

  combinations.forEach((combo) => {
    const handType = evaluateFiveCardHand(combo);
    if (handType > bestHandType) {
      bestHandType = handType;
    }
  });

  return HAND_TYPE_LABELS[bestHandType] || 'High Card';
}
