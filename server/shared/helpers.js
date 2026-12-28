/**
 * Shared helper functions for the server.
 * These are the server-side equivalents of src/utils/helpers.js
 */

export function parseISODate(iso) {
  if (!iso || typeof iso !== 'string') return null
  const parts = iso.split('-').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null
  const [y, m, d] = parts
  const date = new Date(y, m - 1, d)
  if (Number.isNaN(date.getTime())) return null
  return date
}

export function getTuitionStatus(ultimoPago) {
  const base = parseISODate(ultimoPago)
  if (!base) return { label: 'VENCIDA', type: 'vencida' }

  const venc = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 30)
  const now = new Date()
  const hoy = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diff = Math.ceil((venc - hoy) / (1000 * 60 * 60 * 24))

  if (hoy > venc) return { label: 'VENCIDA', type: 'vencida' }
  if (diff <= 5) return { label: 'POR VENCER', type: 'por_vencer' }
  return { label: 'VIGENTE', type: 'vigente' }
}

export function fmtDate(iso) {
  if (!iso || typeof iso !== 'string') return '—'
  const parts = iso.split('-')
  if (parts.length !== 3) return '—'
  const [y, m, d] = parts
  if (!y || !m || !d) return '—'
  return `${d}/${m}/${y}`
}

export function daysAgo(n) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function normalizeMexicanPhone(raw) {
  if (!raw || typeof raw !== 'string') return null
  let digits = raw.replace(/\D/g, '')
  if (digits.length === 13 && digits.startsWith('521')) {
    digits = digits.slice(3)
  } else if (digits.length === 12 && digits.startsWith('52')) {
    digits = digits.slice(2)
  }
  return digits.length === 10 ? digits : null
}
