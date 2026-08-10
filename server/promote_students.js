import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function main() {
  const students = await prisma.student.findMany()
  console.log(`Found ${students.length} students to process.`)

  let updatedCount = 0

  for (const student of students) {
    const { id, nivel, grado, nombre, apellido } = student
    
    // Extract the number from the grade (e.g. "1°" -> 1, "2" -> 2)
    const match = grado.match(/(\d+)/)
    if (!match) {
      console.log(`Skipping ${nombre} ${apellido} - unparseable grade: ${grado}`)
      continue
    }
    
    let num = parseInt(match[1], 10)
    let nextNivel = nivel
    let nextGradoNum = num + 1

    if (nivel === 'preescolar') {
      if (num === 3) {
        nextNivel = 'primaria'
        nextGradoNum = 1
      }
    } else if (nivel === 'primaria') {
      if (num === 6) {
        nextNivel = 'secundaria'
        nextGradoNum = 1
      }
    } else if (nivel === 'secundaria') {
      if (num === 3) {
        nextNivel = 'egresado'
        nextGradoNum = 0
      }
    } else if (nivel === 'egresado') {
        // already graduated
        continue;
    }

    const nextGradoStr = nextGradoNum === 0 ? 'egresado' : `${nextGradoNum}°`

    if (nextNivel !== nivel || nextGradoStr !== grado) {
      await prisma.student.update({
        where: { id },
        data: {
          nivel: nextNivel,
          grado: nextGradoStr
        }
      })
      console.log(`Promoted ${nombre} ${apellido}: ${nivel} ${grado} -> ${nextNivel} ${nextGradoStr}`)
      updatedCount++
    }
  }

  console.log(`Promotion complete. Updated ${updatedCount} students.`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
