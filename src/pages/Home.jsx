import { Link } from 'react-router-dom'
import SEO from '../components/SEO'
import {
  Users, ChevronRight, Phone, ArrowRight,
  CheckCircle, Heart, Target, Sparkles,
  BookOpen, GraduationCap, Monitor, FlaskConical,
  Trophy, Palette, Utensils
} from 'lucide-react'

const levels = [
  {
    title: 'Preescolar',
    ages: '1 – 6 años (incluye Maternal)',
    desc: 'Desarrollo integral a través del juego, la creatividad y la exploración. Preparamos a los pequeños para una vida de aprendizaje.',
    icon: Sparkles,
    color: 'from-pink-500 to-rose-600',
    bg: 'bg-pink-50',
    border: 'border-pink-200',
  },
  {
    title: 'Primaria',
    ages: '6 – 12 años (al 31 dic.)',
    desc: 'Formación académica sólida en un ambiente motivador. Fomentamos el pensamiento crítico y el amor por el conocimiento.',
    icon: BookOpen,
    color: 'from-blue-500 to-indigo-600',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
  },
  {
    title: 'Secundaria',
    ages: '12 – 15 años (al 31 dic.)',
    desc: 'Preparamos adolescentes para los retos del futuro con una educación integral, valores y habilidades para la vida.',
    icon: GraduationCap,
    color: 'from-green-500 to-emerald-600',
    bg: 'bg-green-50',
    border: 'border-green-200',
  },
]

const facilities = [
  { title: 'Aulas Multimedia', desc: 'Espacios climatizados con tecnología interactiva.', icon: Monitor, accent: 'bg-blue-50 text-blue-700' },
  { title: 'Laboratorios de Ciencias', desc: 'Equipamiento moderno para prácticas de biología y química.', icon: FlaskConical, accent: 'bg-emerald-50 text-emerald-700' },
  { title: 'Canchas Deportivas', desc: 'Áreas para fútbol, básquetbol y actividades físicas.', icon: Trophy, accent: 'bg-amber-50 text-amber-700' },
  { title: 'Biblioteca Central', desc: 'Acervo actualizado y zonas de lectura silenciosa.', icon: BookOpen, accent: 'bg-indigo-50 text-indigo-700' },
  { title: 'Talleres de Arte', desc: 'Fomentamos la creatividad plástica y musical.', icon: Palette, accent: 'bg-rose-50 text-rose-700' },
  { title: 'Cafetería Saludable', desc: 'Menús balanceados supervisados por nutriólogos.', icon: Utensils, accent: 'bg-green-50 text-green-700' },
]

const values = [
  { icon: Heart, title: 'Amor por la educación', desc: 'Enseñamos con pasión y dedicación.' },
  { icon: Target, title: 'Excelencia académica', desc: 'Altos estándares de calidad educativa.' },
  { icon: Sparkles, title: 'Desarrollo integral', desc: 'Formamos en valores y habilidades.' },
  { icon: Users, title: 'Comunidad unida', desc: 'Familia educativa comprometida.' },
]

const schoolJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'School',
  name: 'Instituto Educativo Alegría',
  alternateName: 'Instituto Educativo Alegría Bilingüe',
  url: 'https://instituto-alegria.com/',
  logo: 'https://instituto-alegria.com/logo.jpg',
  description: 'Educación bilingüe de calidad en Preescolar, Primaria y Secundaria. Formando estudiantes con valores y excelencia académica.',
  sameAs: ['https://www.facebook.com/InstitutoEducativoAlegria'],
}

