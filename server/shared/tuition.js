import { parseISODate } from './helpers.js'

/**
 * Fuente única de verdad para los montos y fechas de colegiatura.
 * Se usa en rutas, servicios y webhook.
 */

const BASE_RATES = {
  preescolar: { normal: 1500, late1: 1650, late2: 1800 },
  primaria: { normal: 2200, late1: 2350, late2: 2500 },
  secundaria: { normal: 2400, late1: 2550, late2: 2700 },
}

export function getCurrentTuition(level) {
  const day = new Date().getDate()
  const rates = BASE_RATES[level] || BASE_RATES.primaria // fallback

  if (day >= 1 && day <= 10) return rates.normal
  if (day >= 11 && day <= 20) return rates.late1
  return rates.late2
}

export function getCurrentTuitionCents(level) {
  return getCurrentTuition(level) * 100
}

function toLocalISODate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function calculateNextUltimoPago(currentUltimoPagoStr) {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const todayStr = toLocalISODate(today)

  const parsed = parseISODate(currentUltimoPagoStr)
  if (!parsed) return todayStr

  const currentVencimiento = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + 30)
  if (currentVencimiento > today) {
    // Alumno está al corriente, el pago adelanta un mes a partir de su último pago registrado
    return toLocalISODate(currentVencimiento)
  }
  // Alumno tiene adeudo, el nuevo mes cuenta a partir de hoy
  return todayStr
}
