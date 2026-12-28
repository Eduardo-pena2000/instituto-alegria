import jwt from 'jsonwebtoken'

export const ADMIN_COOKIE = 'iea_admin_token'
export const PARENT_COOKIE = 'iea_parent_token'

export function parseCookies(cookieHeader) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return {}
  const cookies = {}
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const key = part.slice(0, idx).trim()
    const rawVal = part.slice(idx + 1).trim()
    if (!key) continue
    try {
      cookies[key] = decodeURIComponent(rawVal)
    } catch {
      cookies[key] = rawVal
    }
  }
  return cookies
}

export function parseExpiryMs(exp) {
  const match = String(exp || '').match(/^(\d+)(h|m|d)$/)
  if (!match) return 8 * 60 * 60 * 1000
  const [, n, unit] = match
  const multipliers = { h: 3600000, m: 60000, d: 86400000 }
  return parseInt(n, 10) * multipliers[unit]
}

export function getCookieOptions(maxAgeMs) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api',
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  }
}

function getCandidateTokens(req, role) {
  const cookies = parseCookies(req.headers.cookie)
  const authHeader = req.headers.authorization
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null

  const candidates = []
  if (role === 'admin') {
    if (cookies[ADMIN_COOKIE]) candidates.push(cookies[ADMIN_COOKIE])
  } else if (role === 'parent') {
    if (cookies[PARENT_COOKIE]) candidates.push(cookies[PARENT_COOKIE])
  } else {
    if (cookies[ADMIN_COOKIE]) candidates.push(cookies[ADMIN_COOKIE])
    if (cookies[PARENT_COOKIE]) candidates.push(cookies[PARENT_COOKIE])
  }

  if (bearerToken && !candidates.includes(bearerToken)) {
    candidates.push(bearerToken)
  }

  return candidates
}

export function requireAuth(role = null) {
  return (req, res, next) => {
    const candidates = getCandidateTokens(req, role)
    if (candidates.length === 0) {
      return res.status(401).json({ error: 'Token requerido' })
    }

    let roleMismatch = false
    for (const token of candidates) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET, {
          algorithms: ['HS256'],
        })
        if (role && decoded.role !== role) {
          roleMismatch = true
          continue
        }
        req.user = decoded
        return next()
      } catch {
        // Try next candidate token
      }
    }

    if (roleMismatch) {
      return res.status(403).json({ error: 'Acceso denegado' })
    }
    return res.status(401).json({ error: 'Token inválido o expirado' })
  }
}

export const authenticateAdmin = requireAuth('admin')
export const authenticateParent = requireAuth('parent')
export const authenticateAny = requireAuth()
