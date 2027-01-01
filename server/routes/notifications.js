import { Router } from 'express'
import { z } from 'zod'
import prisma from '../lib/prisma.js'
import { authenticateAdmin, authenticateAny } from '../middleware/auth.js'
import { sendWhatsAppReminder, sendTestWhatsApp, getTwilioConfigStatus } from '../services/whatsapp.js'
import { getTuitionStatus, getMexicoStartOfMonth } from '../shared/helpers.js'
import { checkAndSendReminders } from '../jobs/tuitionReminders.js'
import { logAudit } from '../lib/audit.js'

const router = Router()

const isRemindersEnabled = () => process.env.ENABLE_WHATSAPP_REMINDERS === 'true'

const TestWhatsAppSchema = z.object({
  phone: z.string().trim().min(10).max(20),
})

// GET /api/notifications/status — admin only
router.get('/status', authenticateAdmin, (_req, res) => {
  res.json({
    enabled: isRemindersEnabled(),
    ...getTwilioConfigStatus(),
  })
})

// POST /api/notifications/test — safe single-number test (never touches student data)
router.post('/test', authenticateAdmin, async (req, res) => {
  const parsed = TestWhatsAppSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Ingresa un número válido de 10 dígitos' })
  }

  const result = await sendTestWhatsApp(parsed.data.phone)
  const digits = parsed.data.phone.replace(/\D/g, '')
  const maskedPhone = digits.length >= 4 ? `***${digits.slice(-4)}` : '****'

  await logAudit(req, {
    action: 'SEND_TEST_WHATSAPP',
    target: `Prueba a ${maskedPhone}`,
    details: result.success ? `SID: ${result.messageSid}` : `Fallido: ${result.error}`,
  })

  if (result.success) {
    return res.json({ message: 'Mensaje de prueba enviado', messageSid: result.messageSid })
  }
  return res.status(400).json({ error: result.error || 'No se pudo enviar el mensaje de prueba' })
})

// GET /api/notifications/student/:studentId — parent (own student only) or admin
router.get('/student/:studentId', authenticateAny, async (req, res) => {
  try {
    if (req.user.role === 'parent' && req.user.studentId !== req.params.studentId) {
      return res.status(403).json({ error: 'Acceso denegado' })
    }

    const notifications = await prisma.whatsAppNotification.findMany({
      where: { studentId: req.params.studentId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        type: true,
        status: true,
        createdAt: true,
      },
    })
    res.json(notifications)
  } catch (err) {
    console.error('Error fetching student notifications:', err)
    res.status(500).json({ error: 'Error al obtener recordatorios del alumno' })
  }
})

// GET /api/notifications — last 300 notifications (admin only)
router.get('/', authenticateAdmin, async (req, res) => {
  try {
    const notifications = await prisma.whatsAppNotification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 300,
      include: {
        student: { select: { nombre: true, apellido: true, nivel: true, grado: true } },
      },
    })
    res.json(notifications)
  } catch (err) {
    console.error('Error fetching notifications:', err)
    res.status(500).json({ error: 'Error al obtener notificaciones' })
  }
})

// GET /api/notifications/pending — students needing a monthly reminder (admin only)
router.get('/pending', authenticateAdmin, async (req, res) => {
  try {
    const startOfMonth = getMexicoStartOfMonth()

    const [students, monthNotifications] = await Promise.all([
      prisma.student.findMany({
        where: { nivel: { not: 'egresado' } },
        select: {
          id: true,
          nombre: true,
          apellido: true,
          nivel: true,
          grado: true,
          telefono: true,
          ultimoPago: true,
        },
      }),
      prisma.whatsAppNotification.findMany({
        where: {
          createdAt: { gte: startOfMonth },
          status: 'sent',
        },
        select: { studentId: true },
      }),
    ])

    const notifiedThisMonth = new Set(monthNotifications.map(n => n.studentId))

    const pending = []
    for (const student of students) {
      const status = getTuitionStatus(student.ultimoPago)
      if (status.type === 'vigente') continue

      pending.push({
        student: {
          id: student.id,
          nombre: student.nombre,
          apellido: student.apellido,
          nivel: student.nivel,
          grado: student.grado,
          telefono: student.telefono,
          ultimoPago: student.ultimoPago,
        },
        type: status.type,
        label: status.label,
        alreadyNotified: notifiedThisMonth.has(student.id),
      })
    }

    res.json(pending)
  } catch (err) {
    console.error('Error fetching pending notifications:', err)
    res.status(500).json({ error: 'Error al obtener pendientes' })
  }
})

// POST /api/notifications/send-now — trigger monthly reminders manually (admin only)
router.post('/send-now', authenticateAdmin, async (req, res) => {
  if (!isRemindersEnabled()) {
    return res.status(503).json({ error: 'Los recordatorios automáticos por WhatsApp están desactivados temporalmente.' })
  }
  try {
    const result = await checkAndSendReminders()
    await logAudit(req, {
      action: 'SEND_REMINDERS',
      details: `Enviados: ${result.sent}, Fallidos: ${result.failed}, Omitidos: ${result.skipped}`,
    })
    res.json({ message: 'Recordatorios procesados', ...result })
  } catch (err) {
    console.error('Error sending reminders:', err)
    res.status(500).json({ error: 'Error al enviar recordatorios' })
  }
})

// POST /api/notifications/send/:studentId — send reminder to specific student (admin only)
router.post('/send/:studentId', authenticateAdmin, async (req, res) => {
  if (!isRemindersEnabled()) {
    return res.status(503).json({ error: 'Los recordatorios automáticos por WhatsApp están desactivados temporalmente.' })
  }
  try {
    const student = await prisma.student.findUnique({ where: { id: req.params.studentId } })
    if (!student) {
      return res.status(404).json({ error: 'Alumno no encontrado' })
    }

    const status = getTuitionStatus(student.ultimoPago)
    if (status.type === 'vigente') {
      return res.status(400).json({ error: 'La colegiatura de este alumno está vigente' })
    }

    const result = await sendWhatsAppReminder(student, status.type)

    await prisma.whatsAppNotification.create({
      data: {
        studentId: student.id,
        type: status.type,
        phone: student.telefono,
        messageSid: result.messageSid,
        status: result.success ? 'sent' : 'failed',
        error: result.error,
      },
    })

    await logAudit(req, {
      action: 'SEND_REMINDER',
      target: `${student.nombre} ${student.apellido}`,
      details: result.success ? 'Enviado' : `Fallido: ${result.error}`,
    })

    if (result.success) {
      res.json({ message: 'Recordatorio enviado', messageSid: result.messageSid })
    } else {
      res.status(500).json({ error: `Error al enviar: ${result.error}` })
    }
  } catch (err) {
    console.error('Error sending individual reminder:', err)
    res.status(500).json({ error: 'Error al enviar recordatorio' })
  }
})

export default router
