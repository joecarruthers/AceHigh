import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import {
  getAdminLobbies,
  deleteAdminLobby,
  getAdminUsers,
  updateAdminUser,
  deleteAdminUser,
} from '../api/admin'

function AdminPanel() {
  const { auth } = useAuth()
  const navigate = useNavigate()
  const [lobbies, setLobbies] = useState([])
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [acting, setActing] = useState(false)

  const fetchData = async () => {
    if (!auth.token) return
    setLoading(true)
    setError('')
    try {
      const [lobbyData, userData] = await Promise.all([
        getAdminLobbies(auth.token),
        getAdminUsers(auth.token),
      ])
      setLobbies(lobbyData.lobbies || [])
      setUsers(userData.users || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (auth.role !== 'admin') {
      navigate('/dashboard')
      return
    }
    fetchData()
  }, [auth.role])

  const handleDeleteLobby = async (lobbyId, lobbyName) => {
    if (!window.confirm(`Delete lobby \"${lobbyName}\"?`)) return
    setActing(true)
    setError('')
    try {
      await deleteAdminLobby(auth.token, lobbyId)
      await fetchData()
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  const handleEditUser = async (user) => {
    const nextUsername = window.prompt('New username (leave blank to keep current):', user.username)
    if (nextUsername === null) return

    const nextBalanceRaw = window.prompt('New balance (number):', String(user.balance ?? 0))
    if (nextBalanceRaw === null) return

    const nextRole = window.prompt('New role (user/admin):', user.role || 'user')
    if (nextRole === null) return

    const nextPassword = window.prompt('New password (optional, leave blank to keep current):', '')
    if (nextPassword === null) return

    const payload = {
      username: nextUsername.trim() || user.username,
      balance: Number(nextBalanceRaw),
      role: nextRole.trim().toLowerCase(),
    }

    if (!Number.isFinite(payload.balance)) {
      setError('Balance must be a valid number')
      return
    }

    if (nextPassword.trim()) {
      payload.password = nextPassword.trim()
    }

    setActing(true)
    setError('')
    try {
      await updateAdminUser(auth.token, user._id, payload)
      await fetchData()
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`Delete user \"${user.username}\"? This cannot be undone.`)) return
    setActing(true)
    setError('')
    try {
      await deleteAdminUser(auth.token, user._id)
      await fetchData()
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  if (loading) {
    return <div className="page-card">Loading admin panel...</div>
  }

  return (
    <section className="page-card">
      <h1>Admin Panel</h1>
      <p>Manage all lobbies and user accounts.</p>
      {error && <div className="message error">{error}</div>}

      <div style={{ display: 'grid', gap: '1.5rem' }}>
        <div>
          <h2 style={{ marginTop: 0 }}>Lobbies</h2>
          {lobbies.length === 0 && <p style={{ marginBottom: 0 }}>No lobbies found.</p>}
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {lobbies.map((lobby) => (
              <div key={lobby.id} className="lobby-card">
                <div>
                  <h3 style={{ margin: '0 0 0.4rem' }}>{lobby.name}</h3>
                  <p style={{ margin: 0 }}>
                    {lobby.currentPlayers}/{lobby.maxPlayers} players • {lobby.status} • Host: {lobby.createdBy}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteLobby(lobby.id, lobby.name)}
                  disabled={acting}
                  style={{ background: '#dc2626', color: 'white', border: 'none', borderRadius: '12px', padding: '0.6rem 1rem', cursor: 'pointer' }}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 style={{ marginTop: 0 }}>Users</h2>
          {users.length === 0 && <p style={{ marginBottom: 0 }}>No users found.</p>}
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {users.map((user) => (
              <div key={user._id} className="lobby-card">
                <div>
                  <h3 style={{ margin: '0 0 0.35rem' }}>{user.username}</h3>
                  <p style={{ margin: 0 }}>
                    Balance: ${user.balance} • Role: {user.role}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    onClick={() => handleEditUser(user)}
                    disabled={acting}
                    style={{ background: '#1d4ed8', color: 'white', border: 'none', borderRadius: '12px', padding: '0.6rem 1rem', cursor: 'pointer' }}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteUser(user)}
                    disabled={acting || user._id === auth.userId}
                    style={{ background: '#dc2626', color: 'white', border: 'none', borderRadius: '12px', padding: '0.6rem 1rem', cursor: 'pointer' }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export default AdminPanel
