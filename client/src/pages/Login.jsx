import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { loginUser, loginAdmin } from '../api/auth'

function Login() {
  const navigate = useNavigate()
  const { signIn } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [isAdminLogin, setIsAdminLogin] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      const loginFn = isAdminLogin ? loginAdmin : loginUser
      const data = await loginFn({ username, password })
      signIn({ token: data.token, username: data.username, balance: data.balance, role: data.role })
      navigate(data.role === 'admin' ? '/admin' : '/dashboard')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="page-card">
      <h1>{isAdminLogin ? 'Admin Login' : 'Login'}</h1>
      <p>
        {isAdminLogin
          ? 'Sign in with an admin account to manage lobbies and users.'
          : 'Sign in to your Ace High account and continue to the poker lobby.'}
      </p>
      {error && <div className="message error">{error}</div>}
      <div className="helper-row" style={{ marginBottom: '1rem' }}>
        <button
          type="button"
          className="link-button"
          onClick={() => setIsAdminLogin((prev) => !prev)}
          style={{ width: '100%' }}
        >
          {isAdminLogin ? 'Switch to Player Login' : 'Switch to Admin Login'}
        </button>
      </div>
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
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password"
            required
          />
        </div>
        <button className="primary" type="submit" disabled={loading}>
          {loading ? 'Signing in…' : isAdminLogin ? 'Sign in as Admin' : 'Sign in'}
        </button>
      </form>
      <div className="helper-row">
        <p>Need an account?</p>
        <Link to="/register">Create one</Link>
      </div>
    </section>
  )
}

export default Login
