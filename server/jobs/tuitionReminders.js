import prisma from '../lib/prisma.js'
import { sendWhatsAppReminder } from '../services/whatsapp.js'
import { getTuitionStatus } from '../shared/helpers.js'

const BATCH_SIZE = 5

export async function checkAndSendReminders() {
  console.log(`[${new Date().toISOString()}] Checking monthly tuition reminders...`)

  const now = new Date()
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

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

  // Max 1 successful reminder per student per calendar month
  const notifiedThisMonth = new Set(monthNotifications.map(n => n.studentId))

  const toNotify = []
  let skipped = 0

  for (const student of students) {
    const status = getTuitionStatus(student.ultimoPago)
    if (status.type === 'vigente') continue

    if (notifiedThisMonth.has(student.id)) {
      skipped++
      continue
    }

    toNotify.push({ student, status })
  }

  let sent = 0
  let failed = 0

  for (let i = 0; i < toNotify.length; i += BATCH_SIZE) {
    const batch = toNotify.slice(i, i + BATCH_SIZE)
    const results = await Promise.all(
      batch.map(async ({ student, status }) => {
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
        return result.success
      })
    )

    for (const ok of results) {
      if (ok) sent++
      else failed++
    }
  }

  const summary = `Monthly reminders complete: ${sent} sent, ${failed} failed, ${skipped} skipped (already notified this month)`
  console.log(`[${new Date().toISOString()}] ${summary}`)
  return { sent, failed, skipped }
}