export default function Home() {
  return (
    <div className="pt-16 md:pt-20">
      <SEO
        title="Inicio — Instituto Educativo Alegría"
        description="Educación bilingüe de calidad en Preescolar, Primaria y Secundaria. Formando el futuro con alegría y compromiso."
        jsonLd={schoolJsonLd}
      />

      {/* ── Hero ─────────────────────────────────── */}
      <section className="relative min-h-[85vh] flex items-center overflow-hidden">
        {/* Degradado diagonal marino → verde forestal (colores del logo) */}
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(135deg, rgba(8,14,28,0.98) 0%, rgba(30,49,102,0.96) 55%, rgba(11,38,20,0.94) 100%)' }}
        />

        {/* Barra izquierda verde forestal (acento del logo) */}
        <div className="absolute left-0 top-0 h-full w-1.5 bg-[#166534]" />

        {/* Patrón de puntos sutil */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{ backgroundImage: 'radial-gradient(circle, #ffffff 1.5px, transparent 1.5px)', backgroundSize: '28px 28px' }}
        />

        <div className="relative max-w-7xl mx-auto px-5 sm:px-10 lg:px-16 py-24 w-full">
          <div className="max-w-xl">
            {/* Badge verde forestal sólido */}
            <div className="inline-flex items-center gap-2 bg-[#166534] text-white text-xs font-bold px-5 py-2.5 rounded-full mb-8 shadow-lg tracking-widest uppercase">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              Bilingüe · Ciclo 2026–2027 · Inscripciones abiertas
            </div>

            {/* Título */}
            <h1 className="font-black text-white tracking-tight leading-none mb-0">
              <span className="block text-2xl sm:text-3xl md:text-4xl font-semibold text-blue-200/80 mb-2 tracking-wide">
                Instituto Educativo
              </span>
              <span className="block text-5xl sm:text-7xl md:text-8xl">Alegría</span>
            </h1>

            {/* Línea decorativa verde forestal */}
            <div className="flex items-center gap-2 mt-4 mb-6">
              <div className="w-20 h-1.5 bg-[#166534] rounded-full" />
              <div className="w-6 h-1.5 bg-[#166534]/40 rounded-full" />
            </div>

            {/* Lema */}
            <p className="flex items-center gap-3 text-blue-200/70 text-sm tracking-[0.2em] uppercase font-medium mb-8">
              <span className="w-5 h-px bg-[#166534] shrink-0" />
              "Valores para VIVIR"
            </p>

            <p className="text-lg text-blue-100/80 mb-10 leading-relaxed">
              Más de 20 años formando estudiantes con valores, conocimiento y
              la alegría de aprender. Educación bilingüe en Preescolar, Primaria y Secundaria.
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap gap-4">
              <Link
                to="/admisiones"
                className="inline-flex items-center gap-2 bg-[#166534] hover:bg-[#15742f] text-white font-bold py-4 px-8 rounded-2xl transition-all shadow-lg hover:-translate-y-0.5 active:scale-95"
              >
                Inscribirse ahora <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Niveles ──────────────────────────────── */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="section-title">Nuestros Niveles Educativos</h2>
            <p className="section-subtitle">
              Ofrecemos una formación completa y continua adaptada a cada etapa del desarrollo.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {levels.map((lvl) => {
              const LevelIcon = lvl.icon
              return (
                <div key={lvl.title} className={`card group border ${lvl.border}`}>
                  <div className={`relative h-44 bg-gradient-to-br ${lvl.color} p-6 flex flex-col justify-between overflow-hidden`}>
                    <div
                      className="absolute inset-0 opacity-10"
                      style={{ backgroundImage: 'radial-gradient(circle, #ffffff 1.5px, transparent 1.5px)', backgroundSize: '20px 20px' }}
                    />
                    <div className="relative w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/25 flex items-center justify-center group-hover:scale-105 transition-transform duration-300">
                      <LevelIcon className="w-6 h-6 text-white" />
                    </div>
                    <div className="relative">
                      <h3 className="text-2xl font-bold text-white">{lvl.title}</h3>
                      <p className="text-white/85 text-sm">{lvl.ages}</p>
                    </div>
                  </div>
                  <div className={`p-6 ${lvl.bg}`}>
                    <p className="text-gray-600 text-sm leading-relaxed mb-4">{lvl.desc}</p>
                    <Link
                      to="/niveles"
                      className="text-primary-700 font-semibold text-sm flex items-center gap-1 hover:gap-2 transition-all"
                    >
                      Ver más <ChevronRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="text-center mt-10">
            <Link to="/niveles" className="btn-primary inline-flex items-center gap-2">
              Ver todos los programas <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Instalaciones y Vida Estudiantil ─────── */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="section-title">Instalaciones y Vida Estudiantil</h2>
            <p className="section-subtitle">
              Espacios diseñados para el bienestar, el aprendizaje activo y el desarrollo creativo de nuestros alumnos.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {facilities.map(({ title, desc, icon: Icon, accent }) => (
              <div key={title} className="card p-6 hover:-translate-y-1 transition-all duration-300 border border-gray-100">
                <div className={`w-12 h-12 rounded-2xl ${accent} flex items-center justify-center mb-4`}>
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-1.5">{title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Values ───────────────────────────────── */}
      <section className="py-20 bg-gray-50/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <div>
              <h2 className="section-title text-left">¿Por qué elegir el Instituto Alegría?</h2>
              <p className="text-gray-500 mb-8">
                Somos una institución comprometida con la formación integral de cada estudiante.
                Nuestro enfoque combina excelencia académica con valores y desarrollo personal.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {values.map(({ icon: Icon, title, desc }) => (
                  <div key={title} className="flex items-start gap-3 p-4 rounded-xl bg-white border border-gray-100 hover:bg-primary-50 transition-colors">
                    <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-primary-700" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-gray-800 text-sm">{title}</h4>
                      <p className="text-gray-500 text-xs mt-0.5">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/nosotros" className="btn-outline">Conocer más</Link>
                <Link to="/admisiones" className="btn-primary">Solicitar inscripción</Link>
              </div>
            </div>

            <div className="relative rounded-3xl p-8 sm:p-10 text-white shadow-2xl overflow-hidden" style={{ background: 'linear-gradient(135deg, #0e1630 0%, #1e3166 55%, #166534 100%)' }}>
              <div
                className="absolute inset-0 opacity-[0.05]"
                style={{ backgroundImage: 'radial-gradient(circle, #ffffff 1.5px, transparent 1.5px)', backgroundSize: '24px 24px' }}
              />
              <div className="relative space-y-6">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden ring-2 ring-white/20 shadow-lg shrink-0 bg-white">
                    <img src="/logo.jpg" alt="Instituto Educativo Alegría" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <h3 className="text-xl font-extrabold">Instituto Educativo Alegría</h3>
                    <p className="text-blue-200/80 text-xs uppercase tracking-widest mt-0.5">Valores para VIVIR</p>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-5 flex items-start gap-3">
                  <CheckCircle className="w-6 h-6 text-green-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-base">Incorporado a la SEP</p>
                    <p className="text-xs text-blue-100/80 mt-0.5">Clave oficial certificada con validez oficial de estudios.</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="px-3 py-1.5 rounded-full bg-white/10 border border-white/15">Preescolar · Primaria · Secundaria</span>
                  <span className="px-3 py-1.5 rounded-full bg-[#166534] border border-white/15">Educación Bilingüe</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA Banner ───────────────────────────── */}
      <section className="py-16" style={{ background: 'linear-gradient(135deg, #166534 0%, #1e3166 100%)' }}>
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-extrabold text-white mb-3">
            ¿Listo para inscribir a tu hijo?
          </h2>
          <p className="text-white/90 mb-8 text-lg">
            Plazas limitadas para el ciclo 2026–2027. ¡No pierdas tu lugar!
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link to="/admisiones" className="bg-white text-[#166534] hover:bg-gray-50 font-bold py-3 px-8 rounded-xl transition-colors shadow-lg">
              Solicitar admisión
            </Link>
            <a href="tel:+521234567890" className="flex items-center gap-2 border-2 border-white text-white hover:bg-white/10 font-semibold py-3 px-8 rounded-xl transition-colors">
              <Phone className="w-4 h-4" />
              Llamar ahora
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
