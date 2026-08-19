import { useEffect, useState } from 'react';
import Card from './Card';
import { getCurrentHandLabel } from '../utils/handEvaluator';

function PokerTable({ game, currentUserCards }) {
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 768);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (!game) {
    return <div className="page-card">Loading game...</div>
  }

  const currentUserHandLabel = getCurrentHandLabel(currentUserCards, game.communityCards);

  //calculate seat positions around the table (circular)
  const numPlayers = game.players.length;
  const seatAngles = game.players.map((_, i) => (i / numPlayers) * 360);

  const communityCardSize = isMobile ? 'sm' : 'md';
  const handCardSize = isMobile ? 'sm' : 'md';

  return (
    <div style={styles.container}>
      <div style={{ ...styles.tableContainer, ...(isMobile ? styles.tableContainerMobile : {}) }}>
        {/* Poker Table */}
        <div style={styles.table}>
          {/* Community Cards */}
          <div style={{ ...styles.communityCards, ...(isMobile ? styles.communityCardsMobile : {}) }}>
            <div style={{ ...styles.cardsRow, ...(isMobile ? styles.cardsRowMobile : {}) }}>
              {game.communityCards.map((card, i) => (
                <Card key={i} card={card} size={communityCardSize} />
              ))}
              {/* Empty slots if fewer than 5 community cards */}
              {Array.from({ length: 5 - game.communityCards.length }).map((_, i) => (
                <Card key={`empty-${i}`} size={communityCardSize} />
              ))}
            </div>
          </div>

          {/* Pot Display */}
          <div style={{ ...styles.potDisplay, ...(isMobile ? styles.potDisplayMobile : {}) }}>
            <p style={{ margin: '0.3rem 0', fontSize: isMobile ? '0.72rem' : '0.9rem', color: '#94a3b8' }}>Pot</p>
            <p style={{ margin: 0, fontSize: isMobile ? '1.15rem' : '1.5rem', fontWeight: 700, color: '#fbbf24' }}>
              ${game.pot}
            </p>
          </div>

          {/* Player Seats */}
          {game.players.map((player, index) => {
            const angle = seatAngles[index];
            const isCurrentPlayer = game.currentPlayerIndex === index && !game.bettingComplete;
            const isFolded = player.status === 'folded';
            const isAllIn = player.status === 'all-in';
            
            return (
              <div
                key={player.userId}
                style={{
                  ...styles.playerSeat,
                  ...(isMobile ? styles.playerSeatMobile : {}),
                  ...getPositionFromAngle(angle, isMobile),
                  border: isCurrentPlayer ? '3px solid #fbbf24' : isFolded ? '2px solid #ef4444' : isAllIn ? '2px solid #a855f7' : '2px solid rgba(148, 163, 184, 0.3)',
                  opacity: isFolded ? 0.6 : 1,
                }}
              >
                <div style={styles.playerInfo}>
                  <p style={{ margin: 0, fontWeight: 600, fontSize: isMobile ? '0.72rem' : '0.9rem' }}>
                    {player.username}
                  </p>
                  <p style={{ margin: '0.15rem 0 0', color: '#cbd5e1', fontSize: isMobile ? '0.66rem' : '0.8rem' }}>
                    ${player.chipStack}
                  </p>
                  {player.currentBet > 0 && (
                    <p style={{ margin: '0.15rem 0 0', color: '#fbbf24', fontSize: isMobile ? '0.64rem' : '0.8rem' }}>
                      {isMobile ? `B: $${player.currentBet}` : `Bet: $${player.currentBet}`}
                    </p>
                  )}
                  {isFolded && (
                    <p style={{ margin: '0.15rem 0 0', color: '#ef4444', fontSize: isMobile ? '0.6rem' : '0.75rem', fontWeight: 600 }}>
                      FOLDED
                    </p>
                  )}
                  {isAllIn && (
                    <p style={{ margin: '0.15rem 0 0', color: '#a855f7', fontSize: isMobile ? '0.6rem' : '0.75rem', fontWeight: 600 }}>
                      ALL-IN
                    </p>
                  )}
                </div>
                {isCurrentPlayer && (
                  <div style={{ ...styles.currentIndicator, ...(isMobile ? styles.currentIndicatorMobile : {}) }}>●</div>
                )}
              </div>
            );
          })}
        </div>

        {/* Your Hand */}
        <div style={styles.yourHand}>
          <p style={{ margin: '0 0 0.6rem', color: '#94a3b8', fontSize: isMobile ? '0.82rem' : '0.9rem' }}>Your Hand</p>
          <div style={{ ...styles.cardsRow, ...(isMobile ? styles.cardsRowMobile : {}) }}>
            {currentUserCards.map((card, i) => (
              <Card key={i} card={card} size={handCardSize} />
            ))}
          </div>
          <p style={{ ...styles.handStrengthLabel, ...(isMobile ? styles.handStrengthLabelMobile : {}) }}>{currentUserHandLabel}</p>
        </div>
      </div>
    </div>
  );
}

