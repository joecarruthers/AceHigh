import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { createLobby } from '../api/lobbies'

function CreateLobby() {
  const navigate = useNavigate()
  const { auth } = useAuth()
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [maxPlayers, setMaxPlayers] = useState(6)
  const [chipMode, setChipMode] = useState('casual')
  const [startingMoney, setStartingMoney] = useState(1000)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (!name.trim()) {
        throw new Error('Lobby name is required')
      }

      const response = await createLobby(auth.token, {
        name: name.trim(),
        password: password || null,
        maxPlayers: parseInt(maxPlayers, 10),
        chipMode,
        startingMoney: parseInt(startingMoney, 10),
      })

      navigate(`/lobbies/${response.lobby.id}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="page-card">
      <h1>Create a Lobby</h1>
      <p>Start a new poker game and invite your friends.</p>

      {error && <div className="message error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="name">Lobby Name</label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g., High Stakes Table"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="maxPlayers">Max Players</label>
          <select
            id="maxPlayers"
            value={maxPlayers}
            onChange={(event) => setMaxPlayers(event.target.value)}
            style={{
              width: '100%',
              padding: '0.95rem 1rem',
              borderRadius: '16px',
              border: '1px solid rgba(148, 163, 184, 0.16)',
              background: 'rgba(15, 23, 42, 0.85)',
              color: '#f8fafc',
              font: 'inherit',
            }}
          >
            {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
              <option key={num} value={num}>
                {num} players
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="chipMode">Chip Mode</label>
          <select
            id="chipMode"
            value={chipMode}
            onChange={(event) => setChipMode(event.target.value)}
          >
            <option value="casual">Casual game (custom chips, no account impact)</option>
            <option value="balance">Use each player's account balance</option>
          </select>
        </div>

        {chipMode === 'casual' && (
          <div className="form-group">
            <label htmlFor="startingMoney">Starting Chips Per Player</label>
            <input
              id="startingMoney"
              type="number"
              min="100"
              value={startingMoney}
              onChange={(event) => setStartingMoney(event.target.value)}
              placeholder="1000"
              required
            />
          </div>
        )}

        <div className="form-group">
          <label htmlFor="password">
            Password <span style={{ color: '#94a3b8' }}>(optional)</span>
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Leave blank for a public lobby"
          />
        </div>

        <button className="primary" type="submit" disabled={loading}>
          {loading ? 'Creating lobby…' : 'Create Lobby'}
        </button>
      </form>

      <div className="helper-row">
        <Link to="/lobbies">Back to lobbies</Link>
      </div>
    </section>
  )
}

export default CreateLobby
