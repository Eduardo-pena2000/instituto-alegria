import { Router } from 'express'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import prisma from '../lib/prisma.js'
import { authenticateAdmin, authenticateAny } from '../middleware/auth.js'
import { STUDENT_SAFE_SELECT, STUDENT_PARENT_SELECT } from '../shared/studentSelects.js'
import { logAudit } from '../lib/audit.js'

const router = Router()

const StudentSchema = z.object({
  matricula: z.string().trim().min(1).max(20),
  nombre: z.string().trim().min(1).max(100),
  apellido: z.string().trim().min(1).max(100),
  nivel: z.enum(['preescolar', 'primaria', 'secundaria', 'egresado']),
  grado: z.string().trim().min(1).max(20),
  grupo: z.string().trim().min(1).max(5),
  fechaNacimiento: z.string().trim().min(1),
  curp: z.string().trim().length(18).transform(v => v.toUpperCase()),
  nombrePadre: z.string().trim().max(100).optional().default(''),
  nombreMadre: z.string().trim().max(100).optional().default(''),
  telefono: z.string().trim().min(1).max(30),
  email: z.string().trim().email().max(100),
  direccion: z.string().trim().min(1).max(300),
  fechaInscripcion: z.string().trim().min(1),
  ultimoPago: z.string().trim().optional().nullable().transform(v => v || null),
  pin: z.string().length(4).optional().default('1234'),
})

const StudentUpdateSchema = StudentSchema.partial().extend({
  pin: z.string().length(4).optional().or(z.literal('')).transform(v => v || undefined),
})

// GET /api/students — admin only, returns full PII (never PIN hash)
router.get('/', authenticateAdmin, async (req, res) => {
  try {
    const students = await prisma.student.findMany({
      orderBy: { apellido: 'asc' },
      select: STUDENT_SAFE_SELECT,
    })
    res.json(students)
  } catch (err) {
    console.error('Get students error:', err)
    res.status(500).json({ error: 'Error al obtener alumnos' })
  }
})

// GET /api/students/:id — admin or parent (own student only, least-privilege)
router.get('/:id', authenticateAny, async (req, res) => {
  try {
    if (req.user.role === 'parent' && req.user.studentId !== req.params.id) {
      return res.status(403).json({ error: 'Acceso denegado' })
    }

    const student = await prisma.student.findUnique({
      where: { id: req.params.id },
      select: req.user.role === 'parent' ? STUDENT_PARENT_SELECT : STUDENT_SAFE_SELECT,
    })
    if (!student) return res.status(404).json({ error: 'Alumno no encontrado' })
    res.json(student)
  } catch (err) {
    console.error('Get student error:', err)
    res.status(500).json({ error: 'Error al obtener alumno' })
  }
})

// POST /api/students — admin only
router.post('/', authenticateAdmin, async (req, res) => {
  try {
    const parsed = StudentSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'Datos inválidos', details: parsed.error.flatten() })
    }

    const data = { ...parsed.data }
    data.pin = await bcrypt.hash(data.pin, 10)

    const student = await prisma.student.create({
      data,
      select: STUDENT_SAFE_SELECT,
    })
    await logAudit(req, {
      action: 'CREATE_STUDENT',
      target: `${student.nombre} ${student.apellido} (${student.matricula})`,
      details: `${student.nivel} ${student.grado} "${student.grupo}"`,
    })
    res.status(201).json(student)
  } catch (err) {
    if (err.code === 'P2002') {
      const field = err.meta?.target?.includes('matricula') ? 'matrícula' : 'CURP'
      return res.status(409).json({ error: `Ya existe un alumno con esa ${field}` })
    }
    console.error('Create student error:', err)
    res.status(500).json({ error: 'Error al crear alumno' })
  }
})

// PUT /api/students/:id — admin only
router.put('/:id', authenticateAdmin, async (req, res) => {
  try {
    const parsed = StudentUpdateSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: 'Datos inválidos', details: parsed.error.flatten() })
    }

    const data = { ...parsed.data }
    if (data.pin) {
      data.pin = await bcrypt.hash(data.pin, 10)
    } else {
      delete data.pin
    }

    const student = await prisma.student.update({
      where: { id: req.params.id },
      data,
      select: STUDENT_SAFE_SELECT,
    })
    const changedFields = Object.keys(data).filter(k => k !== 'pin')
    if (data.pin) changedFields.push('pin')
    await logAudit(req, {
      action: 'UPDATE_STUDENT',
      target: `${student.nombre} ${student.apellido} (${student.matricula})`,
      details: `Campos: ${changedFields.join(', ')}`,
    })
    res.json(student)
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ error: 'Alumno no encontrado' })
    }
    if (err.code === 'P2002') {
      const field = err.meta?.target?.includes('matricula') ? 'matrícula' : 'CURP'
      return res.status(409).json({ error: `Ya existe un alumno con esa ${field}` })
    }
    console.error('Update student error:', err)
    res.status(500).json({ error: 'Error al actualizar alumno' })
  }
})

// DELETE /api/students/:id — admin only
router.delete('/:id', authenticateAdmin, async (req, res) => {
  try {
    const deleted = await prisma.student.delete({
      where: { id: req.params.id },
      select: { nombre: true, apellido: true, matricula: true },
    })
    await logAudit(req, {
      action: 'DELETE_STUDENT',
      target: `${deleted.nombre} ${deleted.apellido} (${deleted.matricula})`,
    })
    res.json({ success: true })
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ error: 'Alumno no encontrado' })
    }
    console.error('Delete student error:', err)
    res.status(500).json({ error: 'Error al eliminar alumno' })
  }
})

export default router
