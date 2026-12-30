/* ─── Shared Helper Functions ─────────────────────────── */

export function localISODate(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseISODate(iso) {
  if (!iso || typeof iso !== 'string') return null
  const parts = iso.split('-').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null
  const [y, m, d] = parts
  const date = new Date(y, m - 1, d)
  if (Number.isNaN(date.getTime())) return null
  return date
}

export function getNextDueDate(ultimoPago) {
  const base = parseISODate(ultimoPago)
  if (!base) return null
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + 30)
}

/**
 * Calcula el estado de la colegiatura basado en la fecha del último pago.
 * Si han pasado más de 30 días, está VENCIDA.
 * Si faltan 5 días o menos, está POR VENCER.
 * De lo contrario, está VIGENTE.
 */
export function getTuitionStatus(ultimoPago) {
  const venc = getNextDueDate(ultimoPago)
  if (!venc) return { label: 'VENCIDA', color: 'bg-red-100 text-red-700', dot: 'bg-red-500', order: 2 }

  const now = new Date()
  const hoy = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diff = Math.ceil((venc - hoy) / (1000 * 60 * 60 * 24))

  if (hoy > venc) return { label: 'VENCIDA', color: 'bg-red-100 text-red-700', dot: 'bg-red-500', order: 2 }
  if (diff <= 5) return { label: 'POR VENCER', color: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500', order: 1 }
  return { label: 'VIGENTE', color: 'bg-green-100 text-green-700', dot: 'bg-green-500', order: 0 }
}

/**
 * Formatea una fecha ISO (YYYY-MM-DD) al formato dd/mm/yyyy.
 */
export function fmtDate(iso) {
  if (!iso || typeof iso !== 'string') return '—'
  const parts = iso.split('-')
  if (parts.length !== 3) return '—'
  const [y, m, d] = parts
  if (!y || !m || !d) return '—'
  return `${d}/${m}/${y}`
}

/**
 * Formatea un objeto Date a dd/mm/yyyy.
 */
export function fmtDateObj(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '—'
  const d = String(date.getDate()).padStart(2, '0')
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const y = date.getFullYear()
  return `${d}/${m}/${y}`
}
