/* ─── Catálogo de la Tienda Escolar ──────────────────── */

export const STANDARD_UNIFORM_SIZES = ['2', '4', '6', '8', '10', '12', '14', '16', 'CH', 'MED', 'GDE', 'XG']
export const PANTS_UNIFORM_SIZES = ['8', '10', '12', '14', '16', 'CH', 'MED', 'GDE', 'XG']

export const STANDARD_UNIFORM_PRICES = {
  '2': 500, '4': 500, '6': 500,
  '8': 550, '10': 550, '12': 550,
  '14': 600, '16': 600,
  CH: 650, MED: 650,
  GDE: 700, XG: 700,
}

export const PANTS_UNIFORM_PRICES = {
  '8': 550, '10': 550, '12': 550,
  '14': 600, '16': 600,
  CH: 650, MED: 650,
  GDE: 700, XG: 700,
}

export function getProductPrice(product, selectedSize) {
  if (product?.priceBySize && selectedSize && product.priceBySize[selectedSize] != null) {
    return product.priceBySize[selectedSize]
  }
  return product?.price ?? 0
}

export const UNIFORM_PRODUCTS = [
  {
    id: 'uni-polo',
    name: 'Playera Polo',
    price: 500,
    priceBySize: STANDARD_UNIFORM_PRICES,
    sizes: STANDARD_UNIFORM_SIZES,
    image: '👕',
    gender: 'ambos',
    line: 'Gala',
    description: 'Uniforme de gala · Alumnos y Alumnas',
  },
  {
    id: 'uni-cuello-v',
    name: 'Playera Cuello V',
    price: 500,
    priceBySize: STANDARD_UNIFORM_PRICES,
    sizes: STANDARD_UNIFORM_SIZES,
    image: '👕',
    gender: 'ambos',
    line: 'Deportivo',
    description: 'Uniforme deportivo · Alumnos y Alumnas',
  },
  {
    id: 'uni-pantalon',
    name: 'Pantalón de Gala',
    price: 500,
    priceBySize: STANDARD_UNIFORM_PRICES,
    sizes: STANDARD_UNIFORM_SIZES,
    image: '👖',
    gender: 'alumnos',
    line: 'Gala',
    description: 'Uniforme de gala · Alumnos',
  },
  {
    id: 'uni-shorts',
    name: 'Shorts',
    price: 500,
    priceBySize: STANDARD_UNIFORM_PRICES,
    sizes: STANDARD_UNIFORM_SIZES,
    image: '🩳',
    gender: 'alumnos',
    line: 'Deportivo',
    description: 'Uniforme deportivo · Alumnos',
  },
  {
    id: 'uni-falda',
    name: 'Falda de Gala',
    price: 500,
    priceBySize: STANDARD_UNIFORM_PRICES,
    sizes: STANDARD_UNIFORM_SIZES,
    image: '👗',
    gender: 'alumnas',
    line: 'Gala',
    description: 'Uniforme de gala · Alumnas',
  },
  {
    id: 'uni-falda-shorts',
    name: 'Falda Shorts',
    price: 500,
    priceBySize: STANDARD_UNIFORM_PRICES,
    sizes: STANDARD_UNIFORM_SIZES,
    image: '🩳',
    gender: 'alumnas',
    line: 'Deportivo',
    description: 'Uniforme deportivo · Alumnas',
  },
  {
    id: 'uni-chaleco',
    name: 'Chaleco',
    price: 500,
    priceBySize: STANDARD_UNIFORM_PRICES,
    sizes: STANDARD_UNIFORM_SIZES,
    image: '🦺',
    gender: 'alumnas',
    line: 'Gala',
    description: 'Uniforme de gala · Alumnas',
  },
  {
    id: 'uni-pants',
    name: 'Pants Deportivo',
    price: 550,
    priceBySize: PANTS_UNIFORM_PRICES,
    sizes: PANTS_UNIFORM_SIZES,
    image: '👖',
    gender: 'ambos',
    line: 'Deportivo',
    description: 'Uniforme deportivo · Alumnos y Alumnas',
    note: 'Desde talla 8',
  },
]

/**
 * Catálogo de productos por nivel educativo (Uniformes, Libros y Cuotas).
 * El campo `image` acepta emoji o ruta de imagen real (ej. '/uniformes/polo.jpg').
 */
export const STORE_PRODUCTS = {
  preescolar: {
    uniformes: UNIFORM_PRODUCTS,
    libros: [
      { id: 'pre-libros', name: 'Paquete de Libros Preescolar', price: 4950, image: '📚', description: 'Ciclo Escolar 2026–2027' },
      { id: 'pre-libretas', name: 'Paquete de Libretas Preescolar', price: 450, image: '📓', description: 'Ciclo Escolar 2026–2027' },
      { id: 'pre-didactico', name: 'Material Didáctico Anual', price: 2000, image: '🎨', description: 'Cuota anual · Preescolar' },
      { id: 'pre-cuota-padres', name: 'Cuota Anual Padres de Familia', price: 1000, image: '🏫', description: 'Ciclo Escolar 2026–2027' },
    ],
  },
  primaria: {
    uniformes: UNIFORM_PRODUCTS,
    libros: [
      { id: 'pri-libros', name: 'Paquete de Libros Primaria', price: 5950, image: '📚', description: 'Ciclo Escolar 2026–2027' },
      { id: 'pri-libretas', name: 'Paquete de Libretas Primaria', price: 850, image: '📓', description: 'Ciclo Escolar 2026–2027' },
      { id: 'pri-didactico', name: 'Material Didáctico Anual', price: 2000, image: '📐', description: 'Cuota anual · Primaria' },
      { id: 'pri-cuota-padres', name: 'Cuota Anual Padres de Familia', price: 1000, image: '🏫', description: 'Ciclo Escolar 2026–2027' },
    ],
  },
  secundaria: {
    uniformes: UNIFORM_PRODUCTS,
    libros: [
      { id: 'sec-libros-1', name: 'Paquete de Libros 1° Secundaria', price: 6900, image: '📚', description: 'Ciclo Escolar 2026–2027', note: 'Solo 1° grado' },
      { id: 'sec-libros-23', name: 'Paquete de Libros 2° y 3° Secundaria', price: 6400, image: '📚', description: 'Ciclo Escolar 2026–2027', note: '2° y 3° grado' },
      { id: 'sec-libretas', name: 'Paquete de Libretas Secundaria', price: 850, image: '📓', description: 'Ciclo Escolar 2026–2027' },
      { id: 'sec-didactico', name: 'Material Didáctico Anual', price: 2000, image: '📐', description: 'Cuota anual · Secundaria' },
      { id: 'sec-cuota-padres', name: 'Cuota Anual Padres de Familia', price: 1000, image: '🏫', description: 'Ciclo Escolar 2026–2027' },
    ],
  },
}
