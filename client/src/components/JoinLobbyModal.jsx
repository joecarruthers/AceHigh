import { useState } from 'react'

function JoinLobbyModal({ lobby, onConfirm, onCancel, loading }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    setError('')

    if (lobby.hasPassword && !password) {
      setError('This lobby requires a password')
      return
    }

    onConfirm(password)
  }

  return (
    <div style={modalStyles.overlay} onClick={onCancel}>
      <div style={modalStyles.modal} onClick={(e) => e.stopPropagation()}>
        <h2 style={{ margin: '0 0 0.5rem' }}>{lobby.name}</h2>
        <p style={{ margin: '0 0 1rem', color: '#cbd5e1' }}>
          {lobby.currentPlayers}/{lobby.maxPlayers} players
        </p>

        {error && <div className="message error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {lobby.hasPassword && (
            <div className="form-group">
              <label htmlFor="password">Lobby Password</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter password"
              />
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button
              className="primary"
              type="submit"
              disabled={loading}
              style={{ flex: 1 }}
            >
              {loading ? 'Joining…' : 'Join'}
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              style={{
                flex: 1,
                background: 'rgba(15, 23, 42, 0.9)',
                color: '#e2e8f0',
                border: '1px solid rgba(148, 163, 184, 0.28)',
                borderRadius: '16px',
                padding: '0.95rem 1rem',
                cursor: 'pointer',
                fontWeight: '700',
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

const modalStyles = {
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  modal: {
    background: 'rgba(15, 23, 42, 0.94)',
    border: '1px solid rgba(148, 163, 184, 0.12)',
    borderRadius: '24px',
    padding: '2rem',
    maxWidth: '400px',
    width: '90%',
  },
}

export default JoinLobbyModal
