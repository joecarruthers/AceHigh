import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { updateAccount } from '../api/auth'

function Account() {
  const { auth, signIn } = useAuth()
  const navigate = useNavigate()

  const [username, setUsername] = useState(auth.username || '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!username.trim()) {
      setError('Username cannot be empty')
      return
    }

    if (newPassword.trim()) {
      if (!currentPassword) {
        setError('Current password is required to change password')
        return
      }
      if (newPassword !== confirmNewPassword) {
        setError('New password and confirmation do not match')
        return
      }
    }

    const payload = {
      username: username.trim(),
    }

    if (newPassword.trim()) {
      payload.currentPassword = currentPassword
      payload.newPassword = newPassword
    }

    setSaving(true)
    try {
      const data = await updateAccount(auth.token, payload)
      signIn({ token: data.token, username: data.username, balance: data.balance, role: data.role })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      setSuccess('Account updated successfully')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="page-card">
      <h1>Account Settings</h1>
      <p>Update your username and password.</p>
      {error && <div className="message error">{error}</div>}
      {success && <div className="message success">{success}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            type="text"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Username"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="currentPassword">Current Password (required for password change)</label>
          <input
            id="currentPassword"
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            placeholder="Current password"
          />
        </div>

        <div className="form-group">
          <label htmlFor="newPassword">New Password</label>
          <input
            id="newPassword"
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="New password"
          />
        </div>

        <div className="form-group">
          <label htmlFor="confirmNewPassword">Confirm New Password</label>
          <input
            id="confirmNewPassword"
            type="password"
            value={confirmNewPassword}
            onChange={(event) => setConfirmNewPassword(event.target.value)}
            placeholder="Confirm new password"
          />
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="primary" type="submit" disabled={saving} style={{ flex: 1 }}>
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            disabled={saving}
            style={{
              flex: 1,
              background: 'rgba(15, 23, 42, 0.9)',
              color: '#e2e8f0',
              border: '1px solid rgba(148, 163, 184, 0.28)',
              borderRadius: '16px',
              padding: '0.95rem 1rem',
              cursor: 'pointer',
            }}
          >
            Back
          </button>
        </div>
      </form>
    </section>
  )
}

export default Account
