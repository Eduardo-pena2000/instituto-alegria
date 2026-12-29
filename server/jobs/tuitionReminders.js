import prisma from '../lib/prisma.js'
import { sendWhatsAppReminder } from '../services/whatsapp.js'
import { getTuitionStatus } from '../shared/helpers.js'

export async function checkAndSendReminders() {
  console.log(`[${new Date().toISOString()}] Checking tuition reminders...`)

  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)

  // Fetch all data in 2 queries instead of N+1
  const [students, recentNotifications] = await Promise.all([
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
      where: { createdAt: { gte: oneDayAgo } },
      select: { studentId: true, type: true },
    }),
  ])

  // Build lookup set for fast checking
  const notifiedSet = new Set(
    recentNotifications.map(n => `${n.studentId}:${n.type}`)
  )

  let sent = 0
  let failed = 0
  let skipped = 0

  for (const student of students) {
    const status = getTuitionStatus(student.ultimoPago)

    // Only notify for por_vencer or vencida
    if (status.type === 'vigente') continue

    // Check if we already sent this type of notification in the last 24h
    if (notifiedSet.has(`${student.id}:${status.type}`)) {
      skipped++
      continue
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

    if (result.success) {
      sent++
    } else {
      failed++
    }
  }

  const summary = `Reminders complete: ${sent} sent, ${failed} failed, ${skipped} skipped (already notified)`
  console.log(`[${new Date().toISOString()}] ${summary}`)
  return { sent, failed, skipped }
}
