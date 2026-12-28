import prisma from './prisma.js'

export async function logAudit(req, { actor, action, target = null, details = null }) {
  try {
    const resolvedActor = actor || req?.user?.username || 'admin'
    const rawIp = req?.ip ? String(req.ip).slice(0, 64) : null
    const safeTarget = target ? String(target).slice(0, 200) : null
    const safeDetails = details ? String(details).slice(0, 500) : null

    await prisma.auditLog.create({
      data: {
        actor: String(resolvedActor).slice(0, 100),
        action: String(action).slice(0, 80),
        target: safeTarget,
        details: safeDetails,
        ip: rawIp,
      },
    })
  } catch (err) {
    console.error('Audit log error:', err.message)
  }
}
