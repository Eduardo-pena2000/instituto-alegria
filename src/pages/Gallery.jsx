import { useState, useEffect, useMemo } from 'react'
import SEO from '../components/SEO'
import EventsCarousel from '../components/EventsCarousel'
import { GALLERY_CATEGORIES, EVENT_PHOTOS } from '../utils/galleryData'
import { X, ZoomIn, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'

const galleryJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'ImageGallery',
  name: 'Galería y Vida Escolar — Instituto Educativo Alegría',
  description: 'Fotografías reales de eventos escolares, clases abiertas con familias, premiaciones y graduaciones en el Instituto Educativo Alegría.',
  url: 'https://instituto-alegria.com/galeria',
  image: EVENT_PHOTOS.map(p => ({
    '@type': 'ImageObject',
    contentUrl: `https://instituto-alegria.com${p.src}`,
    name: p.title,
    description: p.caption,
  })),
}

export default function Gallery() {
  const [activeCategory, setActiveCategory] = useState('Todas')
  const [lightbox, setLightbox] = useState(null)

  const filtered = useMemo(
    () => (activeCategory === 'Todas' ? EVENT_PHOTOS : EVENT_PHOTOS.filter(p => p.cat === activeCategory)),
    [activeCategory]
  )

  useEffect(() => {
    if (!lightbox) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLightbox(null)
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const list = filtered.length > 0 ? filtered : EVENT_PHOTOS
        const idx = list.findIndex(p => p.id === lightbox.id)
        if (idx === -1) return
        const nextIdx = e.key === 'ArrowRight'
          ? (idx + 1) % list.length
          : (idx - 1 + list.length) % list.length
        setLightbox(list[nextIdx])
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightbox, filtered])

  const stepLightbox = (delta) => {
    if (!lightbox) return
    const list = filtered.length > 0 ? filtered : EVENT_PHOTOS
    const idx = list.findIndex(p => p.id === lightbox.id)
    if (idx === -1) return
    setLightbox(list[(idx + delta + list.length) % list.length])
  }

  return (
    <div className="pt-16 md:pt-20">
      <SEO
        title="Galería y Vida Escolar — Instituto Educativo Alegría"
        description="Conoce momentos reales de nuestra comunidad educativa: concursos de Himno Nacional, clases abiertas con familias y graduaciones."
        image={EVENT_PHOTOS[0].src}
        jsonLd={galleryJsonLd}
      />

      {/* Hero */}
      <section className="relative py-20 overflow-hidden" style={{ background: 'linear-gradient(135deg, #0e1630 0%, #1e3166 55%, #0b2614 100%)' }}>
        <div className="absolute left-0 top-0 h-full w-1.5 bg-[#166534]" />
        <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: 'radial-gradient(circle, #ffffff 1.5px, transparent 1.5px)', backgroundSize: '28px 28px' }} />
        <div className="relative max-w-4xl mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-2 bg-[#166534] text-white text-xs font-bold px-5 py-2 rounded-full mb-6 uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5" />
            IEA · Vida Escolar y Eventos
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold text-white mb-4">Galería y Vida Escolar</h1>
          <div className="w-16 h-1 bg-[#166534] rounded-full mx-auto mb-4" />
          <p className="text-xl text-blue-100/80">
            Momentos reales que reflejan el aprendizaje, la convivencia familiar y los logros de nuestros estudiantes.
          </p>
        </div>
      </section>

      {/* Pasarela destacada */}
      <section className="py-12 sm:py-16 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8 sm:mb-10">
            <h2 className="section-title">Momentos que nos llenan de orgullo</h2>
            <p className="section-subtitle">
              Recorre nuestra pasarela de eventos especiales, clases abiertas y reconocimientos escolares.
            </p>
          </div>
          <EventsCarousel photos={EVENT_PHOTOS} onSelectPhoto={setLightbox} />
        </div>
      </section>

      {/* Filter tabs */}
      <section className="py-4 sm:py-6 bg-white/95 backdrop-blur-md border-y border-gray-100 shadow-sm sticky top-16 md:top-20 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar gap-2 justify-start sm:justify-center pb-1 sm:pb-0">
            {GALLERY_CATEGORIES.map(cat => (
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

      {/* Photo Grid */}
      <section className="py-12 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map(photo => (
              <figure key={photo.id} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 flex flex-col">
                <button
                  type="button"
                  onClick={() => setLightbox(photo)}
                  className="group relative aspect-[16/10] w-full overflow-hidden text-left bg-gray-100"
                >
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    loading="lazy"
                    decoding="async"
                    style={{ objectPosition: photo.objectPosition || 'center 25%' }}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                    <ZoomIn className="w-8 h-8 text-white drop-shadow-lg" />
                  </div>
                  <span className="absolute top-3 left-3 bg-[#1e3166]/90 text-white text-[11px] font-semibold px-3 py-1 rounded-full backdrop-blur-sm">
                    {photo.cat}
                  </span>
                </button>
                <figcaption className="p-4 flex-1">
                  <h3 className="font-bold text-gray-900 text-sm sm:text-base">{photo.title}</h3>
                  <p className="text-xs sm:text-sm text-gray-500 mt-1 leading-relaxed">{photo.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors p-2"
            onClick={() => setLightbox(null)}
            aria-label="Cerrar imagen"
          >
            <X className="w-8 h-8" />
          </button>
          <button
            type="button"
            onClick={e => { e.stopPropagation(); stepLightbox(-1) }}
            aria-label="Foto anterior"
            className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white items-center justify-center transition-colors"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={e => { e.stopPropagation(); stepLightbox(1) }}
            aria-label="Siguiente foto"
            className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white items-center justify-center transition-colors"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
          <div
            className="max-w-4xl w-full"
            onClick={e => e.stopPropagation()}
          >
            <img
              src={lightbox.src}
              alt={lightbox.alt}
              className="w-full rounded-xl shadow-2xl max-h-[75vh] object-contain mx-auto"
            />
            <div className="mt-4 text-center px-2">
              <p className="text-white font-semibold text-lg">{lightbox.title}</p>
              <p className="text-gray-300 text-sm mt-1">{lightbox.caption}</p>
              <p className="text-gray-400 text-xs mt-1">{lightbox.cat}</p>
            </div>
          </div>
        </div>
      )}

      {/* Features list */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="section-title">Espacios para el aprendizaje</h2>
            <p className="text-sm text-gray-500 max-w-xl mx-auto">
              Próximamente sumaremos fotografías dedicadas de nuestras aulas, laboratorios y áreas deportivas.
            </p>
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
