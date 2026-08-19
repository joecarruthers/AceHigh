const {
  createDeck,
  dealCards,
  rankToValue,
  evaluateHand,
  determineWinner,
  calculateSidePotPayouts,
  HAND_RANKS,
} = require('./poker');

describe('card utilities', () => {
  test('createDeck returns 52 unique cards', () => {
    const deck = createDeck();

    expect(deck).toHaveLength(52);
    expect(new Set(deck).size).toBe(52);
    expect(deck.every((card) => /^[2-9TJQKA][HDCS]$/.test(card))).toBe(true);
  });

  test('dealCards removes cards from the top of the deck', () => {
    const deck = ['AH', 'KD', 'QC', 'JS'];
    const dealt = dealCards(deck, 2);

    expect(dealt).toEqual(['AH', 'KD']);
    expect(deck).toEqual(['QC', 'JS']);
  });

  test('rankToValue maps face cards and ace correctly', () => {
    expect(rankToValue('T')).toBe(10);
    expect(rankToValue('K')).toBe(13);
    expect(rankToValue('A')).toBe(14);
  });
});

describe('evaluateHand', () => {
  test('returns high card when fewer than five total cards are available', () => {
    const result = evaluateHand(['AS', 'KD'], ['3H']);

    expect(result.handType).toBe(HAND_RANKS.HIGH_CARD);
    expect(result.kickers).toEqual([14, 13, 3]);
  });

  test('picks the best 5-card hand out of 7 cards', () => {
    const result = evaluateHand(['AH', 'AD'], ['AC', 'KH', 'KD', '2S', '3C']);

    expect(result.handType).toBe(HAND_RANKS.FULL_HOUSE);
    expect(result.kickers).toEqual([14, 13]);
  });

  test('detects ace-low straight and normalizes kickers', () => {
    const result = evaluateHand(['AH', '2D'], ['3S', '4C', '5H', 'KD', 'QC']);

    expect(result.handType).toBe(HAND_RANKS.STRAIGHT);
    expect(result.kickers).toEqual([5, 4, 3, 2, 1]);
  });

  test('detects straight flush correctly', () => {
    const result = evaluateHand(['9H', 'TH'], ['JH', 'QH', 'KH', '2C', '3D']);

    expect(result.handType).toBe(HAND_RANKS.STRAIGHT_FLUSH);
    expect(result.kickers).toEqual([13, 12, 11, 10, 9]);
  });

  test('uses kickers to break ties within the same hand category', () => {
    const higherKickerPair = evaluateHand(['AH', 'AD'], ['KC', '7S', '3D', '2H', '9C']);
    const lowerKickerPair = evaluateHand(['AS', 'AC'], ['QC', '7D', '3H', '2C', '9D']);

    expect(higherKickerPair.handType).toBe(HAND_RANKS.ONE_PAIR);
    expect(lowerKickerPair.handType).toBe(HAND_RANKS.ONE_PAIR);
    expect(higherKickerPair.score).toBeGreaterThan(lowerKickerPair.score);
  });

  test('ensures higher hand categories outrank lower ones', () => {
    const flushHand = evaluateHand(['AH', 'JH'], ['2H', '6H', '9H', 'KD', '3C']);
    const straightHand = evaluateHand(['9C', 'TH'], ['JD', 'QS', 'KC', '2D', '3H']);

    expect(flushHand.handType).toBe(HAND_RANKS.FLUSH);
    expect(straightHand.handType).toBe(HAND_RANKS.STRAIGHT);
    expect(flushHand.score).toBeGreaterThan(straightHand.score);
  });

  test('detects four of a kind from full 7-card set', () => {
    const result = evaluateHand(['AH', 'AD'], ['AC', 'AS', '2D', '7H', '9C']);

    expect(result.handType).toBe(HAND_RANKS.FOUR_OF_A_KIND);
    expect(result.kickers[0]).toBe(14);
  });

  test('detects two pair and keeps highest pair first in kickers', () => {
    const result = evaluateHand(['KH', 'KD'], ['QC', 'QS', '3D', '2C', '9H']);

    expect(result.handType).toBe(HAND_RANKS.TWO_PAIR);
    expect(result.kickers).toEqual([13, 12, 9]);
  });

  test('detects three of a kind when no better hand is available', () => {
    const result = evaluateHand(['8H', '8D'], ['8C', 'KS', 'QH', '3D', '2S']);

    expect(result.handType).toBe(HAND_RANKS.THREE_OF_A_KIND);
    expect(result.kickers).toContain(8);
  });

  test('selects a flush over a lower straight from the same seven cards', () => {
    const result = evaluateHand(['AH', 'JH'], ['2H', '3H', '4H', '5C', '6D']);

    expect(result.handType).toBe(HAND_RANKS.FLUSH);
  });

  test('treats equal flushes as a tie with identical score', () => {
    const playerOne = evaluateHand(['2C', '3D'], ['AH', 'KH', 'QH', 'JH', '9H']);
    const playerTwo = evaluateHand(['4S', '5D'], ['AH', 'KH', 'QH', 'JH', '9H']);

    expect(playerOne.handType).toBe(HAND_RANKS.FLUSH);
    expect(playerTwo.handType).toBe(HAND_RANKS.FLUSH);
    expect(playerOne.score).toBe(playerTwo.score);
    expect(playerOne.kickers).toEqual(playerTwo.kickers);
  });

  test('ranks a higher straight above a lower straight', () => {
    const sixHighStraight = evaluateHand(['6S', '9D'], ['2C', '3H', '4D', '5C', 'KH']);
    const wheelStraight = evaluateHand(['AH', '9C'], ['2D', '3S', '4H', '5D', 'KC']);

    expect(sixHighStraight.handType).toBe(HAND_RANKS.STRAIGHT);
    expect(wheelStraight.handType).toBe(HAND_RANKS.STRAIGHT);
    expect(sixHighStraight.score).toBeGreaterThan(wheelStraight.score);
  });

  test('uses best five cards when board already has a strong made hand', () => {
    const playerOne = evaluateHand(['2C', '3D'], ['AH', 'KH', 'QH', 'JH', 'TH']);
    const playerTwo = evaluateHand(['AS', 'AD'], ['AH', 'KH', 'QH', 'JH', 'TH']);

    expect(playerOne.handType).toBe(HAND_RANKS.STRAIGHT_FLUSH);
    expect(playerTwo.handType).toBe(HAND_RANKS.STRAIGHT_FLUSH);
    expect(playerOne.score).toBe(playerTwo.score);
  });

  describe('table-driven fixtures', () => {
    const fixtures = [
      {
        name: 'high card only',
        holeCards: ['AS', '7D'],
        communityCards: ['2C', '5H', '9D', 'JC', '3S'],
        expectedType: HAND_RANKS.HIGH_CARD,
        expectedKickerPrefix: [14, 11, 9],
      },
      {
        name: 'one pair from hole card match',
        holeCards: ['KH', 'KD'],
        communityCards: ['2C', '5H', '9D', 'JC', '3S'],
        expectedType: HAND_RANKS.ONE_PAIR,
        expectedKickerPrefix: [13],
      },
      {
        name: 'two pair with board pair and hole pair',
        holeCards: ['QH', 'QD'],
        communityCards: ['9C', '9D', '2S', '5H', 'KC'],
        expectedType: HAND_RANKS.TWO_PAIR,
        expectedKickerPrefix: [12, 9],
      },
      {
        name: 'three of a kind',
        holeCards: ['8H', '8D'],
        communityCards: ['8C', '2S', '5H', 'KD', 'QC'],
        expectedType: HAND_RANKS.THREE_OF_A_KIND,
        expectedKickerPrefix: [13, 12, 8],
      },
      {
        name: 'straight',
        holeCards: ['9H', 'TD'],
        communityCards: ['JS', 'QC', 'KD', '2H', '3C'],
        expectedType: HAND_RANKS.STRAIGHT,
        expectedKickerPrefix: [13],
      },
      {
        name: 'flush',
        holeCards: ['AH', '4H'],
        communityCards: ['2H', '6H', '9H', 'KS', 'QD'],
        expectedType: HAND_RANKS.FLUSH,
        expectedKickerPrefix: [14, 9, 6],
      },
      {
        name: 'full house',
        holeCards: ['AH', 'AD'],
        communityCards: ['AC', 'KD', 'KS', '2H', '3C'],
        expectedType: HAND_RANKS.FULL_HOUSE,
        expectedKickerPrefix: [14, 13],
      },
      {
        name: 'four of a kind',
        holeCards: ['5H', '5D'],
        communityCards: ['5C', '5S', 'AH', 'KD', '2C'],
        expectedType: HAND_RANKS.FOUR_OF_A_KIND,
        expectedKickerPrefix: [5],
      },
      {
        name: 'straight flush',
        holeCards: ['9H', 'TH'],
        communityCards: ['JH', 'QH', 'KH', '2C', '3D'],
        expectedType: HAND_RANKS.STRAIGHT_FLUSH,
        expectedKickerPrefix: [13, 12, 11],
      },
    ];

    test.each(fixtures)('$name', ({ holeCards, communityCards, expectedType, expectedKickerPrefix }) => {
      const result = evaluateHand(holeCards, communityCards);

      expect(result.handType).toBe(expectedType);
      expect(result.kickers.slice(0, expectedKickerPrefix.length)).toEqual(expectedKickerPrefix);
    });

    const comparisonFixtures = [
      {
        name: 'pair of aces beats pair of kings',
        better: {
          holeCards: ['AH', 'AD'],
          communityCards: ['KC', '7S', '3D', '2H', '9C'],
        },
        worse: {
          holeCards: ['KH', 'KD'],
          communityCards: ['QC', '7D', '3H', '2C', '9D'],
        },
      },
      {
        name: 'flush beats straight',
        better: {
          holeCards: ['AH', 'JH'],
          communityCards: ['2H', '6H', '9H', 'KD', '3C'],
        },
        worse: {
          holeCards: ['9C', 'TH'],
          communityCards: ['JD', 'QS', 'KC', '2D', '3H'],
        },
      },
      {
        name: 'straight flush beats four of a kind',
        better: {
          holeCards: ['9H', 'TH'],
          communityCards: ['JH', 'QH', 'KH', '2C', '3D'],
        },
        worse: {
          holeCards: ['AH', 'AD'],
          communityCards: ['AC', 'AS', '2D', '7H', '9C'],
        },
      },
    ];

    test.each(comparisonFixtures)('$name', ({ better, worse }) => {
      const betterResult = evaluateHand(better.holeCards, better.communityCards);
      const worseResult = evaluateHand(worse.holeCards, worse.communityCards);

      expect(betterResult.score).toBeGreaterThan(worseResult.score);
    });
  });
});

