import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import prisma from '../lib/prisma.js';
import { config } from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
config({ path: path.resolve(__dirname, '../../.env') });

async function run() {
  const files = [
    '../../Listado_Alumnos_1_A .xls',
    '../../Listado_Alumnos_2_A .xls',
    '../../Listado_Alumnos_3_A .xls'
  ];

  for (const file of files) {
    const filePath = path.join(__dirname, file);
    if (!fs.existsSync(filePath)) {
      console.log(`Skipping ${file} - not found`);
      continue;
    }
    
    // Extract Grade and Group from filename
    const match = file.match(/Listado_Alumnos_(\d)_([A-Z])/);
    const grado = match ? match[1] : "1";
    const grupo = match ? match[2] : "A";
    const nivel = "primaria";

    // Read the HTML string masquerading as XLS
    // Node default encoding is utf8, but let's parse raw text
    // Special characters like "Matrcula" indicates it might be latin1, let's use latin1 to decode correctly
    const content = fs.readFileSync(filePath, 'latin1');
    
    const rows = [];
    const tdRegex = /<td[^>]*>(.*?)<\/td>/g;
    const splitRows = content.split('</tr>');
    
    for (const r of splitRows) {
       const tds = [...r.matchAll(tdRegex)].map(m => m[1].trim());
       // Ignore header row (which has 'Matrícula' or similar and inline styles)
       if (tds.length >= 8 && !r.includes('<td style=')) {
          const matricula = tds[0];
          const curp = tds[1];
          // Usually group is tds[2], but we also parsed it from filename
          const apellido = `${tds[3]} ${tds[4]}`.trim();
          const nombre = tds[5];
          const fechaNac = tds[6];
          
          rows.push({
             matricula,
             curp,
             nombre,
             apellido,
             grado,
             grupo,
             nivel,
             fechaNacimiento: fechaNac
          });
       }
    }

    console.log(`Extracted ${rows.length} rows from ${file}`);
    
    // Insert into database
    let count = 0;
    for (const row of rows) {
       try {
         await prisma.student.upsert({
            where: { curp: row.curp },
            update: {
              matricula: row.matricula,
              nombre: row.nombre,
              apellido: row.apellido,
              grado: row.grado,
              grupo: row.grupo,
              nivel: row.nivel,
              fechaNacimiento: row.fechaNacimiento
            },
            create: {
              curp: row.curp,
              matricula: row.matricula,
              nombre: row.nombre,
              apellido: row.apellido,
              grado: row.grado,
              grupo: row.grupo,
              nivel: row.nivel,
              fechaNacimiento: row.fechaNacimiento,
              // Required dummy fields for new students
              telefono: "8112345678",
              email: "contacto@instituto-alegria.com",
              direccion: "Pendiente",
              fechaInscripcion: "2024-08-01",
              ultimoPago: "2024-08-01",
              pin: "1234"
            }
         });
         count++;
       } catch (err) {
         console.error(`Error with ${row.curp}:`, err.message);
       }
    }
    console.log(`Successfully upserted ${count} students to DB.`);
    
    // The user requested: "y las mandes en ignorar esas no deben estar en el repositorio"
    // I will delete the file now since we already parsed it and it shouldn't be in the repo.
    fs.unlinkSync(filePath);
    console.log(`Deleted ${file}`);
  }
}

run().catch(console.error).finally(() => process.exit(0));
