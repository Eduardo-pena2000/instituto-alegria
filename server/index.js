/**
 * Instituto Educativo Alegría — Production API Server
 */

import './lib/env.js'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { z } from 'zod'
import prisma from './lib/prisma.js'
import stripe from './lib/stripe.js'
import { getCurrentTuitionCents, calculateNextUltimoPago } from './shared/tuition.js'
import { localISODate } from './shared/helpers.js'
import path from 'path'
import { fileURLToPath } from 'url'
import { randomUUID } from 'crypto'
import cron from 'node-cron'
import authRoutes from './routes/auth.js'
import studentRoutes from './routes/students.js'
import paymentRoutes from './routes/payments.js'
import contactRoutes from './routes/contact.js'
import notificationRoutes from './routes/notifications.js'
import storeRoutes, { reconstructStoreItemsFromMetadata } from './routes/store.js'
import auditRoutes from './routes/audit.js'
import { checkAndSendReminders } from './jobs/tuitionReminders.js'
import { authenticateAny } from './middleware/auth.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// ── Fail-fast: validate required env vars ──────────────────
const REQUIRED_ENV = ['JWT_SECRET', 'DATABASE_URL']
for (const key of REQUIRED_ENV) {
  if (!process.env[key]) {
    console.error(`FATAL: ${key} environment variable is not set`)
    process.exit(1)
  }
}

if (process.env.JWT_SECRET.length < 32) {
  console.warn('WARNING: JWT_SECRET has fewer than 32 characters — use a stronger secret in production')
}
if (!process.env.STRIPE_SECRET_KEY) {
  console.warn('WARNING: STRIPE_SECRET_KEY not set — payment endpoints will not work')
}
if (!process.env.STRIPE_WEBHOOK_SECRET) {
  console.warn('WARNING: STRIPE_WEBHOOK_SECRET not set — webhooks will fail signature verification')
}

const isProduction = process.env.NODE_ENV === 'production'
const app = express()
app.set('trust proxy', 1)
const PORT = process.env.PORT || 3001

// ── Security middleware ────────────────────────────────────
const connectSrc = ["'self'", "https://api.stripe.com"]
if (!isProduction) {
  connectSrc.push("ws:", "wss:")
}

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "https://js.stripe.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https://*.stripe.com"],
      frameSrc: ["'self'", "https://js.stripe.com", "https://hooks.stripe.com", "https://www.google.com"],
      connectSrc,
    },
  },
  frameguard: { action: 'deny' },
  crossOriginEmbedderPolicy: false,
}))

app.use((_req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  next()
})

// CORS — environment-driven origins (same-origin only in production if unset)
const ALLOWED_ORIGINS = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map(s => s.trim()).filter(Boolean)
  : (isProduction ? false : ['http://localhost:5173'])

app.use(cors({
  origin: ALLOWED_ORIGINS,
  credentials: true,
}))

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes. Intenta de nuevo en 15 minutos.' },
})

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Intenta de nuevo en 15 minutos.' },
})

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados mensajes enviados. Intenta de nuevo más tarde.' },
})

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes de pago. Intenta de nuevo en 15 minutos.' },
})

