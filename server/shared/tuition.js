import { parseISODate, localISODate } from './helpers.js'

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
  const key = (level || '').trim().toLowerCase()
  if (key === 'egresado') return 0

  const day = new Date().getDate()
  const rates = BASE_RATES[key] || BASE_RATES.primaria // fallback

  if (day >= 1 && day <= 10) return rates.normal
  if (day >= 11 && day <= 20) return rates.late1
  return rates.late2
}

export function getCurrentTuitionCents(level) {
  return getCurrentTuition(level) * 100
}

export function calculateNextUltimoPago(currentUltimoPagoStr) {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const todayStr = localISODate(today)

  const parsed = parseISODate(currentUltimoPagoStr)
  if (!parsed) return todayStr

  const currentVencimiento = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + 30)
  if (currentVencimiento > today) {
    // Alumno está al corriente, el pago adelanta un mes a partir de su último pago registrado
    return localISODate(currentVencimiento)
  }
  // Alumno tiene adeudo, el nuevo mes cuenta a partir de hoy
  return todayStr
}
