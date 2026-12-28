import { Router } from 'express'
import { z } from 'zod'
import prisma from '../lib/prisma.js'
import { authenticateAdmin } from '../middleware/auth.js'
import { logAudit } from '../lib/audit.js'

const router = Router()

router.use(authenticateAdmin)

const ExportCsvSchema = z.object({
  count: z.number().int().min(0).max(100000),
})

// GET /api/audit — last 100 audit events
router.get('/', async (_req, res) => {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
    res.json(logs)
  } catch (err) {
    console.error('Get audit logs error:', err)
    res.status(500).json({ error: 'Error al obtener bitácora de auditoría' })
  }
})

// POST /api/audit/export-csv — log CSV export by admin
router.post('/export-csv', async (req, res) => {
  const parsed = ExportCsvSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Datos inválidos' })
  }
  await logAudit(req, {
    action: 'EXPORT_CSV',
    target: `${parsed.data.count} alumnos`,
  })
  res.json({ logged: true })
})

export default router
