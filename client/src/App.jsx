import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { SocketProvider } from './contexts/SocketContext'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Lobbies from './pages/Lobbies'
import LobbyDetail from './pages/LobbyDetail'
import CreateLobby from './pages/CreateLobby'
import Game from './pages/Game'
import AdminPanel from './pages/AdminPanel'
import Account from './pages/Account'
import './App.css'

function AppShell() {
  const { auth, signOut } = useAuth()
  const isAuthenticated = auth.status === 'authenticated'
  const isAdmin = auth.role === 'admin'

  if (auth.status === 'loading') {
    return <div className="page-card">Checking authentication…</div>
  }

  return (
    <>
      <header className="app-header">
        <div className="brand">Ace High Poker</div>
        <nav>
          {isAuthenticated ? (
            <>
              <span className="status">Signed in as {auth.username}</span>
              <Link to="/dashboard">Dashboard</Link>
              <Link to="/account">Account</Link>
              <Link to="/lobbies">Lobbies</Link>
              {isAdmin && <Link to="/admin">Admin Panel</Link>}
              <button className="link-button" onClick={signOut}>
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login">Login</Link>
              <Link to="/register">Register</Link>
            </>
          )}
        </nav>
      </header>

      <main className="app-shell">
        <Routes>
          <Route
            path="/"
            element={
              isAuthenticated ? <Navigate to="/dashboard" replace /> : <Navigate to="/login" replace />
            }
          />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/dashboard"
            element={
              isAuthenticated ? <Dashboard /> : <Navigate to="/login" replace />
            }
          />
          <Route
            path="/lobbies"
            element={
              isAuthenticated ? <Lobbies /> : <Navigate to="/login" replace />
            }
          />
          <Route
            path="/lobbies/:id"
            element={
              isAuthenticated ? <LobbyDetail /> : <Navigate to="/login" replace />
            }
          />
          <Route
            path="/create-lobby"
            element={
              isAuthenticated ? <CreateLobby /> : <Navigate to="/login" replace />
            }
          />
          <Route
            path="/lobbies/:id/game"
            element={
              isAuthenticated ? <Game /> : <Navigate to="/login" replace />
            }
          />
          <Route
            path="/account"
            element={
              isAuthenticated ? <Account /> : <Navigate to="/login" replace />
            }
          />
          <Route
            path="/admin"
            element={
              isAuthenticated && isAdmin ? <AdminPanel /> : <Navigate to="/dashboard" replace />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  )
}

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </SocketProvider>
    </AuthProvider>
  )
}

export default App
