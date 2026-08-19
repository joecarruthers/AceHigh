const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001'

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, options)
  const data = await response.json()
  if (!response.ok) {
    throw new Error(data?.message || 'Request failed')
  }
  return data
}

export function getLobbies() {
  return request('/api/lobbies', {
    method: 'GET',
  })
}

export function getLobby(id) {
  return request(`/api/lobbies/${id}`, {
    method: 'GET',
  })
}

export function createLobby(token, { name, password, maxPlayers, chipMode, startingMoney }) {
  return request('/api/lobbies', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name, password, maxPlayers, chipMode, startingMoney }),
  })
}

export function joinLobby(token, id, password = null) {
  return request(`/api/lobbies/${id}/join`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ password }),
  })
}

export function deleteLobby(token, id) {
  return request(`/api/lobbies/${id}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

export function updateLobbySettings(token, id, { startingMoney, smallBlind, bigBlind, chipMode }) {
  return request(`/api/lobbies/${id}/settings`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ startingMoney, smallBlind, bigBlind, chipMode }),
  })
}

export function kickPlayer(token, id, userId) {
  return request(`/api/lobbies/${id}/kick/${userId}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

export function startGame(token, id) {
  return request(`/api/lobbies/${id}/start`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

export function leaveLobby(token, id) {
  return request(`/api/lobbies/${id}/leave`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}
