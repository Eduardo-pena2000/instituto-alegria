/* ─── Requisitos y Costos del Ciclo Escolar 2026–2027 por nivel ──────────────── */

const UNIFORMES_OFICIALES = [
  { item: 'Alumnos (4 piezas): Playera polo, Playera cuello V, Pantalón de gala y Shorts', nota: '$500 – $700 c/u' },
  { item: 'Alumnas (5 piezas): Playera polo, Playera cuello V, Falda de gala, Falda shorts y Chaleco', nota: '$500 – $700 c/u' },
  { item: 'Pants deportivo (disponible desde talla 8)', nota: '$550 – $700' },
]

export const REQUISITOS = {
  preescolar: {
    uniformes: UNIFORMES_OFICIALES,
    libros: [
      { item: 'Inscripción Ciclo 2026–2027 (antes del 15 feb: $2,500.00)', nota: '$3,000.00' },
      { item: 'Material Didáctico Anual', nota: '$2,000.00' },
      { item: 'Paquete de Libros Preescolar', nota: '$4,950.00' },
      { item: 'Paquete de Libretas Preescolar', nota: '$450.00' },
      { item: 'Colegiatura Mensual', nota: '$1,500.00' },
      { item: 'Cuota Anual Padres de Familia', nota: '$1,000.00' },
    ],
  },
  primaria: {
    uniformes: UNIFORMES_OFICIALES,
    libros: [
      { item: 'Inscripción Ciclo 2026–2027 (antes del 15 feb: $2,500.00)', nota: '$3,000.00' },
      { item: 'Material Didáctico Anual', nota: '$2,000.00' },
      { item: 'Paquete de Libros Primaria', nota: '$5,950.00' },
      { item: 'Paquete de Libretas Primaria', nota: '$850.00' },
      { item: 'Colegiatura Mensual', nota: '$2,200.00' },
      { item: 'Cuota Anual Padres de Familia', nota: '$1,000.00' },
    ],
  },
  secundaria: {
    uniformes: UNIFORMES_OFICIALES,
    libros: [
      { item: 'Inscripción Ciclo 2026–2027 (antes del 15 feb: $2,500.00)', nota: '$3,000.00' },
      { item: 'Material Didáctico Anual', nota: '$2,000.00' },
      { item: 'Paquete de Libros 1° Secundaria', nota: '$6,900.00' },
      { item: 'Paquete de Libros 2° y 3° Secundaria', nota: '$6,400.00' },
      { item: 'Paquete de Libretas Secundaria', nota: '$850.00' },
      { item: 'Colegiatura Mensual', nota: '$2,400.00' },
      { item: 'Cuota Anual Padres de Familia', nota: '$1,000.00' },
    ],
  },
}
