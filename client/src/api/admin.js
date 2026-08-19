const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001'

async function request(path, token, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  })

  const data = await response.json()
  if (!response.ok) {
    throw new Error(data?.message || 'Admin request failed')
  }

  return data
}

export function getAdminLobbies(token) {
  return request('/api/admin/lobbies', token, { method: 'GET' })
}

export function deleteAdminLobby(token, lobbyId) {
  return request(`/api/admin/lobbies/${lobbyId}`, token, { method: 'DELETE' })
}

export function getAdminUsers(token) {
  return request('/api/admin/users', token, { method: 'GET' })
}

export function updateAdminUser(token, userId, updates) {
  return request(`/api/admin/users/${userId}`, token, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  })
}

export function deleteAdminUser(token, userId) {
  return request(`/api/admin/users/${userId}`, token, { method: 'DELETE' })
}
