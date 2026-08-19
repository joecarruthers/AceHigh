const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001'

async function request(url, options = {}) {
  const response = await fetch(`${API_BASE}/api${url}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || `API error: ${response.status}`);
  }

  return response.json();
}

export async function getGame(token, lobbyId) {
  return request(`/games/lobby/${lobbyId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export async function createGame(token, lobbyId) {
  return request(`/games`, {
    method: 'POST',
    body: JSON.stringify({ lobbyId }),
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export async function playerAction(token, gameId, action, amount = 0) {
  return request(`/games/${gameId}/action`, {
    method: 'POST',
    body: JSON.stringify({ action, amount }),
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}


