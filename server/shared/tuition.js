import { parseISODate, localISODate, getMexicoDateParts } from './helpers.js'

/**
 * Fuente única de verdad para los montos y fechas de colegiatura.
 * Se usa en rutas, servicios y webhook (siempre en hora de México).
 */

const BASE_RATES = {
  preescolar: { normal: 1500, late1: 1650, late2: 1800 },
  primaria: { normal: 2200, late1: 2350, late2: 2500 },
  secundaria: { normal: 2400, late1: 2550, late2: 2700 },
}

export function getCurrentTuition(level, now = new Date()) {
  const key = (level || '').trim().toLowerCase()
  if (key === 'egresado') return 0

  const { day } = getMexicoDateParts(now)
  const rates = BASE_RATES[key] || BASE_RATES.primaria // fallback

  if (day >= 1 && day <= 10) return rates.normal
  if (day >= 11 && day <= 20) return rates.late1
  return rates.late2
}

export function getCurrentTuitionCents(level, now = new Date()) {
  return getCurrentTuition(level, now) * 100
}

export function calculateNextUltimoPago(currentUltimoPagoStr, now = new Date()) {
  const { year, month, day } = getMexicoDateParts(now)
  const today = new Date(year, month - 1, day)
  const todayStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`

  const parsed = parseISODate(currentUltimoPagoStr)
  if (!parsed) return todayStr

  const currentVencimiento = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + 30)
  if (currentVencimiento > today) {
    // Alumno está al corriente, el pago adelanta un mes a partir de su último pago registrado
    const y = currentVencimiento.getFullYear()
    const m = String(currentVencimiento.getMonth() + 1).padStart(2, '0')
    const d = String(currentVencimiento.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
  // Alumno tiene adeudo, el nuevo mes cuenta a partir de hoy (hora México)
  return todayStr
}
