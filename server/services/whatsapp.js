import twilio from 'twilio'
import { getCurrentTuition } from '../shared/tuition.js'
import { fmtDate, localISODate, normalizeMexicanPhone } from '../shared/helpers.js'

let client = null

function getClient() {
  if (!client) {
    const sid = process.env.TWILIO_ACCOUNT_SID
    const token = process.env.TWILIO_AUTH_TOKEN
    if (!sid || !token) return null
    client = twilio(sid, token)
  }
  return client
}

function getMxPrefix() {
  return process.env.TWILIO_MX_PREFIX === '+521' ? '+521' : '+52'
}

export function getTwilioConfigStatus() {
  return {
    configured: Boolean(
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_WHATSAPP_FROM
    ),
    hasTemplate: Boolean(process.env.TWILIO_CONTENT_SID),
    mxPrefix: getMxPrefix(),
  }
}

function buildMessage(student, status) {
  const amount = getCurrentTuition(student.nivel) || 0
  const urgency = status.type === 'vencida'
    ? 'se encuentra *VENCIDA*'
    : 'está *POR VENCER*'

  return [
    'Estimado(a) padre/madre de familia,',
    '',
    `Le informamos que la colegiatura de *${student.nombre} ${student.apellido}* (${student.nivel} ${student.grado}) ${urgency}.`,
    '',
    `Monto: *$${amount.toLocaleString('es-MX')} MXN*`,
    `Último pago: ${fmtDate(student.ultimoPago)}`,
    '',
    'Puede realizar su pago en línea en el siguiente enlace:',
    `${process.env.FRONTEND_URL || 'https://instituto-alegria.com'}/pago`,
    '',
    'Instituto Educativo Alegría',
  ].join('\n')
}

function buildTwilioPayload({ from, to, contentVariables, fallbackBody }) {
  const contentSid = process.env.TWILIO_CONTENT_SID?.trim()
  if (contentSid) {
    return {
      from,
      to,
      contentSid,
      contentVariables: JSON.stringify(contentVariables),
    }
  }
  return { from, to, body: fallbackBody }
}

export async function sendWhatsAppReminder(student, type) {
  if (process.env.ENABLE_WHATSAPP_REMINDERS !== 'true') {
    return { success: false, messageSid: null, error: 'Recordatorios automáticos desactivados temporalmente' }
  }

  const twilioClient = getClient()
  if (!twilioClient) {
    return { success: false, messageSid: null, error: 'Twilio not configured' }
  }

  const from = process.env.TWILIO_WHATSAPP_FROM
  if (!from) {
    return { success: false, messageSid: null, error: 'TWILIO_WHATSAPP_FROM not set' }
  }

  const phone = normalizeMexicanPhone(student.telefono)
  if (!phone) {
    return { success: false, messageSid: null, error: `Invalid phone: ${student.telefono}` }
  }

  const status = { type, label: type === 'vencida' ? 'VENCIDA' : 'POR VENCER' }
  const amount = getCurrentTuition(student.nivel) || 0
  const contentVariables = {
    1: `${student.nombre} ${student.apellido}`,
    2: `${student.nivel} ${student.grado}`,
    3: type === 'vencida' ? 'se encuentra vencida' : 'está próxima a vencer',
    4: amount.toLocaleString('es-MX'),
    5: fmtDate(student.ultimoPago),
  }

  const payload = buildTwilioPayload({
    from,
    to: `whatsapp:${getMxPrefix()}${phone}`,
    contentVariables,
    fallbackBody: buildMessage(student, status),
  })

  try {
    const message = await twilioClient.messages.create(payload)
    return { success: true, messageSid: message.sid, error: null }
  } catch (err) {
    console.error(`WhatsApp send failed for ${student.nombre} ${student.apellido}:`, err.message)
    return { success: false, messageSid: null, error: err.message }
  }
}

export async function sendTestWhatsApp(rawPhone) {
  const twilioClient = getClient()
  if (!twilioClient) {
    return { success: false, messageSid: null, error: 'Faltan credenciales TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN' }
  }

  const from = process.env.TWILIO_WHATSAPP_FROM
  if (!from) {
    return { success: false, messageSid: null, error: 'Falta configurar TWILIO_WHATSAPP_FROM' }
  }

  const phone = normalizeMexicanPhone(rawPhone)
  if (!phone) {
    return { success: false, messageSid: null, error: 'Número de teléfono inválido (debe ser de 10 dígitos de México)' }
  }

  const todayIso = localISODate()
  const testStudent = {
    nombre: 'Alumno de',
    apellido: 'Prueba',
    nivel: 'primaria',
    grado: '1°',
    ultimoPago: todayIso,
  }

  const contentVariables = {
    1: 'Alumno de Prueba',
    2: 'Primaria 1°',
    3: 'está próxima a vencer',
    4: '2,200',
    5: fmtDate(todayIso),
  }

  const payload = buildTwilioPayload({
    from,
    to: `whatsapp:${getMxPrefix()}${phone}`,
    contentVariables,
    fallbackBody: `[PRUEBA] ${buildMessage(testStudent, { type: 'por_vencer' })}`,
  })

  try {
    const message = await twilioClient.messages.create(payload)
    return { success: true, messageSid: message.sid, error: null }
  } catch (err) {
    console.error('WhatsApp test send failed:', err.message)
    return { success: false, messageSid: null, error: err.message }
  }
}
