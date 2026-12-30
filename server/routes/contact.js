import { Router } from 'express'
import { z } from 'zod'
import prisma from '../lib/prisma.js'

const router = Router()

const ContactSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(100),
  phone: z.string().trim().max(30).optional().default(''),
  subject: z.string().trim().min(1).max(100),
  message: z.string().trim().min(1).max(2000),
})

// POST /api/contact
router.post('/', async (req, res) => {
  try {
    const parsed = ContactSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'Datos inválidos', details: parsed.error.flatten() })
    }

    await prisma.contactMessage.create({ data: parsed.data })
    res.status(201).json({ success: true })
  } catch (err) {
    console.error('Contact form error:', err)
    res.status(500).json({ error: 'Error al enviar mensaje' })
  }
})

export default router
