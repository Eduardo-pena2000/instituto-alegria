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
 * Catálogo de productos por nivel educativo (Uniformes, Libros y Materiales).
 * El campo `image` acepta emoji o ruta de imagen real (ej. '/uniformes/polo.jpg').
 */
export const STORE_PRODUCTS = {
  preescolar: {
    uniformes: UNIFORM_PRODUCTS,
    libros: [
      { id: 'pre-l1', name: 'Cuaderno de trabajo Alegría', price: 150, image: '📓' },
      { id: 'pre-l2', name: 'Block de hojas blancas tamaño carta', price: 45, image: '📄' },
      { id: 'pre-l3', name: 'Caja de crayones gruesos (12 pzas)', price: 65, image: '🖍️' },
      { id: 'pre-l4', name: 'Plastilina (paquete 10 barras)', price: 55, image: '🎨' },
      { id: 'pre-l5', name: 'Paquete de materiales básicos', price: 180, image: '✂️', description: 'Tijeras, pegamento, colores, etc.' },
    ],
  },
  primaria: {
    uniformes: UNIFORM_PRODUCTS,
    libros: [
      { id: 'pri-l1', name: 'Cuaderno de trabajo de inglés Alegría', price: 250, image: '📘' },
      { id: 'pri-l2', name: 'Cuaderno profesional cuadrícula chica (×2)', price: 90, image: '📓' },
      { id: 'pri-l3', name: 'Cuaderno profesional raya (×2)', price: 90, image: '📓' },
      { id: 'pri-l4', name: 'Cuaderno profesional cuadrícula grande', price: 45, image: '📓' },
      { id: 'pri-l5', name: 'Diccionario escolar español', price: 120, image: '📖' },
      { id: 'pri-l6', name: 'Atlas de México (4° a 6°)', price: 85, image: '🗺️', note: 'Solo 4°-6°' },
      { id: 'pri-l7', name: 'Paquete de materiales básicos', price: 220, image: '✂️', description: 'Colores, regla, escuadras, etc.' },
    ],
  },
  secundaria: {
    uniformes: UNIFORM_PRODUCTS,
    libros: [
      { id: 'sec-l1', name: 'Cuaderno de trabajo de inglés Alegría', price: 300, image: '📘' },
      { id: 'sec-l2', name: 'Cuaderno profesional cuadrícula chica (×2)', price: 90, image: '📓' },
      { id: 'sec-l3', name: 'Cuaderno profesional raya (×3)', price: 135, image: '📓' },
      { id: 'sec-l4', name: 'Cuaderno profesional cuadrícula grande (×2)', price: 90, image: '📓' },
      { id: 'sec-l5', name: 'Calculadora científica', price: 280, image: '🧮' },
      { id: 'sec-l6', name: 'Diccionario español e inglés-español', price: 160, image: '📖' },
      { id: 'sec-l7', name: 'Paquete de materiales básicos', price: 250, image: '✂️', description: 'Regla, escuadras, compás, etc.' },
    ],
  },
}
