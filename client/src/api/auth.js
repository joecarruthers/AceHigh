const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001'

async function request(path, options) {
  const response = await fetch(`${API_BASE}${path}`, options)
  const contentType = response.headers.get('content-type') || ''
  const raw = await response.text()
  let data = null

  if (raw && contentType.includes('application/json')) {
    try {
      data = JSON.parse(raw)
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    if (data?.message) {
      throw new Error(data.message)
    }
    if (raw && raw.includes('<!DOCTYPE html>')) {
      throw new Error('Authentication route not found on server. Please restart backend.')
    }
    throw new Error('Authentication request failed')
  }

  if (!data) {
    throw new Error('Invalid server response format')
  }

  return data
}

export function loginUser(credentials) {
  return request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  })
}

export function loginAdmin(credentials) {
  return request('/api/auth/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  })
}

export function registerUser(credentials) {
  return request('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  })
}

export async function getProfile(token) {
  return request('/api/auth/me', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

export function updateAccount(token, payload) {
  return request('/api/auth/account', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  })
}

export function claimDailyBonus(token) {
  return request('/api/auth/claim-daily', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}
