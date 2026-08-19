import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import PokerTable from '../components/PokerTable';
import { getGame, playerAction } from '../api/games';
import { leaveLobby as leaveLobbyApi } from '../api/lobbies';

function Game() {
  const { id: lobbyId } = useParams();
  const navigate = useNavigate();
  const { auth } = useAuth();
  const { connected, joinLobby, leaveLobby, on, off } = useSocket();

  const [game, setGame] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isMyTurn, setIsMyTurn] = useState(false);
  const [actionInProgress, setActionInProgress] = useState(false);
  const [callAmount, setCallAmount] = useState(0);
  const [raiseAmount, setRaiseAmount] = useState(0);
  const [gameEnded, setGameEnded] = useState(false);
  const [handWinner, setHandWinner] = useState(null);

  //join the lobby socket room so we receive game-state-update broadcasts
  useEffect(() => {
    if (lobbyId && auth.userId) {
      joinLobby(lobbyId, auth.userId);
      return () => leaveLobby(lobbyId);
    }
  }, [lobbyId, auth.userId]);

  //fetch initial game state
  useEffect(() => {
    const fetchGame = async () => {
      try {
        setLoading(true);
        const gameData = await getGame(auth.token, lobbyId);
        setGame(gameData);
        checkCurrentPlayerAction(gameData);
      } catch (err) {
        console.error('Error fetching game:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (lobbyId && auth.userId) {
      fetchGame();
    }
  }, [lobbyId, auth.userId]);

  //socket.io listeners for real-time game updates
  useEffect(() => {
    if (!connected) return;

    const handleGameStateUpdate = (updatedGame) => {
      setGame(updatedGame);
      checkCurrentPlayerAction(updatedGame);
      //clear between-hand overlay when a new hand starts
      if (updatedGame.phase === 'pre-flop') {
        setHandWinner(null);
      }
    };

    const handleGameCompleted = (result) => {
      setGame(prev => ({ ...prev, ...result }));
      setHandWinner(null);
      setGameEnded(true);
    };

    const handleHandCompleted = (result) => {
      setHandWinner(result.winner);
    };

    const handlePlayerBroke = ({ userId: brokeUserId }) => {
      if (brokeUserId === auth.userId) {
        alert('You ran out of chips and have been eliminated!');
        navigate('/lobbies');
      }
    };

    on('game-state-update', handleGameStateUpdate);
    on('game-completed', handleGameCompleted);
    on('hand-completed', handleHandCompleted);
    on('player-broke', handlePlayerBroke);

    return () => {
      off('game-state-update', handleGameStateUpdate);
      off('game-completed', handleGameCompleted);
      off('hand-completed', handleHandCompleted);
      off('player-broke', handlePlayerBroke);
    };
  }, [connected]);

  const checkCurrentPlayerAction = (gameData) => {
    const currentPlayer = gameData.players[gameData.currentPlayerIndex];
    const isCurrentUserTurn = currentPlayer && currentPlayer.userId === auth.userId;
    setIsMyTurn(isCurrentUserTurn && !gameData.bettingComplete && gameData.phase !== 'completed' && gameData.phase !== 'hand-completed');

    //calculate call amount
    if (isCurrentUserTurn) {
      const maxBet = Math.max(...gameData.players.map(p => p.currentBet || 0));
      const minRaiseTo = Math.max(maxBet + gameData.bigBlind, (currentPlayer.currentBet || 0) + 1);
      const playerMaxBet = (currentPlayer.chipStack || 0) + (currentPlayer.currentBet || 0);
      setCallAmount(Math.max(0, maxBet - (currentPlayer.currentBet || 0)));
      setRaiseAmount(Math.min(playerMaxBet, minRaiseTo));
    }

    //check if game is completed
    if (gameData.phase === 'completed' && !gameEnded) {
      setGameEnded(true);
    }
  };

  const handlePlayerAction = async (action, amount = 0) => {
    if (!game || !auth.token || actionInProgress) return;

    setActionInProgress(true);
    try {
      const updatedGame = await playerAction(auth.token, game._id, action, amount);
      setGame(updatedGame);
      checkCurrentPlayerAction(updatedGame);
    } catch (err) {
      setError(err.message);
    } finally {
      setActionInProgress(false);
    }
  };

  const handleExitGame = async () => {
    try {
      if (auth.token && lobbyId) {
        await leaveLobbyApi(auth.token, lobbyId);
      }
    } catch (err) {
      console.error('Error leaving game:', err);
    } finally {
      navigate('/lobbies');
    }
  };

  if (loading) {
    return <div style={styles.pageCard}>Loading game...</div>;
  }

  if (error) {
    return <div style={styles.pageCard}>Error: {error}</div>;
  }

  if (!game) {
    return <div style={styles.pageCard}>No game data found</div>;
  }

  //get current player's hole cards
  const currentPlayer = game.players.find(p => p.userId === auth.userId);
  const currentUserCards = currentPlayer?.holeCards || [];

  //calculate min and max valid raise targets
  const maxBet = Math.max(...game.players.map(p => p.currentBet || 0));
  const playerMaxBet = (currentPlayer?.chipStack || 0) + (currentPlayer?.currentBet || 0);
  const minRaiseTo = Math.max(maxBet + game.bigBlind, (currentPlayer?.currentBet || 0) + 1);

  //determine if actions are available
  const canCheck = (currentPlayer?.currentBet || 0) === maxBet;
  const canCall = (currentPlayer?.chipStack || 0) > 0;
  const canRaise = (currentPlayer?.chipStack || 0) > 0 && playerMaxBet >= minRaiseTo;
  const canAllIn = (currentPlayer?.chipStack || 0) > 0;

  return (
    <div style={styles.container}>
      {/* Top Status Bar */}
      <div style={styles.gameInfo}>
        <div style={styles.infoSection}>
          <span>Phase:</span>
          <span style={styles.infoValue}>{game.phase.toUpperCase()}</span>
        </div>
        <div style={styles.infoSection}>
          <span>Blinds:</span>
          <span style={styles.infoValue}>${game.smallBlind} / ${game.bigBlind}</span>
        </div>
        {game.winner && (
          <div style={styles.infoSection}>
            <span>Winner:</span>
            <span style={styles.infoValue}>{game.winner.username}</span>
          </div>
        )}
      </div>

      <PokerTable 
        game={game} 
        currentUserCards={currentUserCards}
      />

      {/* Action Buttons */}
      {isMyTurn && !game.bettingComplete && (
        <div style={styles.actionPanel}>
          <button 
            style={{ ...styles.button, ...styles.foldButton }}
            onClick={() => handlePlayerAction('fold')}
            disabled={actionInProgress}
          >
            Fold
          </button>
          {canCheck && (
            <button 
              style={{ ...styles.button, ...styles.checkButton }}
              onClick={() => handlePlayerAction('check')}
              disabled={actionInProgress}
            >
              Check
            </button>
          )}
          {!canCheck && canCall && (
            <button 
              style={{ ...styles.button, ...styles.callButton }}
              onClick={() => handlePlayerAction('call')}
              disabled={actionInProgress}
            >
              Call ${callAmount}
            </button>
          )}
          {canRaise && (
            <div style={styles.raiseControls}>
              <label style={styles.raiseLabel} htmlFor="raise-amount">Raise To</label>
              <input
                id="raise-amount"
                type="number"
                min={minRaiseTo}
                max={playerMaxBet}
                step={1}
                value={raiseAmount}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  if (Number.isNaN(next)) return;
                  setRaiseAmount(Math.min(playerMaxBet, Math.max(minRaiseTo, next)));
                }}
                style={styles.raiseInput}
                disabled={actionInProgress}
              />
              <button
                style={{ ...styles.button, ...styles.raiseButton }}
                onClick={() => {
                  const targetRaise = Math.min(playerMaxBet, Math.max(minRaiseTo, Number(raiseAmount) || minRaiseTo));
                  handlePlayerAction('raise', targetRaise);
                }}
                disabled={actionInProgress || raiseAmount < minRaiseTo || raiseAmount > playerMaxBet}
              >
                Raise
              </button>
            </div>
          )}
          {canAllIn && (
            <button 
              style={{ ...styles.button, ...styles.allInButton }}
              onClick={() => handlePlayerAction('all-in')}
              disabled={actionInProgress}
            >
              All In
            </button>
          )}
        </div>
      )}

      {/* Between-hand overlay */}
      {handWinner && !gameEnded && (
        <div style={styles.modal}>
          <div style={{ ...styles.modalContent, textAlign: 'center' }}>
            <h2 style={{ margin: '0 0 0.75rem', color: '#fbbf24' }}>Hand Complete!</h2>
            <p style={{ margin: '0 0 0.5rem', fontSize: '1.2rem', fontWeight: 600 }}>
              {handWinner.username} wins ${handWinner.amount}!
            </p>
            {handWinner.hand && (
              <p style={{ margin: '0 0 1rem', color: '#94a3b8' }}>Hand: {handWinner.hand}</p>
            )}
            <p style={{ color: '#64748b', fontSize: '0.9rem' }}>Next hand starting in 5 seconds...</p>
          </div>
        </div>
      )}

      {gameEnded && game.winner && (
        <div style={styles.modal}>
          <div style={styles.modalContent}>
            <h2 style={{ margin: '0 0 1rem', color: '#fbbf24' }}>🎉 Game Over!</h2>
            <p style={{ margin: '0 0 1rem', fontSize: '1.2rem', fontWeight: 600 }}>
              {game.winner.username} wins!
            </p>
            <div style={styles.resultInfo}>
              <p><strong>Pot Won:</strong> ${game.winner.amount}</p>
              {game.winner.hand && <p><strong>Hand:</strong> {game.winner.hand}</p>}
            </div>
            <div style={styles.playerChips}>
              <h3 style={{ marginTop: 0, marginBottom: '0.75rem' }}>Final Chip Stacks:</h3>
              {game.players.map(p => (
                <div key={p.userId} style={{ padding: '0.5rem', display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(148, 163, 184, 0.2)' }}>
                  <span>{p.username}</span>
                  <span style={{ fontWeight: 600, color: p.userId === game.winner.userId ? '#fbbf24' : '#cbd5e1' }}>
                    ${p.chipStack}
                  </span>
                </div>
              ))}
            </div>
            <button
              style={styles.returnButton}
              onClick={() => navigate(`/lobbies/${lobbyId}`)}
            >
              Return to Lobby
            </button>
          </div>
        </div>
      )}

      {(game.phase === 'completed' || game.phase === 'hand-completed') && !gameEnded && !handWinner && (
        <div style={styles.actionPanel}>
          <button 
            style={{ ...styles.button, ...styles.primaryButton }}
            onClick={() => navigate(`/lobbies/${lobbyId}`)}
          >
            Back to Lobby
          </button>
        </div>
      )}

      {/* Exit Game Button */}
      {game.phase !== 'completed' && game.phase !== 'hand-completed' && (
        <button 
          style={styles.exitButton}
          onClick={handleExitGame}
        >
          Exit Game
        </button>
      )}
    </div>
  );
}

const styles = {
  container: {
    width: '100%',
    minHeight: '100dvh',
    background: 'linear-gradient(135deg, #1a472a 0%, #0b1120 100%)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: '0.65rem',
    padding: '0.5rem 0.75rem 0.75rem',
    overflow: 'hidden',
  },
  pageCard: {
    background: 'rgba(15, 23, 42, 0.8)',
    border: '1px solid rgba(148, 163, 184, 0.2)',
    borderRadius: '12px',
    padding: '2rem',
    color: '#e2e8f0',
    textAlign: 'center',
  },
  gameInfo: {
    display: 'flex',
    gap: '1rem',
    justifyContent: 'center',
    marginTop: '0.25rem',
    padding: '0.55rem 0.8rem',
    background: 'rgba(15, 23, 42, 0.6)',
    borderRadius: '8px',
    flexWrap: 'wrap',
  },
  infoSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    color: '#cbd5e1',
  },
  infoValue: {
    fontWeight: 600,
    color: '#fbbf24',
  },
  actionPanel: {
    display: 'flex',
    gap: '0.75rem',
    justifyContent: 'center',
    marginTop: '0.3rem',
    padding: '0.65rem 0.8rem',
    background: 'rgba(15, 23, 42, 0.9)',
    border: '2px solid rgba(34, 197, 94, 0.3)',
    borderRadius: '12px',
    flexWrap: 'wrap',
  },
  raiseControls: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    background: 'rgba(15, 23, 42, 0.5)',
    padding: '0.5rem',
    borderRadius: '8px',
    border: '1px solid rgba(148, 163, 184, 0.2)',
  },
  raiseLabel: {
    color: '#cbd5e1',
    fontSize: '0.85rem',
    fontWeight: 600,
  },
  raiseInput: {
    width: '110px',
    padding: '0.55rem 0.6rem',
    borderRadius: '6px',
    border: '1px solid rgba(148, 163, 184, 0.4)',
    background: 'rgba(2, 6, 23, 0.8)',
    color: '#e2e8f0',
    fontWeight: 600,
  },
  button: {
    padding: '0.62rem 1.1rem',
    borderRadius: '8px',
    border: 'none',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '0.88rem',
    transition: 'all 0.2s',
  },
  foldButton: {
    background: '#ef4444',
    color: 'white',
  },
  checkButton: {
    background: '#6b7280',
    color: 'white',
  },
  callButton: {
    background: '#3b82f6',
    color: 'white',
  },
  raiseButton: {
    background: '#f59e0b',
    color: 'white',
  },
  allInButton: {
    background: '#a855f7',
    color: 'white',
  },
  primaryButton: {
    background: 'linear-gradient(135deg, #2563eb, #22c55e)',
    color: 'white',
  },
  exitButton: {
    marginTop: '0.2rem',
    padding: '0.62rem 1.2rem',
    background: 'rgba(148, 163, 184, 0.2)',
    color: '#cbd5e1',
    border: '1px solid rgba(148, 163, 184, 0.3)',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '0.9rem',
    transition: 'all 0.2s',
  },
  modal: {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    background: 'rgba(0, 0, 0, 0.7)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  modalContent: {
    background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95), rgba(20, 50, 40, 0.95))',
    border: '2px solid rgba(34, 197, 94, 0.4)',
    borderRadius: '16px',
    padding: '2rem',
    maxWidth: '500px',
    color: '#e2e8f0',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
  },
  resultInfo: {
    background: 'rgba(34, 197, 94, 0.1)',
    border: '1px solid rgba(34, 197, 94, 0.3)',
    borderRadius: '8px',
    padding: '1rem',
    marginBottom: '1rem',
  },
  playerChips: {
    background: 'rgba(15, 23, 42, 0.6)',
    border: '1px solid rgba(148, 163, 184, 0.2)',
    borderRadius: '8px',
    padding: '1rem',
    marginBottom: '1rem',
    maxHeight: '200px',
    overflowY: 'auto',
  },
  returnButton: {
    width: '100%',
    padding: '0.9rem',
    background: 'linear-gradient(135deg, #2563eb, #22c55e)',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '1rem',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
};

export default Game;
