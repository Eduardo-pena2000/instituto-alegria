import { Router } from 'express'
import { z } from 'zod'
import { authenticateAdmin, authenticateAny } from '../middleware/auth.js'
import { STORE_PRODUCTS, getProductPrice } from '../../src/utils/storeData.js'
import stripe from '../lib/stripe.js'
import prisma from '../lib/prisma.js'
import { logAudit } from '../lib/audit.js'
import { localISODate } from '../shared/helpers.js'

const router = Router()

// Prebuild O(1) lookup map from server-side catalog
const PRODUCT_BY_ID = new Map()
for (const level of Object.values(STORE_PRODUCTS)) {
  for (const category of Object.values(level)) {
    for (const product of category) {
      PRODUCT_BY_ID.set(product.id, product)
    }
  }
}

const CartItemSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1).max(200).optional(),
  price: z.number().positive().optional(),
  qty: z.number().int().min(1).max(50),
  selectedSize: z.string().trim().max(20).nullable().optional(),
})

const StoreCheckoutSchema = z.object({
  items: z.array(CartItemSchema).min(1).max(50),
  studentName: z.string().trim().min(1).max(200),
  studentId: z.string().trim().min(1).max(100),
  receiptEmail: z.string().trim().email().max(200).optional().or(z.literal('')).transform(v => v || undefined),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
})

const RecordOrderSchema = z.object({
  studentId: z.string().trim().min(1),
  items: z.array(CartItemSchema).min(1).max(50),
  stripePaymentId: z.string().trim().startsWith('pi_'),
})

const UpdateStatusSchema = z.object({
  status: z.enum(['pending', 'delivered', 'cancelled']),
})

export function buildVerifiedOrderItems(items) {
  let totalCents = 0
  const verifiedItems = []

  for (const item of items) {
    const catalogProduct = PRODUCT_BY_ID.get(item.id)
    if (!catalogProduct) {
      return { error: `Producto no encontrado: ${item.name || item.id}` }
    }

    let resolvedSize = null
    if (Array.isArray(catalogProduct.sizes) && catalogProduct.sizes.length > 0) {
      if (!item.selectedSize || !catalogProduct.sizes.includes(item.selectedSize)) {
        return { error: `Talla inválida para ${catalogProduct.name}` }
      }
      resolvedSize = item.selectedSize
    }

    const unitPrice = getProductPrice(catalogProduct, resolvedSize)
    totalCents += Math.round(unitPrice * 100) * item.qty
    verifiedItems.push({
      id: catalogProduct.id,
      name: catalogProduct.name,
      price: unitPrice,
      image: catalogProduct.image,
      qty: item.qty,
      selectedSize: resolvedSize,
    })
  }

  return { totalCents, verifiedItems }
}

export function reconstructStoreItemsFromMetadata(metadata = {}, amountCents = 0) {
  if (metadata.itemsCompact) {
    try {
      const compact = JSON.parse(metadata.itemsCompact)
      if (Array.isArray(compact) && compact.length > 0) {
        const mapped = compact.map(c => ({
          id: c.id,
          qty: Number(c.q) || 1,
          selectedSize: c.s || null,
        }))
        const rebuilt = buildVerifiedOrderItems(mapped)
        if (!rebuilt.error && rebuilt.verifiedItems.length > 0) {
          return rebuilt.verifiedItems
        }
      }
    } catch {
      // Fall through to summary item
    }
  }

  return [
    {
      id: 'store-webhook',
      name: metadata.items || 'Compra en Tienda Escolar',
      price: Math.round((Number(amountCents) || 0) / 100),
      image: '🛍️',
      qty: 1,
      selectedSize: null,
    },
  ]
}

// POST /api/store/create-payment-intent
router.post('/create-payment-intent', authenticateAny, async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: 'Stripe no está configurado. Agrega STRIPE_SECRET_KEY al .env' })
  }

  const parsed = StoreCheckoutSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Datos del carrito inválidos', details: parsed.error.flatten() })
  }

  const { items, studentName, studentId, receiptEmail, idempotencyKey } = parsed.data

  if (req.user.role === 'parent' && req.user.studentId !== studentId) {
    return res.status(403).json({ error: 'Acceso denegado' })
  }

  const result = buildVerifiedOrderItems(items)
  if (result.error) {
    return res.status(400).json({ error: result.error })
  }
  const { totalCents, verifiedItems } = result

  if (totalCents < 1000) {
    return res.status(400).json({ error: 'El monto mínimo de compra es $10 MXN' })
  }

  try {
    let resolvedStudentName = studentName
    if (studentId) {
      const student = await prisma.student.findUnique({
        where: { id: studentId },
        select: { nombre: true, apellido: true },
      })
      if (!student) {
        return res.status(404).json({ error: 'Alumno no encontrado' })
      }
      resolvedStudentName = `${student.nombre} ${student.apellido}`
    }

    const itemsSummary = verifiedItems
      .map(i => `${i.name}${i.selectedSize ? ` (${i.selectedSize})` : ''} ×${i.qty}`)
      .join(', ')

    const compactPayload = JSON.stringify(
      verifiedItems.map(i => ({
        id: i.id,
        q: i.qty,
        ...(i.selectedSize ? { s: i.selectedSize } : {}),
      }))
    )

    const stripeOptions = idempotencyKey ? { idempotencyKey } : undefined

    const paymentIntent = await stripe.paymentIntents.create({
      amount: totalCents,
      currency: 'mxn',
      ...(receiptEmail && { receipt_email: receiptEmail }),
      metadata: {
        type: 'store_purchase',
        studentName: resolvedStudentName,
        studentId: studentId || '',
        items: itemsSummary.slice(0, 500),
        ...(compactPayload.length <= 500 ? { itemsCompact: compactPayload } : {}),
        itemCount: items.length.toString(),
      },
      description: `Tienda Escolar — ${resolvedStudentName} — ${items.length} artículo(s)`,
    }, stripeOptions)

    res.json({
      clientSecret: paymentIntent.client_secret,
      totalCents,
    })
  } catch (err) {
    console.error('Store Stripe error:', err)
    res.status(500).json({ error: 'Error al crear la sesión de pago. Intenta de nuevo.' })
  }
})

