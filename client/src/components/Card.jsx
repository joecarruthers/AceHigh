//card notation: rank + suit, e.g. "AS" = ace of spades, "TH" = ten of hearts
const SUIT_SYMBOLS = { H: '♥', D: '♦', C: '♣', S: '♠' };
const RANK_DISPLAY = {
  A: 'A', K: 'K', Q: 'Q', J: 'J', T: '10',
  '9': '9', '8': '8', '7': '7', '6': '6',
  '5': '5', '4': '4', '3': '3', '2': '2',
};
const RED_SUITS = new Set(['H', 'D']);

function Card({ card, size = 'md', faceDown = false }) {
  const sizeStyles = SIZE_MAP[size] || SIZE_MAP.md;

  if (faceDown) {
    return (
      <div style={{ ...styles.card, ...sizeStyles.card }}>
        <div style={styles.cardBack}>
          <div style={styles.cardBackPattern} />
        </div>
      </div>
    );
  }

  if (!card || card.length < 2) {
    return <div style={{ ...styles.card, ...sizeStyles.card, ...styles.emptyCard }} />;
  }

  //parse rank and suit — rank may be 1 or 2 chars (e.g. "T", "A", "2")
  const suit = card[card.length - 1].toUpperCase();
  const rankKey = card.slice(0, card.length - 1).toUpperCase();
  const rankLabel = RANK_DISPLAY[rankKey] || rankKey;
  const suitSymbol = SUIT_SYMBOLS[suit] || suit;
  const isRed = RED_SUITS.has(suit);
  const color = isRed ? '#dc2626' : '#1e293b';

  return (
    <div style={{ ...styles.card, ...sizeStyles.card }}>
      {/* Top-left rank + suit */}
      <div style={{ ...styles.corner, ...styles.cornerTop, ...sizeStyles.corner, color }}>
        <span style={styles.cornerRank}>{rankLabel}</span>
        <span style={styles.cornerSuit}>{suitSymbol}</span>
      </div>

      {/* Center suit */}
      <div style={{ ...styles.centerSuit, ...sizeStyles.centerSuit, color }}>
        {suitSymbol}
      </div>

      {/* Bottom-right rank + suit (rotated) */}
      <div style={{ ...styles.corner, ...styles.cornerBottom, ...sizeStyles.corner, color }}>
        <span style={styles.cornerRank}>{rankLabel}</span>
        <span style={styles.cornerSuit}>{suitSymbol}</span>
      </div>
    </div>
  );
}

const SIZE_MAP = {
  sm: {
    card:        { width: '45px', height: '62px', borderRadius: '6px' },
    corner:      { fontSize: '0.55rem', gap: '1px', padding: '3px 4px' },
    centerSuit:  { fontSize: '1.2rem' },
  },
  md: {
    card:        { width: '62px', height: '88px', borderRadius: '8px' },
    corner:      { fontSize: '0.7rem', gap: '1px', padding: '4px 5px' },
    centerSuit:  { fontSize: '1.8rem' },
  },
  lg: {
    card:        { width: '80px', height: '112px', borderRadius: '10px' },
    corner:      { fontSize: '0.85rem', gap: '1px', padding: '5px 6px' },
    centerSuit:  { fontSize: '2.4rem' },
  },
};

const styles = {
  card: {
    position: 'relative',
    background: '#fff',
    border: '1.5px solid #cbd5e1',
    boxShadow: '0 2px 6px rgba(0,0,0,0.35)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    userSelect: 'none',
    flexShrink: 0,
  },
  emptyCard: {
    background: 'rgba(255,255,255,0.07)',
    border: '2px dashed rgba(148,163,184,0.3)',
    boxShadow: 'none',
  },
  corner: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    lineHeight: 1,
    fontWeight: 700,
  },
  cornerTop: {
    top: 0,
    left: 0,
  },
  cornerBottom: {
    bottom: 0,
    right: 0,
    transform: 'rotate(180deg)',
  },
  cornerRank: {
    display: 'block',
  },
  cornerSuit: {
    display: 'block',
  },
  centerSuit: {
    lineHeight: 1,
    fontWeight: 400,
    pointerEvents: 'none',
  },
  cardBack: {
    width: '100%',
    height: '100%',
    borderRadius: 'inherit',
    background: 'linear-gradient(135deg, #1e40af 0%, #1d4ed8 50%, #1e3a8a 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cardBackPattern: {
    width: '75%',
    height: '75%',
    border: '2px solid rgba(255,255,255,0.35)',
    borderRadius: '4px',
    background:
      'repeating-linear-gradient(45deg, rgba(255,255,255,0.07) 0px, rgba(255,255,255,0.07) 2px, transparent 2px, transparent 8px)',
  },
};

export default Card;
