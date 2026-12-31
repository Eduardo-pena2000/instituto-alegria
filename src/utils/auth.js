import { API_URL } from '../config'

const SESSION_KEYS = {
  admin: 'iea_admin_session_active',
  parent: 'iea_parent_session_active',
}

const activeInMemory = {
  admin: false,
  parent: false,
}

export async function apiFetch(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase()
  const needsJsonHeader = options.body !== undefined || ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)

  return fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(needsJsonHeader ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
}

export function markSessionActive(role) {
  activeInMemory[role] = true
  try {
    sessionStorage.setItem(SESSION_KEYS[role], '1')
  } catch {
    // Ignore storage errors
  }
}

export function hasSessionMarker(role) {
  if (activeInMemory[role]) return true
  try {
    return sessionStorage.getItem(SESSION_KEYS[role]) === '1'
  } catch {
    return false
  }
}

export function shouldRestoreSession(role) {
  if (activeInMemory[role]) return true

  let stored = false
  try {
    stored = sessionStorage.getItem(SESSION_KEYS[role]) === '1'
  } catch {
    return false
  }
  if (!stored) return false

  try {
    const navEntry = performance.getEntriesByType?.('navigation')?.[0]
    if (navEntry?.type === 'reload') return true
  } catch {
    // Ignore navigation timing errors
  }

  if (role === 'parent' && window.location.search.includes('payment_intent=')) {
    return true
  }

  return false
}

export function clearLocalSession(role) {
  activeInMemory[role] = false
  try {
    sessionStorage.removeItem(SESSION_KEYS[role])
  } catch {
    // Ignore storage errors
  }
}

export async function logoutSession(role) {
  clearLocalSession(role)
  try {
    await apiFetch(`/api/auth/${role}/logout`, {
      method: 'POST',
      body: '{}',
      keepalive: true,
    })
  } catch {
    // Ignore network errors on logout
  }
}
