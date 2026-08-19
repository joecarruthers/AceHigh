import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { getProfile } from '../api/auth'

const AuthContext = createContext(null)

//helper function to decode JWT and extract userId
function getUserIdFromToken(token) {
  if (!token) return null
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    return payload.userId
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState({ token: null, userId: null, username: null, balance: null, role: null, status: 'loading' })

  const refreshProfile = async (tokenOverride = null) => {
    const token = tokenOverride || localStorage.getItem('token')
    if (!token) {
      setAuth({ token: null, userId: null, username: null, balance: null, role: null, status: 'idle' })
      return null
    }

    const userId = getUserIdFromToken(token)
    const data = await getProfile(token)
    setAuth({ token, userId, username: data.username, balance: data.balance, role: data.role, status: 'authenticated' })
    return data
  }

  useEffect(() => {
    refreshProfile().catch(() => {
      localStorage.removeItem('token')
      localStorage.removeItem('username')
      localStorage.removeItem('balance')
      localStorage.removeItem('role')
      setAuth({ token: null, userId: null, username: null, balance: null, role: null, status: 'idle' })
    })
  }, [])

  const signIn = ({ token, username, balance, role }) => {
    const userId = getUserIdFromToken(token)
    localStorage.setItem('token', token)
    localStorage.setItem('username', username)
    localStorage.setItem('balance', balance ?? 0)
    localStorage.setItem('role', role ?? 'user')
    setAuth({ token, userId, username, balance, role: role ?? 'user', status: 'authenticated' })
  }

  const signOut = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    localStorage.removeItem('balance')
    localStorage.removeItem('role')
    setAuth({ token: null, userId: null, username: null, balance: null, role: null, status: 'idle' })
  }

  const value = useMemo(
    () => ({ auth, signIn, signOut, refreshProfile }),
    [auth],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return context
}
