import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { getLobbies, joinLobby } from '../api/lobbies'
import JoinLobbyModal from '../components/JoinLobbyModal'

function Lobbies() {
  const navigate = useNavigate()
  const { auth } = useAuth()
  const [lobbies, setLobbies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedLobby, setSelectedLobby] = useState(null)
  const [joining, setJoining] = useState(false)

  useEffect(() => {
    fetchLobbies()
    const interval = setInterval(fetchLobbies, 3000)
    return () => clearInterval(interval)
  }, [])

  const fetchLobbies = async () => {
    try {
      const data = await getLobbies()
      setLobbies(data.lobbies)
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleJoinConfirm = async (password) => {
    setJoining(true)
    try {
      await joinLobby(auth.token, selectedLobby.id, password)
      setSelectedLobby(null)
      navigate(`/lobbies/${selectedLobby.id}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setJoining(false)
    }
  }

  if (loading) {
    return <div className="page-card">Loading lobbies...</div>
  }

  return (
    <section className="page-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Available Lobbies</h1>
        <Link to="/create-lobby" className="primary" style={{ padding: '0.6rem 1rem', borderRadius: '999px' }}>
          Create Lobby
        </Link>
      </div>

      {error && <div className="message error">{error}</div>}

      {lobbies.length === 0 ? (
        <p style={{ marginTop: '1rem', color: '#94a3b8' }}>No lobbies available. Create one to get started!</p>
      ) : (
        <div className="lobbies-list" style={{ marginTop: '1.5rem' }}>
          {lobbies.map((lobby) => (
            <div key={lobby.id} className="lobby-card">
              <div>
                <h3 style={{ margin: '0 0 0.5rem' }}>{lobby.name}</h3>
                <p style={{ margin: '0', color: '#cbd5e1', fontSize: '0.9rem' }}>
                  {lobby.currentPlayers}/{lobby.maxPlayers} players
                  {lobby.hasPassword && ' • 🔒'}
                </p>
                <p style={{ margin: '0.25rem 0 0', color: '#94a3b8', fontSize: '0.85rem' }}>
                  Created by {lobby.createdBy}
                </p>
              </div>
              <button
                className="primary"
                onClick={() => setSelectedLobby(lobby)}
                disabled={joining || lobby.currentPlayers >= lobby.maxPlayers}
                style={{ padding: '0.6rem 1rem' }}
              >
                {lobby.currentPlayers >= lobby.maxPlayers ? 'Full' : 'Join'}
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedLobby && (
        <JoinLobbyModal
          lobby={selectedLobby}
          onConfirm={handleJoinConfirm}
          onCancel={() => setSelectedLobby(null)}
          loading={joining}
        />
      )}
    </section>
  )
}

export default Lobbies
