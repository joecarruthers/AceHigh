import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useSocket } from '../contexts/SocketContext'
import {
  getLobby,
  updateLobbySettings,
  kickPlayer,
  startGame,
  deleteLobby,
} from '../api/lobbies'
import { createGame } from '../api/games'

function LobbyDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { auth } = useAuth()
  const { joinLobby, leaveLobby, on, off } = useSocket()
  const [lobby, setLobby] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingSettings, setEditingSettings] = useState(false)
  const [settings, setSettings] = useState({})
  const [saving, setSaving] = useState(false)
  const [acting, setActing] = useState(false)

  useEffect(() => {
    fetchLobby()
  }, [id])

  useEffect(() => {
    if (id && auth.userId) {
      joinLobby(id, auth.userId)

      const handlePlayerJoined = () => {
        fetchLobby()
      }

      const handlePlayerLeft = () => {
        fetchLobby()
      }

      const handleLobbyUpdated = (data) => {
        setLobby((prev) => ({ ...prev, ...data }))

        if (data?.status === 'playing') {
          navigate(`/lobbies/${id}/game`)
        }
      }

      const handleGameStarted = () => {
        navigate(`/lobbies/${id}/game`)
      }

      const handleLobbyDeleted = () => {
        alert('The lobby has been deleted by the creator')
        navigate('/lobbies')
      }

      on('player-joined', handlePlayerJoined)
      on('player-left', handlePlayerLeft)
      on('lobby-updated', handleLobbyUpdated)
      on('game-started', handleGameStarted)
      on('lobby-deleted', handleLobbyDeleted)

      return () => {
        leaveLobby(id)
        off('player-joined', handlePlayerJoined)
        off('player-left', handlePlayerLeft)
        off('lobby-updated', handleLobbyUpdated)
        off('game-started', handleGameStarted)
        off('lobby-deleted', handleLobbyDeleted)
      }
    }
  }, [id, auth.userId, navigate])

  const fetchLobby = async () => {
    try {
      const data = await getLobby(id)
      setLobby(data)
      setSettings({
        chipMode: data.chipMode || 'casual',
        startingMoney: data.startingMoney,
        smallBlind: data.smallBlind,
        bigBlind: data.bigBlind,
      })
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSaveSettings = async () => {
    setSaving(true)
    try {
      await updateLobbySettings(auth.token, id, settings)
      await fetchLobby()
      setEditingSettings(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleKickPlayer = async (userId, username) => {
    if (!window.confirm(`Kick ${username} from the lobby?`)) return

    setActing(true)
    try {
      await kickPlayer(auth.token, id, userId)
      await fetchLobby()
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  const handleStartGame = async () => {
    if (!window.confirm('Start the game? Players will not be able to join after this.'))
      return

    setActing(true)
    try {
      await startGame(auth.token, id)
      await createGame(auth.token, id)
      navigate(`/lobbies/${id}/game`)
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  const handleDeleteLobby = async () => {
    if (!window.confirm('Delete this lobby? This cannot be undone.')) return

    setActing(true)
    try {
      await deleteLobby(auth.token, id)
      navigate('/lobbies')
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  if (loading) {
    return <div className="page-card">Loading lobby...</div>
  }

  if (!lobby) {
    return (
      <div className="page-card">
        <h1>Lobby not found</h1>
        <button onClick={() => navigate('/lobbies')} className="primary">
          Back to lobbies
        </button>
      </div>
    )
  }

  const isCreator = lobby.createdBy === auth.username
  const canStart = lobby.status === 'waiting' && lobby.currentPlayers >= 2

  return (
    <section className="page-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '3rem', gap: '2rem' }}>
        <div>
          <h1 style={{ margin: '0 0 1rem' }}>{lobby.name}</h1>
          <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.95rem' }}>
            {lobby.currentPlayers}/{lobby.maxPlayers} players • {lobby.status}
          </p>
        </div>
        {isCreator && (
          <button onClick={handleDeleteLobby} disabled={acting} style={{ background: '#dc2626', flexShrink: 0 }}>
            Delete Lobby
          </button>
        )}
      </div>

      {error && <div className="message error">{error}</div>}

      <div style={styles.row}>
        <div style={styles.section}>
          <h2>Players</h2>
          <div style={styles.playersList}>
            {lobby.players.map((player) => (
              <div key={player.userId} style={styles.playerCard}>
                <div>
                  <p style={{ margin: 0, fontWeight: 500 }}>{player.username}</p>
                  <p style={{ margin: '0.25rem 0 0', color: '#94a3b8', fontSize: '0.85rem' }}>
                    Joined {new Date(player.joinedAt).toLocaleTimeString()}
                  </p>
                </div>
                {isCreator && player.username !== auth.username && (
                  <button
                    onClick={() => handleKickPlayer(player.userId, player.username)}
                    disabled={acting}
                    style={{ background: '#ef4444', padding: '0.5rem 1rem' }}
                  >
                    Kick
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div style={styles.section}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0 }}>Game Settings</h2>
            {isCreator && !editingSettings && lobby.status === 'waiting' && (
              <button onClick={() => setEditingSettings(true)} style={{ padding: '0.5rem 1rem' }}>
                Edit
              </button>
            )}
          </div>

          {editingSettings && isCreator ? (
            <form style={styles.settingsForm}>
              <div className="form-group">
                <label>Chip Mode</label>
                <select
                  value={settings.chipMode || 'casual'}
                  onChange={(e) => setSettings({ ...settings, chipMode: e.target.value })}
                >
                  <option value="casual">Casual game (custom chips, no account impact)</option>
                  <option value="balance">Use each player's account balance</option>
                </select>
              </div>

              {settings.chipMode !== 'balance' && (
                <div className="form-group">
                  <label>Starting Money</label>
                  <input
                    type="number"
                    value={settings.startingMoney}
                    onChange={(e) =>
                      setSettings({ ...settings, startingMoney: parseInt(e.target.value) })
                    }
                    min="100"
                  />
                </div>
              )}

              <div className="form-group">
                <label>Small Blind</label>
                <input
                  type="number"
                  value={settings.smallBlind}
                  onChange={(e) =>
                    setSettings({ ...settings, smallBlind: parseInt(e.target.value) })
                  }
                  min="1"
                />
              </div>
              <div className="form-group">
                <label>Big Blind</label>
                <input
                  type="number"
                  value={settings.bigBlind}
                  onChange={(e) =>
                    setSettings({ ...settings, bigBlind: parseInt(e.target.value) })
                  }
                  min="1"
                />
              </div>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button
                  className="primary"
                  onClick={handleSaveSettings}
                  disabled={saving}
                  style={{ flex: 1 }}
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingSettings(false)}
                  disabled={saving}
                  style={{
                    flex: 1,
                    background: 'rgba(15, 23, 42, 0.9)',
                    color: '#e2e8f0',
                    border: '1px solid rgba(148, 163, 184, 0.28)',
                    borderRadius: '16px',
                    padding: '0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div style={styles.settingsDisplay}>
              <div>
                <p style={{ color: '#94a3b8', margin: 0 }}>Chip Mode</p>
                <p style={{ margin: '0.25rem 0 0', fontSize: '1.05rem', fontWeight: 700 }}>
                  {lobby.chipMode === 'balance' ? 'Account Balance' : 'Casual Chips'}
                </p>
              </div>
              <div>
                <p style={{ color: '#94a3b8', margin: 0 }}>
                  {lobby.chipMode === 'balance' ? 'Starting Stack Source' : 'Starting Money'}
                </p>
                <p style={{ margin: '0.25rem 0 0', fontSize: '1.25rem', fontWeight: 700 }}>
                  {lobby.chipMode === 'balance' ? 'Each player account balance' : `$${lobby.startingMoney}`}
                </p>
              </div>
              <div>
                <p style={{ color: '#94a3b8', margin: 0 }}>Small Blind / Big Blind</p>
                <p style={{ margin: '0.25rem 0 0', fontSize: '1.25rem', fontWeight: 700 }}>
                  ${lobby.smallBlind} / ${lobby.bigBlind}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {isCreator && lobby.status === 'waiting' && (
        <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
          <button
            className="primary"
            onClick={handleStartGame}
            disabled={!canStart || acting}
            style={{ flex: 1 }}
          >
            {!canStart ? 'Need at least 2 players' : 'Start Game'}
          </button>
          <button onClick={() => navigate('/lobbies')} style={{ flex: 1 }}>
            Back to Lobbies
          </button>
        </div>
      )}

      {!isCreator && lobby.status === 'waiting' && (
        <div style={{ marginTop: '2rem' }}>
          <button onClick={() => navigate('/lobbies')} className="primary">
            Back to Lobbies
          </button>
        </div>
      )}
    </section>
  )
}

const styles = {
  row: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '2rem',
    marginTop: '2rem',
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
  },
  playersList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  playerCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '1rem',
    borderRadius: '12px',
    background: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid rgba(148, 163, 184, 0.08)',
  },
  settingsForm: {
    marginTop: '1rem',
  },
  settingsDisplay: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '1rem',
    marginTop: '1rem',
  },
}

export default LobbyDetail