// ── Webhook route FIRST (needs raw body, before express.json) ──
app.post('/api/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: 'Stripe no configurado' })
  }
  const sig = req.headers['stripe-signature']
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

  if (!webhookSecret) {
    console.error('Webhook rejected: STRIPE_WEBHOOK_SECRET not configured')
    return res.status(500).json({ error: 'Webhook not configured' })
  }

  let event
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret)
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message)
    return res.status(400).json({ error: 'Webhook verification failed' })
  }

  if (event.type === 'payment_intent.succeeded') {
    const intent = event.data.object

    if (intent.metadata.concept === 'Colegiatura mensual') {
      console.log(`Pago de colegiatura exitoso: ${intent.metadata.studentName} — ${intent.amount / 100} MXN`)

      const studentId = intent.metadata.studentId
      if (studentId) {
        try {
          const student = await prisma.student.findUnique({ where: { id: studentId } })
          if (student) {
            const existing = await prisma.payment.findFirst({
              where: { stripePaymentId: intent.id },
            })
            if (existing) {
              console.log(`Webhook: Pago de colegiatura ya registrado (stripePaymentId: ${intent.id})`)
            } else {
              const today = localISODate()
              const nextUltimoPago = calculateNextUltimoPago(student.ultimoPago)
              await prisma.$transaction([
                prisma.payment.create({
                  data: {
                    studentId: student.id,
                    studentName: `${student.nombre} ${student.apellido}`,
                    nivel: student.nivel,
                    amount: Math.round(intent.amount / 100),
                    date: today,
                    folio: randomUUID().slice(0, 12).toUpperCase(),
                    stripePaymentId: intent.id,
                  },
                }),
                prisma.student.update({
                  where: { id: studentId },
                  data: { ultimoPago: nextUltimoPago },
                }),
              ])
              console.log('Webhook: Pago de colegiatura registrado exitosamente')
            }
          }
        } catch (err) {
          if (err.code === 'P2002') {
            console.log(`Webhook: Pago de colegiatura duplicado evitado por restricción única (stripePaymentId: ${intent.id})`)
          } else {
            console.error('Webhook DB error:', err)
            return res.status(500).json({ error: 'Database error processing webhook' })
          }
        }
      }
    } else if (intent.metadata.type === 'store_purchase') {
      console.log(`Webhook: Compra de tienda recibida (${intent.id})`)
      const studentId = intent.metadata.studentId
      if (studentId) {
        try {
          const existing = await prisma.storeOrder.findUnique({
            where: { stripePaymentId: intent.id },
          })
          if (existing) {
            console.log(`Webhook: Pedido de tienda ya registrado (${intent.id})`)
          } else {
            const student = await prisma.student.findUnique({
              where: { id: studentId },
              select: { id: true, nombre: true, apellido: true },
            })
            if (student) {
              const items = reconstructStoreItemsFromMetadata(intent.metadata, intent.amount)
              await prisma.storeOrder.create({
                data: {
                  studentId: student.id,
                  studentName: `${student.nombre} ${student.apellido}`,
                  items,
                  totalCents: intent.amount,
                  status: 'pending',
                  stripePaymentId: intent.id,
                  date: localISODate(),
                },
              })
              console.log(`Webhook: Pedido de tienda registrado exitosamente (${intent.id})`)
            }
          }
        } catch (err) {
          if (err.code === 'P2002') {
            console.log(`Webhook: Pedido duplicado evitado (${intent.id})`)
          } else {
            console.error('Webhook store DB error:', err)
            return res.status(500).json({ error: 'Database error processing store webhook' })
          }
        }
      }
    }
  }

  res.json({ received: true })
})

// ── JSON parser for all other routes ───────────────────────
app.use(express.json({ limit: '1mb' }))

// Content-Type enforcement for mutation requests (CSRF protection)
app.use('/api/', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const ct = req.headers['content-type'] || ''
    if (!ct.includes('application/json')) {
      return res.status(400).json({ error: 'Content-Type must be application/json' })
    }
  }
  next()
})

// ── Rate limiters ──────────────────────────────────────────
app.use('/api/auth/admin/login', authLimiter)
app.use('/api/auth/parent/login', authLimiter)
app.use('/api/auth/admin/change-password', authLimiter)
app.use('/api/auth/parent/change-pin', authLimiter)
app.use('/api/contact/', contactLimiter)
app.use('/api/create-payment-intent', paymentLimiter)
app.use('/api/payments/record', paymentLimiter)
app.use('/api/store/create-payment-intent', paymentLimiter)
app.use('/api/store/record-order', paymentLimiter)
app.use('/api/', apiLimiter)