// POST /api/store/record-order
router.post('/record-order', authenticateAny, async (req, res) => {
  try {
    if (!stripe) {
      return res.status(503).json({ error: 'Stripe no está configurado' })
    }

    const parsed = RecordOrderSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'Datos del pedido inválidos', details: parsed.error.flatten() })
    }

    const { studentId, items, stripePaymentId } = parsed.data

    if (req.user.role === 'parent' && req.user.studentId !== studentId) {
      return res.status(403).json({ error: 'Acceso denegado' })
    }

    const result = buildVerifiedOrderItems(items)
    if (result.error) {
      return res.status(400).json({ error: result.error })
    }
    const { totalCents: verifiedTotalCents, verifiedItems } = result

    let paymentIntent
    try {
      paymentIntent = await stripe.paymentIntents.retrieve(stripePaymentId)
      if (paymentIntent.status !== 'succeeded') {
        return res.status(400).json({ error: 'El pago no ha sido completado en Stripe' })
      }
      if (paymentIntent.metadata.type !== 'store_purchase') {
        return res.status(400).json({ error: 'El pago proporcionado no es válido para la tienda' })
      }
      if (paymentIntent.amount !== verifiedTotalCents) {
        return res.status(400).json({ error: 'El monto del pago no coincide con los artículos del pedido' })
      }
      if (paymentIntent.metadata.studentId !== studentId) {
        return res.status(400).json({ error: 'El pago no corresponde a este alumno' })
      }
    } catch (stripeErr) {
      console.error('Stripe verification error:', stripeErr.message)
      return res.status(400).json({ error: 'No se pudo verificar el pago con Stripe' })
    }

    const existing = await prisma.storeOrder.findUnique({
      where: { stripePaymentId },
    })
    if (existing) {
      return res.json(existing)
    }

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, nombre: true, apellido: true },
    })
    if (!student) {
      return res.status(404).json({ error: 'Alumno no encontrado' })
    }

    const today = localISODate()

    try {
      const order = await prisma.storeOrder.create({
        data: {
          studentId: student.id,
          studentName: `${student.nombre} ${student.apellido}`,
          items: verifiedItems,
          totalCents: verifiedTotalCents,
          status: 'pending',
          stripePaymentId,
          date: today,
        },
      })
      res.status(201).json(order)
    } catch (txErr) {
      if (txErr.code === 'P2002') {
        const dup = await prisma.storeOrder.findUnique({ where: { stripePaymentId } })
        if (dup) return res.json(dup)
      }
      throw txErr
    }
  } catch (err) {
    console.error('Record store order error:', err)
    res.status(500).json({ error: 'Error al registrar el pedido' })
  }
})

// GET /api/store/orders - Admin only
router.get('/orders', authenticateAdmin, async (req, res) => {
  try {
    const orders = await prisma.storeOrder.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    res.json(orders)
  } catch (err) {
    console.error('Get store orders error:', err)
    res.status(500).json({ error: 'Error al obtener los pedidos' })
  }
})

// PUT /api/store/orders/:id/status - Admin only
router.put('/orders/:id/status', authenticateAdmin, async (req, res) => {
  try {
    const parsed = UpdateStatusSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'Estado inválido' })
    }

    const order = await prisma.storeOrder.update({
      where: { id: req.params.id },
      data: { status: parsed.data.status },
    })
    await logAudit(req, {
      action: 'UPDATE_STORE_ORDER',
      target: `Pedido #${order.id.slice(0, 8).toUpperCase()}`,
      details: `Estado -> ${parsed.data.status}`,
    })
    res.json(order)
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ error: 'Pedido no encontrado' })
    }
    console.error('Update store order error:', err)
    res.status(500).json({ error: 'Error al actualizar el pedido' })
  }
})

export default router
