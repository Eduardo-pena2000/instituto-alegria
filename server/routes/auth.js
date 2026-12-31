import { Router } from 'express'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import prisma from '../lib/prisma.js'
import {
  authenticateAdmin,
  authenticateParent,
  ADMIN_COOKIE,
  PARENT_COOKIE,
  getCookieOptions,
} from '../middleware/auth.js'
import { STUDENT_PARENT_SELECT } from '../shared/studentSelects.js'
import { logAudit } from '../lib/audit.js'

const router = Router()

const AdminLoginSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200),
})

const ParentLoginSchema = z.object({
  curp: z.string().trim().length(18).transform(v => v.toUpperCase()),
})

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8).max(200),
})

const ChangePinSchema = z.object({
  currentPin: z.string().min(4).max(20),
  newPin: z.string().min(4).max(20),
})

// POST /api/auth/admin/login
router.post('/admin/login', async (req, res) => {
  try {
    const parsed = AdminLoginSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'Usuario y contraseña requeridos' })
    }
    const { username, password } = parsed.data

    const admin = await prisma.adminUser.findUnique({ where: { username } })
    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      return res.status(401).json({ error: 'Credenciales incorrectas' })
    }

    const expiresIn = process.env.JWT_EXPIRES_IN || '8h'
    const token = jwt.sign(
      { id: admin.id, username: admin.username, role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn, algorithm: 'HS256' }
    )

    res.cookie(ADMIN_COOKIE, token, getCookieOptions())
    await logAudit(req, { actor: admin.username, action: 'ADMIN_LOGIN' })
    res.json({ authenticated: true, expiresIn })
  } catch (err) {
    console.error('Admin login error:', err)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
})

// POST /api/auth/parent/login
router.post('/parent/login', async (req, res) => {
  try {
    const parsed = ParentLoginSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'CURP inválida (debe ser de 18 caracteres)' })
    }
    const { curp } = parsed.data

    const student = await prisma.student.findUnique({
      where: { curp },
      select: STUDENT_PARENT_SELECT,
    })

    if (!student) {
      return res.status(401).json({ error: 'CURP no encontrada' })
    }

    const token = jwt.sign(
      { studentId: student.id, role: 'parent' },
      process.env.JWT_SECRET,
      { expiresIn: '24h', algorithm: 'HS256' }
    )

    res.cookie(PARENT_COOKIE, token, getCookieOptions())
    res.json({
      authenticated: true,
      expiresIn: '24h',
      student,
    })
  } catch (err) {
    console.error('Parent login error:', err)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
})

// GET /api/auth/admin/me
router.get('/admin/me', authenticateAdmin, (req, res) => {
  res.set('Cache-Control', 'no-store')
  res.json({ authenticated: true, username: req.user.username })
})

// GET /api/auth/parent/me
router.get('/parent/me', authenticateParent, async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store')
    const student = await prisma.student.findUnique({
      where: { id: req.user.studentId },
      select: STUDENT_PARENT_SELECT,
    })
    if (!student) {
      return res.status(404).json({ error: 'Alumno no encontrado' })
    }
    res.json({ authenticated: true, student })
  } catch (err) {
    console.error('Parent me error:', err)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
})

// POST /api/auth/admin/logout
router.post('/admin/logout', (_req, res) => {
  res.clearCookie(ADMIN_COOKIE, getCookieOptions())
  res.json({ success: true })
})

// POST /api/auth/parent/logout
router.post('/parent/logout', (_req, res) => {
  res.clearCookie(PARENT_COOKIE, getCookieOptions())
  res.json({ success: true })
})

// PUT /api/auth/admin/change-password
router.put('/admin/change-password', authenticateAdmin, async (req, res) => {
  try {
    const parsed = ChangePasswordSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres' })
    }
    const { currentPassword, newPassword } = parsed.data

    const admin = await prisma.adminUser.findUnique({ where: { id: req.user.id } })
    if (!admin || !(await bcrypt.compare(currentPassword, admin.passwordHash))) {
      return res.status(401).json({ error: 'Contraseña actual incorrecta' })
    }

    const hash = await bcrypt.hash(newPassword, 12)
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { passwordHash: hash },
    })
    await logAudit(req, { action: 'CHANGE_PASSWORD' })

    res.json({ success: true })
  } catch (err) {
    console.error('Change password error:', err)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
})

// PUT /api/auth/parent/change-pin — requires parent authentication
router.put('/parent/change-pin', authenticateParent, async (req, res) => {
  try {
    const parsed = ChangePinSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'El nuevo PIN debe tener al menos 4 caracteres' })
    }
    const { currentPin, newPin } = parsed.data

    const student = await prisma.student.findUnique({
      where: { id: req.user.studentId },
      select: { id: true, pin: true },
    })
    if (!student) {
      return res.status(404).json({ error: 'Alumno no encontrado' })
    }

    const pinValid = await bcrypt.compare(currentPin, student.pin)
    if (!pinValid) {
      return res.status(401).json({ error: 'PIN actual incorrecto' })
    }

    const hashedPin = await bcrypt.hash(newPin, 10)
    await prisma.student.update({
      where: { id: student.id },
      data: { pin: hashedPin },
    })

    res.json({ success: true })
  } catch (err) {
    console.error('Change pin error:', err)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
})

export default router
