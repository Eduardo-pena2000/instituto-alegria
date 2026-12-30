import { Router } from 'express'
import { randomUUID } from 'crypto'
import { z } from 'zod'
import prisma from '../lib/prisma.js'
import stripe from '../lib/stripe.js'
import { getCurrentTuition, calculateNextUltimoPago } from '../shared/tuition.js'
import { localISODate } from '../shared/helpers.js'
import { authenticateAdmin, authenticateAny } from '../middleware/auth.js'
import { logAudit } from '../lib/audit.js'

const router = Router()

const RecordPaymentSchema = z.object({
  studentId: z.string().trim().min(1),
  stripePaymentId: z.string().trim().startsWith('pi_'),
})

const AdminRecordPaymentSchema = z.object({
  studentId: z.string().trim().min(1),
})

// GET /api/payments — admin only
router.get('/', authenticateAdmin, async (req, res) => {
  try {
    const payments = await prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 500,
    })
    res.json(payments)
  } catch (err) {
    console.error('Get payments error:', err)
    res.status(500).json({ error: 'Error al obtener pagos' })
  }
})

// GET /api/payments/student/:studentId — parent (own student only)
router.get('/student/:studentId', authenticateAny, async (req, res) => {
  try {
    if (req.user.role === 'parent' && req.user.studentId !== req.params.studentId) {
      return res.status(403).json({ error: 'Acceso denegado' })
    }

    const [payments, storeOrders] = await Promise.all([
      prisma.payment.findMany({
        where: { studentId: req.params.studentId },
      }),
      prisma.storeOrder.findMany({
        where: { studentId: req.params.studentId },
      }),
    ])

    const normalizedPayments = payments.map(p => ({
      ...p,
      type: 'tuition',
      method: p.stripePaymentId ? 'online' : 'manual',
      title: 'Pago de Colegiatura',
      displayAmount: p.amount,
      createdAtStr: p.createdAt.toISOString(),
    }))

    const normalizedStoreOrders = storeOrders.map(o => ({
      ...o,
      type: 'store',
      title: 'Compra en Tienda Escolar',
      folio: o.id.slice(0, 8).toUpperCase(),
      displayAmount: o.totalCents / 100,
      createdAtStr: o.createdAt.toISOString(),
    }))

    const merged = [...normalizedPayments, ...normalizedStoreOrders]
      .sort((a, b) => b.createdAtStr.localeCompare(a.createdAtStr))

    res.json(merged)
  } catch (err) {
    console.error('Get student payments error:', err)
    res.status(500).json({ error: 'Error al obtener pagos' })
  }
})

// POST /api/payments/record — called after successful Stripe payment
router.post('/record', authenticateAny, async (req, res) => {
  try {
    if (!stripe) {
      return res.status(503).json({ error: 'Stripe no está configurado' })
    }
    const parsed = RecordPaymentSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'studentId y stripePaymentId válidos son requeridos' })
    }
    const { studentId, stripePaymentId } = parsed.data

    if (req.user.role === 'parent' && req.user.studentId !== studentId) {
      return res.status(403).json({ error: 'Acceso denegado' })
    }

    let paymentIntent
    try {
      paymentIntent = await stripe.paymentIntents.retrieve(stripePaymentId)
      if (paymentIntent.status !== 'succeeded') {
        return res.status(400).json({ error: 'El pago no ha sido completado en Stripe' })
      }
      if (paymentIntent.metadata.concept !== 'Colegiatura mensual') {
        return res.status(400).json({ error: 'El pago proporcionado no es válido para colegiatura' })
      }
      if (paymentIntent.metadata.studentId !== studentId) {
        return res.status(400).json({ error: 'El pago no corresponde a este alumno' })
      }
    } catch (stripeErr) {
      console.error('Stripe verification error:', stripeErr.message)
      return res.status(400).json({ error: 'No se pudo verificar el pago con Stripe' })
    }

    const student = await prisma.student.findUnique({ where: { id: studentId } })
    if (!student) {
      return res.status(404).json({ error: 'Alumno no encontrado' })
    }

    const existing = await prisma.payment.findFirst({
      where: { stripePaymentId },
    })
    if (existing) {
      return res.json({ ...existing, ultimoPago: student.ultimoPago })
    }

    const today = localISODate()
    const folio = randomUUID().slice(0, 12).toUpperCase()
    const nextUltimoPago = calculateNextUltimoPago(student.ultimoPago)
    const paidAmountMxn = Math.round(paymentIntent.amount / 100)

    try {
      const [payment] = await prisma.$transaction([
        prisma.payment.create({
          data: {
            studentId: student.id,
            studentName: `${student.nombre} ${student.apellido}`,
            nivel: student.nivel,
            amount: paidAmountMxn,
            date: today,
            folio,
            stripePaymentId,
          },
        }),
        prisma.student.update({
          where: { id: studentId },
          data: { ultimoPago: nextUltimoPago },
        }),
      ])
      res.status(201).json({ ...payment, ultimoPago: nextUltimoPago })
    } catch (txErr) {
      if (txErr.code === 'P2002') {
        const [dupPayment, freshStudent] = await Promise.all([
          prisma.payment.findFirst({ where: { stripePaymentId } }),
          prisma.student.findUnique({ where: { id: studentId }, select: { ultimoPago: true } }),
        ])
        if (dupPayment) return res.json({ ...dupPayment, ultimoPago: freshStudent?.ultimoPago })
      }
      throw txErr
    }
  } catch (err) {
    console.error('Record payment error:', err)
    res.status(500).json({ error: 'Error al registrar pago' })
  }
})

// POST /api/payments/admin-record — admin registers a cash/manual payment (no Stripe)
router.post('/admin-record', authenticateAdmin, async (req, res) => {
  try {
    const parsed = AdminRecordPaymentSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'studentId es requerido' })
    }
    const { studentId } = parsed.data

    const student = await prisma.student.findUnique({ where: { id: studentId } })
    if (!student) {
      return res.status(404).json({ error: 'Alumno no encontrado' })
    }

    const amount = getCurrentTuition(student.nivel)
    if (amount <= 0) {
      return res.status(400).json({ error: 'Este alumno no tiene colegiatura activa' })
    }

    const today = localISODate()
    const folio = randomUUID().slice(0, 12).toUpperCase()
    const nextUltimoPago = calculateNextUltimoPago(student.ultimoPago)

    const [payment] = await prisma.$transaction([
      prisma.payment.create({
        data: {
          studentId: student.id,
          studentName: `${student.nombre} ${student.apellido}`,
          nivel: student.nivel,
          amount,
          date: today,
          folio,
          stripePaymentId: null,
        },
      }),
      prisma.student.update({
        where: { id: studentId },
        data: { ultimoPago: nextUltimoPago },
      }),
    ])

    await logAudit(req, {
      action: 'RECORD_MANUAL_PAYMENT',
      target: `${student.nombre} ${student.apellido}`,
      details: `Folio #${folio} — $${payment.amount} MXN`,
    })

    res.status(201).json({ ...payment, ultimoPago: nextUltimoPago })
  } catch (err) {
    console.error('Admin record payment error:', err)
    res.status(500).json({ error: 'Error al registrar pago' })
  }
})

export default router