function getPositionFromAngle(angle, isMobile) {
  //use % radii so players hug the elliptical 16:9 table edge regardless of screen size
  const radian = (angle * Math.PI) / 180;
  const xRadius = isMobile ? 43 : 37;
  const yRadius = isMobile ? 35 : 30;
  const xPct = (Math.cos(radian) * xRadius).toFixed(2);
  const yPct = (Math.sin(radian) * yRadius).toFixed(2);

  return {
    position: 'absolute',
    left: `calc(50% + ${xPct}%)`,
    top: `calc(50% + ${yPct}%)`,
    transform: 'translate(-50%, -50%)',
  };
}

const styles = {
  container: {
    width: '100%',
    height: 'auto',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '0.25rem 0',
  },
  tableContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.8rem',
    width: '100%',
    maxWidth: '860px',
  },
  tableContainerMobile: {
    gap: '0.55rem',
  },
  table: {
    position: 'relative',
    width: '100%',
    aspectRatio: '16 / 9',
    background: 'radial-gradient(ellipse at center, rgba(34, 197, 94, 0.1) 0%, rgba(20, 83, 45, 0.3) 100%)',
    border: '3px solid rgba(34, 197, 94, 0.3)',
    borderRadius: '50%',
  },
  communityCards: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '0.6rem',
    zIndex: 10,
    background: 'rgba(10, 20, 40, 0.55)',
    padding: '0.75rem 1.1rem',
    borderRadius: '12px',
    backdropFilter: 'blur(4px)',
    boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
  },
  communityCardsMobile: {
    gap: '0.3rem',
    padding: '0.45rem 0.55rem',
    borderRadius: '10px',
  },
  cardsRow: {
    display: 'flex',
    gap: '0.75rem',
    justifyContent: 'center',
  },
  cardsRowMobile: {
    gap: '0.42rem',
  },

  potDisplay: {
    position: 'absolute',
    bottom: '15%',
    left: '50%',
    transform: 'translateX(-50%)',
    textAlign: 'center',
  },
  potDisplayMobile: {
    bottom: '11%',
  },
  playerSeat: {
    width: '92px',
    padding: '0.7rem',
    borderRadius: '12px',
    background: 'rgba(15, 23, 42, 0.8)',
    textAlign: 'center',
    transition: 'all 0.3s',
    zIndex: 5,
  },
  playerSeatMobile: {
    width: '74px',
    padding: '0.4rem',
    borderRadius: '10px',
  },
  playerInfo: {
    fontSize: '0.85rem',
  },
  currentIndicator: {
    marginTop: '0.5rem',
    fontSize: '1.2rem',
    color: '#fbbf24',
    animation: 'pulse 1.5s infinite',
  },
  currentIndicatorMobile: {
    marginTop: '0.2rem',
    fontSize: '0.9rem',
  },
  yourHand: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
  },
  handStrengthLabel: {
    margin: '0.75rem 0 0',
    fontSize: '1rem',
    fontWeight: 700,
    letterSpacing: '0.02em',
    color: '#fbbf24',
  },
  handStrengthLabelMobile: {
    marginTop: '0.45rem',
    fontSize: '0.9rem',
  },
};

export default PokerTable;