describe('determineWinner', () => {
  test('returns the player id with the highest score', () => {
    const hands = {
      alice: evaluateHand(['AH', 'AD'], ['KC', '7S', '3D', '2H', '9C']),
      bob: evaluateHand(['QH', 'QD'], ['KC', '7S', '3D', '2H', '9C']),
      carol: evaluateHand(['9H', '8H'], ['7H', '6H', '2H', 'KS', 'QD']),
    };

    const winner = determineWinner(hands);
    expect(winner).toBe('carol');
  });

  test('returns the first encountered player when scores are tied', () => {
    const tiedOne = evaluateHand(['2C', '3D'], ['AH', 'KH', 'QH', 'JH', '9H']);
    const tiedTwo = evaluateHand(['4S', '5D'], ['AH', 'KH', 'QH', 'JH', '9H']);
    const hands = {
      first: tiedOne,
      second: tiedTwo,
    };

    const winner = determineWinner(hands);
    expect(winner).toBe('first');
  });
});

describe('calculateSidePotPayouts', () => {
  test('splits a tied pot evenly between players with identical flushes', () => {
    const players = [
      {
        userId: 'p1',
        username: 'p1',
        holeCards: ['2C', '3D'],
        status: 'active',
        totalBetThisRound: 0,
        currentBet: 100,
      },
      {
        userId: 'p2',
        username: 'p2',
        holeCards: ['4S', '5D'],
        status: 'active',
        totalBetThisRound: 0,
        currentBet: 100,
      },
    ];
    const communityCards = ['AH', 'KH', 'QH', 'JH', '9H'];

    const { payouts, sidePots } = calculateSidePotPayouts(players, communityCards);

    expect(payouts.get('p1')).toBe(100);
    expect(payouts.get('p2')).toBe(100);
    expect(sidePots).toHaveLength(1);
    expect(sidePots[0].amount).toBe(200);
  });

  test('awards main and side pots correctly when one player is all-in', () => {
    const players = [
      {
        userId: 'short',
        username: 'short',
        holeCards: ['3C', '4C'],
        status: 'all-in',
        totalBetThisRound: 0,
        currentBet: 50,
      },
      {
        userId: 'deepA',
        username: 'deepA',
        holeCards: ['AH', 'AD'],
        status: 'active',
        totalBetThisRound: 0,
        currentBet: 100,
      },
      {
        userId: 'deepB',
        username: 'deepB',
        holeCards: ['QH', 'QS'],
        status: 'active',
        totalBetThisRound: 0,
        currentBet: 100,
      },
    ];
    const communityCards = ['2H', '7D', '9C', 'JS', 'KD'];

    const { payouts, sidePots } = calculateSidePotPayouts(players, communityCards);

    expect(payouts.get('deepA')).toBe(250);
    expect(payouts.get('deepB') || 0).toBe(0);
    expect(payouts.get('short') || 0).toBe(0);
    expect(sidePots).toHaveLength(2);
    expect(sidePots[0].amount).toBe(150);
    expect(sidePots[1].amount).toBe(100);
  });

  test('keeps folded contributors in pot amount but not in winner eligibility', () => {
    const players = [
      {
        userId: 'winner',
        username: 'winner',
        holeCards: ['AH', 'AD'],
        status: 'active',
        totalBetThisRound: 0,
        currentBet: 100,
      },
      {
        userId: 'folded',
        username: 'folded',
        holeCards: ['KH', 'KD'],
        status: 'folded',
        totalBetThisRound: 0,
        currentBet: 100,
      },
      {
        userId: 'loser',
        username: 'loser',
        holeCards: ['QH', 'QD'],
        status: 'active',
        totalBetThisRound: 0,
        currentBet: 100,
      },
    ];
    const communityCards = ['2C', '7D', '9S', 'JS', 'KD'];

    const { payouts, sidePots } = calculateSidePotPayouts(players, communityCards);

    expect(sidePots).toHaveLength(1);
    expect(sidePots[0].amount).toBe(300);
    expect(payouts.get('winner')).toBe(300);
    expect(payouts.get('folded') || 0).toBe(0);
  });

  test('distributes odd remainder chips one-by-one to tied winners', () => {
    const players = [
      {
        userId: 'p1',
        username: 'p1',
        holeCards: ['2C', '3D'],
        status: 'active',
        totalBetThisRound: 0,
        currentBet: 5,
      },
      {
        userId: 'p2',
        username: 'p2',
        holeCards: ['4S', '5D'],
        status: 'active',
        totalBetThisRound: 0,
        currentBet: 5,
      },
      {
        userId: 'deadmoney',
        username: 'deadmoney',
        holeCards: ['8C', '9D'],
        status: 'folded',
        totalBetThisRound: 0,
        currentBet: 1,
      },
    ];
    const communityCards = ['AH', 'KH', 'QH', 'JH', '9H'];

    const { payouts, sidePots } = calculateSidePotPayouts(players, communityCards);

    expect(sidePots[0].amount).toBe(3);
    expect(sidePots[1].amount).toBe(8);
    expect(payouts.get('p1')).toBe(6);
    expect(payouts.get('p2')).toBe(5);
  });

  test('returns empty payouts when there are no contributions', () => {
    const players = [
      {
        userId: 'p1',
        username: 'p1',
        holeCards: ['AH', 'AD'],
        status: 'active',
        totalBetThisRound: 0,
        currentBet: 0,
      },
    ];

    const { payouts, sidePots } = calculateSidePotPayouts(players, ['2C', '3D', '4S', '5H', '6C']);

    expect(payouts.size).toBe(0);
    expect(sidePots).toEqual([]);
  });

  test('handles all-in tiers where short stack wins main and deep stack wins side', () => {
    const players = [
      {
        userId: 'short',
        username: 'short',
        holeCards: ['AH', 'AD'],
        status: 'all-in',
        totalBetThisRound: 0,
        currentBet: 50,
      },
      {
        userId: 'deepA',
        username: 'deepA',
        holeCards: ['KH', 'KD'],
        status: 'active',
        totalBetThisRound: 0,
        currentBet: 100,
      },
      {
        userId: 'deepB',
        username: 'deepB',
        holeCards: ['QH', 'QS'],
        status: 'active',
        totalBetThisRound: 0,
        currentBet: 100,
      },
    ];
    const communityCards = ['2C', '7D', '9S', 'JS', '3C'];

    const { payouts, sidePots } = calculateSidePotPayouts(players, communityCards);

    expect(sidePots).toHaveLength(2);
    expect(sidePots[0].amount).toBe(150);
    expect(sidePots[1].amount).toBe(100);
    expect(payouts.get('short')).toBe(150);
    expect(payouts.get('deepA')).toBe(100);
    expect(payouts.get('deepB') || 0).toBe(0);
  });

  test('returns empty payouts when all contributors are folded', () => {
    const players = [
      {
        userId: 'f1',
        username: 'f1',
        holeCards: ['AH', 'AD'],
        status: 'folded',
        totalBetThisRound: 0,
        currentBet: 40,
      },
      {
        userId: 'f2',
        username: 'f2',
        holeCards: ['KH', 'KD'],
        status: 'folded',
        totalBetThisRound: 0,
        currentBet: 40,
      },
    ];

    const { payouts, sidePots } = calculateSidePotPayouts(players, ['2C', '3D', '4H', '5S', '6C']);

    expect(payouts.size).toBe(0);
    expect(sidePots).toEqual([]);
  });
});
