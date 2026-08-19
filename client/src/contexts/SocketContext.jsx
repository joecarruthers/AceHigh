import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'

const SocketContext = createContext(null)

export function SocketProvider({ children }) {
  const socketRef = useRef(null)
  const [connected, setConnected] = useState(false)
  const [currentLobby, setCurrentLobby] = useState(null)

  useEffect(() => {
    const socketServer = import.meta.env.VITE_API_URL || 'http://localhost:3001'

    socketRef.current = io(socketServer, {
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
    })

    socketRef.current.on('connect', () => {
      console.log('Socket connected:', socketRef.current.id)
      setConnected(true)
    })

    socketRef.current.on('disconnect', () => {
      console.log('Socket disconnected')
      setConnected(false)
    })

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect()
      }
    }
  }, [])

  const joinLobby = (lobbyId, userId) => {
    if (socketRef.current) {
      socketRef.current.emit('join-lobby', lobbyId, userId)
      setCurrentLobby(lobbyId)
    }
  }

  const leaveLobby = (lobbyId) => {
    if (socketRef.current) {
      socketRef.current.emit('leave-lobby', lobbyId)
      setCurrentLobby(null)
    }
  }

  const on = (event, callback) => {
    if (socketRef.current) {
      socketRef.current.on(event, callback)
    }
  }

  const off = (event, callback) => {
    if (socketRef.current) {
      socketRef.current.off(event, callback)
    }
  }

  const value = { connected, currentLobby, joinLobby, leaveLobby, on, off }

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
}

export function useSocket() {
  const context = useContext(SocketContext)
  if (!context) {
    throw new Error('useSocket must be used inside SocketProvider')
  }
  return context
}
