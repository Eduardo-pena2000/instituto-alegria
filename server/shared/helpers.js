/**
 * Shared helper functions for the server.
 * All calendar dates use America/Mexico_City timezone so Railway (UTC) never drifts.
 */

export const MEXICO_TZ = 'America/Mexico_City'

const mxDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: MEXICO_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function getMexicoDateParts(date = new Date()) {
  const parts = mxDateFormatter.formatToParts(date)
  const map = {}
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = parseInt(p.value, 10)
  }
  return { year: map.year, month: map.month, day: map.day }
}

export function localISODate(date = new Date()) {
  const { year, month, day } = getMexicoDateParts(date)
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function getMexicoStartOfMonth(date = new Date()) {
  const { year, month } = getMexicoDateParts(date)
  // Mexico City is permanently UTC-6 (no DST since 2022)
  return new Date(`${year}-${String(month).padStart(2, '0')}-01T00:00:00-06:00`)
}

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
  const { year, month, day } = getMexicoDateParts()
  const hoy = new Date(year, month - 1, day)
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
  const { year, month, day } = getMexicoDateParts()
  const d = new Date(year, month - 1, day - n)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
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
