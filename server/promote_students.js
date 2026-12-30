import './lib/env.js'
import prisma from './lib/prisma.js'

const PREESCOLAR_ORDER = ['Maternal', 'Kínder 1', 'Kínder 2', 'Kínder 3']

function getNextGrade(nivel, grado) {
  const cleanNivel = (nivel || '').trim().toLowerCase()
  const cleanGrado = (grado || '').trim()

  if (cleanNivel === 'egresado') return null

  if (cleanNivel === 'preescolar') {
    const idx = PREESCOLAR_ORDER.indexOf(cleanGrado)
    if (idx !== -1) {
      if (idx < PREESCOLAR_ORDER.length - 1) {
        return { nivel: 'preescolar', grado: PREESCOLAR_ORDER[idx + 1] }
      }
      return { nivel: 'primaria', grado: '1°' }
    }
    const match = cleanGrado.match(/(\d+)/)
    if (!match) return null
    const num = parseInt(match[1], 10)
    if (num >= 3) return { nivel: 'primaria', grado: '1°' }
    return { nivel: 'preescolar', grado: `Kínder ${num + 1}` }
  }

  const match = cleanGrado.match(/(\d+)/)
  if (!match) return null
  const num = parseInt(match[1], 10)

  if (cleanNivel === 'primaria') {
    if (num >= 6) return { nivel: 'secundaria', grado: '1°' }
    return { nivel: 'primaria', grado: `${num + 1}°` }
  }

  if (cleanNivel === 'secundaria') {
    if (num >= 3) return { nivel: 'egresado', grado: 'egresado' }
    return { nivel: 'secundaria', grado: `${num + 1}°` }
  }

  return null
}

async function main() {
  const students = await prisma.student.findMany()
  console.log(`Found ${students.length} students to process.`)

  let updatedCount = 0

  for (const student of students) {
    const { id, nivel, grado, nombre, apellido } = student
    const next = getNextGrade(nivel, grado)

    if (!next) {
      if ((nivel || '').trim().toLowerCase() !== 'egresado') {
        console.log(`Skipping ${nombre} ${apellido} - unparseable grade: ${nivel} ${grado}`)
      }
      continue
    }

    if (next.nivel !== nivel || next.grado !== grado) {
      await prisma.student.update({
        where: { id },
        data: {
          nivel: next.nivel,
          grado: next.grado,
        },
      })
      console.log(`Promoted ${nombre} ${apellido}: ${nivel} ${grado} -> ${next.nivel} ${next.grado}`)
      updatedCount++
    }
  }

  console.log(`Promotion complete. Updated ${updatedCount} students.`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
