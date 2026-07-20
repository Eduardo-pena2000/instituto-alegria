import xlsx from 'xlsx';
import { PrismaClient } from '@prisma/client';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import { config } from 'dotenv';
config({ path: path.resolve(__dirname, '../../.env') });

const prisma = new PrismaClient();

function processApellido(str) {
    if (!str) return '';
    return str.replace(/я/g, 'Ñ').replace(/\uFFFD/g, 'Ñ').trim();
}

async function main() {
    const filePath = process.argv[2];
    const grado = process.argv[3];
    
    if (!filePath || !grado) {
        console.error("Uso: node import-secundaria.js <archivo.xls> <grado>");
        process.exit(1);
    }
    
    console.log(`Leyendo archivo: ${filePath}`);

    const content = fs.readFileSync(filePath, 'utf-8');
    const rowStrings = content.split('</tr>');
    
    const data = [];
    for (let i = 1; i < rowStrings.length; i++) {
        const rowStr = rowStrings[i];
        if (!rowStr.includes('<td')) continue;
        const cells = rowStr.match(/<td[^>]*>(.*?)<\/td>/g)?.map(c => c.replace(/<[^>]+>/g, '').trim()) || [];
        if (cells.length >= 7) {
            data.push({
                matricula: cells[0],
                curp: cells[1],
                grupo: cells[2],
                apePaterno: cells[3],
                apeMaterno: cells[4],
                nombre: cells[5],
                fechaNac: cells[6]
            });
        }
    }

    console.log('Parsed rows:', data.length);
    if (data.length > 0) console.log('First row:', data[0]);

    let count = 0;
    
    // Hash default pin 1234
    const hashedPin = await bcrypt.hash('1234', 10);

    for (const row of data) {
        const curp = row.curp;
        if (!curp) continue;

        const grupo = row.grupo || 'A';
        const apePaterno = processApellido(row.apePaterno);
        const apeMaterno = processApellido(row.apeMaterno);
        const nombre = row.nombre;
        const fechaNac = row.fechaNac;
        const matriculaStr = row.matricula;

        const apellido = `${apePaterno} ${apeMaterno}`.trim();
        const email = 'pendiente@' + curp.slice(0, 10).toLowerCase() + '.com';

        try {
            await prisma.student.upsert({
                where: { curp: curp },
                update: {
                    matricula: matriculaStr || curp.substring(0, 8),
                    nombre: nombre,
                    apellido: apellido,
                    nivel: 'secundaria',
                    grado: grado,
                    grupo: grupo,
                    fechaNacimiento: fechaNac
                },
                create: {
                    matricula: matriculaStr || curp.substring(0, 8),
                    nombre: nombre,
                    apellido: apellido,
                    nivel: 'secundaria',
                    grado: grado,
                    grupo: grupo,
                    fechaNacimiento: fechaNac,
                    curp: curp,
                    telefono: 'Pendiente',
                    email: email,
                    direccion: 'Pendiente',
                    fechaInscripcion: new Date().toISOString().split('T')[0],
                    ultimoPago: null,
                    pin: hashedPin
                }
            });
            console.log(`Insertado/Actualizado: ${nombre} ${apellido} (${curp})`);
            count++;
        } catch (err) {
            console.error(`Error con ${curp}:`, err.message);
        }
    }

    console.log(`\nImportación terminada. Se procesaron ${count} alumnos de 1° de Secundaria.`);
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
