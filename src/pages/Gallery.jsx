import { useState, useEffect } from 'react'
import SEO from '../components/SEO'
import { X, ZoomIn, Camera } from 'lucide-react'

const categories = ['Todas', 'Aulas', 'Laboratorios', 'Deportes', 'Biblioteca', 'Arte', 'Exterior']

// Agregar fotografías reales en public/galeria/ con el formato:
// { id: 1, src: '/galeria/foto1.jpg', thumb: '/galeria/foto1.jpg', cat: 'Exterior', title: 'Edificio principal' }
const photos = []

export default function Gallery() {
  const [activeCategory, setActiveCategory] = useState('Todas')
  const [lightbox, setLightbox] = useState(null)

  useEffect(() => {
    if (!lightbox) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLightbox(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightbox])

  const filtered = activeCategory === 'Todas'
    ? photos
    : photos.filter(p => p.cat === activeCategory)

  return (
    <div className="pt-16 md:pt-20">
      <SEO
        title="Instalaciones — Instituto Educativo Alegría"
        description="Explora nuestras instalaciones diseñadas para el aprendizaje, el deporte y el desarrollo creativo de nuestros alumnos."
      />

      {/* Hero */}
      <section className="relative py-20 overflow-hidden" style={{ background: 'linear-gradient(135deg, #0e1630 0%, #1e3166 55%, #0b2614 100%)' }}>
        <div className="absolute left-0 top-0 h-full w-1.5 bg-[#166534]" />
        <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: 'radial-gradient(circle, #ffffff 1.5px, transparent 1.5px)', backgroundSize: '28px 28px' }} />
        <div className="relative max-w-4xl mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-2 bg-[#166534] text-white text-xs font-bold px-5 py-2 rounded-full mb-6 uppercase tracking-widest">
            IEA · Espacios educativos
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold text-white mb-4">Nuestras Instalaciones</h1>
          <div className="w-16 h-1 bg-[#166534] rounded-full mx-auto mb-4" />
          <p className="text-xl text-blue-100/80">
            Espacios diseñados para inspirar el aprendizaje y el crecimiento de cada estudiante.
          </p>
        </div>
      </section>

      {/* Filter tabs (only when real photos exist) */}
      {photos.length > 0 && (
        <section className="py-4 sm:py-6 bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-sm sticky top-16 md:top-20 z-30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar gap-2 justify-start sm:justify-center pb-1 sm:pb-0">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`shrink-0 px-5 py-2 rounded-full text-sm font-medium transition-all ${
                    activeCategory === cat
                      ? 'bg-primary-700 text-white shadow-md'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Grid or Empty State */}
      <section className="py-12 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {photos.length === 0 ? (
            <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center">
              <div className="w-16 h-16 rounded-2xl bg-primary-50 text-primary-700 flex items-center justify-center mx-auto mb-4">
                <Camera className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">
                Próximamente: fotografías reales de nuestras instalaciones
              </h2>
              <p className="text-sm text-gray-500 leading-relaxed">
                Estamos actualizando esta galería con fotografías auténticas de nuestro plantel, aulas y áreas deportivas.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filtered.map(photo => (
                  <button
                    key={photo.id}
                    onClick={() => setLightbox(photo)}
                    className="group relative rounded-xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 aspect-video text-left"
                  >
                    <img
                      src={photo.thumb}
                      alt={photo.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-300" />
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      <ZoomIn className="w-8 h-8 text-white drop-shadow-lg" />
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 p-3 translate-y-0 sm:translate-y-full sm:group-hover:translate-y-0 transition-transform duration-300">
                      <p className="text-white font-semibold text-sm">{photo.title}</p>
                      <span className="text-xs text-white/75">{photo.cat}</span>
                    </div>
                  </button>
                ))}
              </div>

              {filtered.length === 0 && (
                <div className="text-center py-20 text-gray-400">
                  <p className="text-lg">No hay fotos en esta categoría.</p>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors"
            onClick={() => setLightbox(null)}
            aria-label="Cerrar imagen"
          >
            <X className="w-8 h-8" />
          </button>
          <div
            className="max-w-4xl w-full"
            onClick={e => e.stopPropagation()}
          >
            <img
              src={lightbox.src}
              alt={lightbox.title}
              className="w-full rounded-xl shadow-2xl max-h-[80vh] object-contain"
            />
            <div className="mt-4 text-center">
              <p className="text-white font-semibold text-lg">{lightbox.title}</p>
              <p className="text-gray-400 text-sm">{lightbox.cat}</p>
            </div>
          </div>
        </div>
      )}

      {/* Features list */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="section-title">Espacios para el aprendizaje</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6 text-center">
            {[
              { emoji: '🏫', label: 'Aulas modernas' },
              { emoji: '🔬', label: 'Lab. Ciencias' },
              { emoji: '💻', label: 'Lab. Cómputo' },
              { emoji: '📚', label: 'Biblioteca' },
              { emoji: '⚽', label: 'Cancha deportiva' },
              { emoji: '🎨', label: 'Taller de arte' },
            ].map(({ emoji, label }) => (
              <div key={label} className="p-4 rounded-2xl bg-gray-50 hover:bg-primary-50 transition-colors">
                <div className="text-4xl mb-2">{emoji}</div>
                <p className="text-sm font-medium text-gray-700">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
