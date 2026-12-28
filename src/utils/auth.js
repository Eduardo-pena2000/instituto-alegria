import { API_URL } from '../config'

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
