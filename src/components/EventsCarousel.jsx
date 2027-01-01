import { useState, useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react'

export default function EventsCarousel({ photos = [], onSelectPhoto }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchStartX = useRef(null)

  const total = photos.length

  useEffect(() => {
    if (total <= 1 || paused) return
    const id = setInterval(() => {
      setIndex(i => (i + 1) % total)
    }, 5500)
    return () => clearInterval(id)
  }, [total, paused])

  if (total === 0) return null

  const current = photos[index] || photos[0]
  const prev = () => setIndex(i => (i - 1 + total) % total)
  const next = () => setIndex(i => (i + 1) % total)

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0]?.clientX ?? null
    setPaused(true)
  }

  const handleTouchEnd = (e) => {
    if (touchStartX.current !== null) {
      const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
      const delta = endX - touchStartX.current
      if (Math.abs(delta) > 40) {
        if (delta < 0) next()
        else prev()
      }
    }
    touchStartX.current = null
    setPaused(false)
  }

  return (
    <div
      className="space-y-4"
      role="region"
      aria-roledescription="carousel"
      aria-label="Pasarela de eventos y ocasiones especiales"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Main slide */}
      <figure
        className="relative rounded-3xl overflow-hidden shadow-xl border border-gray-200/80 bg-[#0e1630] aspect-[16/10] sm:aspect-[16/9] max-h-[540px] w-full group"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <img
          key={current.id}
          src={current.src}
          alt={current.alt}
          decoding="async"
          fetchPriority={index === 0 ? 'high' : 'auto'}
          style={{ objectPosition: current.objectPosition || 'center 25%' }}
          className="w-full h-full object-cover transition-opacity duration-500"
        />

        {/* Soft bottom gradient for readable caption */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#080e1c]/90 via-[#080e1c]/25 to-transparent pointer-events-none" />

        {/* Click-to-zoom button when lightbox handler is provided */}
        {onSelectPhoto && (
          <button
            type="button"
            onClick={() => onSelectPhoto(current)}
            aria-label={`Ampliar imagen: ${current.title}`}
            className="absolute top-3 right-3 sm:top-4 sm:right-4 p-2.5 rounded-full bg-black/45 hover:bg-black/70 text-white backdrop-blur-sm transition-all opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
          >
            <ZoomIn className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        )}

        {/* Controls */}
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Foto anterior"
              className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 hover:bg-black/75 text-white backdrop-blur-sm flex items-center justify-center transition-all"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Siguiente foto"
              className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 hover:bg-black/75 text-white backdrop-blur-sm flex items-center justify-center transition-all"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        {/* Caption */}
        <figcaption className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 md:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="min-w-0">
            <span className="inline-block bg-[#166534] text-white text-[10px] sm:text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider mb-2">
              {current.cat}
            </span>
            <h3 className="text-base sm:text-xl md:text-2xl font-extrabold text-white leading-tight">
              {current.title}
            </h3>
            <p className="text-xs sm:text-sm text-blue-100/90 mt-1 max-w-2xl line-clamp-2">
              {current.caption}
            </p>
          </div>
          <span className="text-xs font-semibold text-white/80 bg-black/35 px-3 py-1 rounded-full shrink-0 self-start sm:self-end">
            {index + 1} / {total}
          </span>
        </figcaption>
      </figure>

      {/* Dots (mobile) + Thumbnail strip (sm+) */}
      {total > 1 && (
        <>
          <div className="flex sm:hidden items-center justify-center gap-1.5">
            {photos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Ver foto ${i + 1}: ${p.title}`}
                className={`h-2 rounded-full transition-all ${
                  i === index ? 'w-6 bg-[#1e3166]' : 'w-2 bg-gray-300 hover:bg-gray-400'
                }`}
              />
            ))}
          </div>

          <div className="hidden sm:grid grid-cols-9 gap-2">
            {photos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Seleccionar ${p.title}`}
                className={`relative rounded-xl overflow-hidden aspect-video transition-all ${
                  i === index
                    ? 'ring-2 ring-[#166534] ring-offset-2 opacity-100 scale-[1.02]'
                    : 'opacity-60 hover:opacity-95'
                }`}
              >
                <img
                  src={p.src}
                  alt={p.title}
                  loading="lazy"
                  style={{ objectPosition: p.objectPosition || 'center 25%' }}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
