/* ─── Catálogo de la Tienda Escolar ──────────────────── */

/**
 * Catálogo de productos por nivel educativo (Libros y Materiales).
 */
export const STORE_PRODUCTS = {
    preescolar: {
        libros: [
            { id: 'pre-l1', name: 'Cuaderno de trabajo Alegría', price: 150, image: '📓' },
            { id: 'pre-l2', name: 'Block de hojas blancas tamaño carta', price: 45, image: '📄' },
            { id: 'pre-l3', name: 'Caja de crayones gruesos (12 pzas)', price: 65, image: '🖍️' },
            { id: 'pre-l4', name: 'Plastilina (paquete 10 barras)', price: 55, image: '🎨' },
            { id: 'pre-l5', name: 'Paquete de materiales básicos', price: 180, image: '✂️', description: 'Tijeras, pegamento, colores, etc.' },
        ],
    },
    primaria: {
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