// ── Routes ─────────────────────────────────────────────────
app.use('/api/auth', authRoutes)
app.use('/api/students', studentRoutes)
app.use('/api/payments', paymentRoutes)
app.use('/api/contact', contactRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/store', storeRoutes)
app.use('/api/audit', auditRoutes)

// Stripe PaymentIntent creation
const PaymentIntentSchema = z.object({
  studentId: z.string().trim().min(1),
  parentEmail: z.string().trim().email().optional().or(z.literal('')).transform(v => v || undefined),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
})

app.post('/api/create-payment-intent', authenticateAny, async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: 'Stripe no está configurado. Agrega STRIPE_SECRET_KEY al .env' })
  }

  const parsed = PaymentIntentSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Datos inválidos', details: parsed.error.flatten() })
  }

  const { parentEmail, studentId, idempotencyKey } = parsed.data

  if (req.user.role === 'parent' && req.user.studentId !== studentId) {
    return res.status(403).json({ error: 'Acceso denegado' })
  }

  try {
    const student = await prisma.student.findUnique({ where: { id: studentId } })
    if (!student) {
      return res.status(404).json({ error: 'Alumno no encontrado' })
    }

    const fullName = `${student.nombre} ${student.apellido}`
    const cents = getCurrentTuitionCents(student.nivel)
    if (cents <= 0) {
      return res.status(400).json({ error: 'Este alumno no tiene colegiatura activa' })
    }
    const stripeOptions = idempotencyKey ? { idempotencyKey } : undefined

    const paymentIntent = await stripe.paymentIntents.create({
      amount: cents,
      currency: 'mxn',
      metadata: {
        studentName: fullName,
        grade: student.grado,
        level: student.nivel,
        studentId,
        concept: 'Colegiatura mensual',
      },
      receipt_email: parentEmail || undefined,
      description: `Colegiatura mensual — ${fullName} — ${student.grado} (${student.nivel})`,
    }, stripeOptions)

    res.json({ clientSecret: paymentIntent.client_secret })
  } catch (error) {
    console.error('Stripe error:', error)
    res.status(500).json({ error: 'Error procesando el pago. Intente de nuevo.' })
  }
})

// Health check
app.get('/api/health', (_, res) => res.json({ status: 'ok', timestamp: new Date() }))

// ── Serve frontend static build ──────────────────────────
const clientBuildPath = path.join(__dirname, '..', 'dist')
app.use(express.static(clientBuildPath))

// SPA fallback — any non-API route serves index.html
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Endpoint not found' })
  }
  res.sendFile(path.join(clientBuildPath, 'index.html'))
})

// ── Global error handler ────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error('Unhandled error:', err.stack || err)
  res.status(500).json({ error: 'Error interno del servidor' })
})

// ── WhatsApp reminder cron job (explicit opt-in) ────────────
if (process.env.ENABLE_WHATSAPP_REMINDERS === 'true' && process.env.TWILIO_ACCOUNT_SID) {
  cron.schedule('0 9 * * *', () => {
    console.log('Running scheduled monthly tuition reminders...')
    checkAndSendReminders().catch(err => console.error('Cron reminder error:', err))
  }, { timezone: 'America/Mexico_City' })
  console.log('WhatsApp reminders cron scheduled (daily at 9:00 AM America/Mexico_City)')
} else {
  console.log('WhatsApp automatic reminders disabled')
}

// ── Start server & graceful shutdown ───────────────────────
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`\nInstituto Alegria — API Server`)
  console.log(`Running on http://0.0.0.0:${PORT}`)
  console.log(`Endpoints:`)
  console.log(`  POST /api/auth/admin/login`)
  console.log(`  POST /api/auth/parent/login`)
  console.log(`  GET  /api/auth/admin/me`)
  console.log(`  GET  /api/auth/parent/me`)
  console.log(`  POST /api/auth/admin/logout`)
  console.log(`  POST /api/auth/parent/logout`)
  console.log(`  PUT  /api/auth/admin/change-password`)
  console.log(`  PUT  /api/auth/parent/change-pin`)
  console.log(`  GET  /api/students`)
  console.log(`  GET  /api/students/:id`)
  console.log(`  POST /api/students`)
  console.log(`  PUT  /api/students/:id`)
  console.log(`  DELETE /api/students/:id`)
  console.log(`  POST /api/create-payment-intent`)
  console.log(`  GET  /api/payments`)
  console.log(`  GET  /api/payments/student/:studentId`)
  console.log(`  POST /api/payments/record`)
  console.log(`  POST /api/payments/admin-record (admin)`)
  console.log(`  POST /api/store/create-payment-intent`)
  console.log(`  POST /api/store/record-order`)
  console.log(`  GET  /api/store/orders (admin)`)
  console.log(`  PUT  /api/store/orders/:id/status (admin)`)
  console.log(`  POST /api/contact`)
  console.log(`  POST /api/webhook`)
  console.log(`  GET  /api/notifications`)
  console.log(`  GET  /api/notifications/status`)
  console.log(`  GET  /api/notifications/student/:studentId`)
  console.log(`  GET  /api/notifications/pending`)
  console.log(`  POST /api/notifications/send-now`)
  console.log(`  POST /api/notifications/send/:studentId`)
  console.log(`  GET  /api/audit`)
  console.log(`  POST /api/audit/export-csv`)
  console.log(`  GET  /api/health\n`)
})

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`)
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
