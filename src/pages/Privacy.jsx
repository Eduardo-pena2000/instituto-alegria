import { Link } from 'react-router-dom'
import SEO from '../components/SEO'
import { ShieldCheck, Lock, FileText, Mail, ArrowRight } from 'lucide-react'

const SECTIONS = [
  {
    title: '1. Identidad y domicilio del responsable',
    body: [
      'Instituto Educativo Alegría (en adelante, "el Instituto"), con domicilio en Calle Principal #123, Col. Centro, C.P. 00000, México, es responsable del tratamiento, uso y protección de los datos personales que nos proporcione, conforme a lo dispuesto por la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP) y su Reglamento.',
    ],
  },
  {
    title: '2. Datos personales que recabamos',
    body: [
      'Para cumplir con las finalidades descritas en el presente Aviso de Privacidad, recabamos las siguientes categorías de datos:',
    ],
    list: [
      'Datos de identificación del alumno: nombre completo, fecha de nacimiento, CURP, matrícula, nivel, grado y grupo.',
      'Datos de los padres o tutores: nombre completo del padre y/o madre o tutor, teléfono de contacto, correo electrónico y domicilio.',
      'Datos escolares y de cobranza: fecha de inscripción, historial de pagos de colegiaturas y pedidos realizados en la tienda escolar.',
      'Datos financieros: los pagos con tarjeta se procesan directamente a través de Stripe (plataforma certificada PCI DSS). El Instituto no almacena números de tarjeta, CVV ni fechas de expiración en sus servidores.',
    ],
  },
  {
    title: '3. Finalidades del tratamiento',
    body: [
      'Los datos personales recabados serán utilizados para las siguientes finalidades primarias, necesarias para la prestación del servicio educativo:',
    ],
    list: [
      'Gestionar el proceso de admisión, inscripción, reinscripción y control escolar.',
      'Administrar el cobro de colegiaturas, emisión de folios/comprobantes y entrega de artículos de la tienda escolar.',
      'Enviar recordatorios administrativos y avisos relacionados con la situación escolar o vencimiento de colegiaturas vía WhatsApp o correo electrónico.',
      'Cumplir con obligaciones académicas y administrativas ante la Secretaría de Educación Pública (SEP) y autoridades competentes.',
      'Atender solicitudes de información y contacto enviadas a través de nuestro sitio web.',
    ],
  },
  {
    title: '4. Transferencias de datos personales',
    body: [
      'El Instituto no vende, alquila ni comercializa sus datos personales. Únicamente se realizan transferencias necesarias para la operación escolar y cumplimiento legal hacia:',
    ],
    list: [
      'Secretaría de Educación Pública (SEP) y autoridades educativas aplicables, para trámites de registro y certificación académica.',
      'Stripe, Inc., exclusivamente para el procesamiento seguro de pagos en línea.',
      'Twilio, Inc., exclusivamente para el envío automatizado de recordatorios administrativos vía WhatsApp.',
    ],
  },
  {
    title: '5. Medidas de seguridad y protección de datos de menores',
    body: [
      'Tratándose de datos personales de niñas, niños y adolescentes, el Instituto implementa medidas de seguridad administrativas, técnicas y físicas reforzadas:',
    ],
    list: [
      'Cifrado de comunicaciones mediante HTTPS/TLS en toda la plataforma.',
      'Sesiones protegidas mediante cookies HttpOnly con verificación criptográfica.',
      'Principio de mínimo privilegio: el Portal de Padres únicamente muestra la información académica y de pagos indispensable, sin exponer domicilio, teléfono ni CURP.',
      'Restricción de búsquedas públicas para impedir la enumeración o consulta no autorizada de alumnos.',
      'Registro en bitácora de auditoría de todas las operaciones administrativas sensibles.',
    ],
  },
  {
    title: '6. Derechos ARCO y revocación del consentimiento',
    body: [
      'Usted tiene derecho a conocer qué datos personales tenemos de usted y de su hijo(a), para qué los utilizamos y las condiciones del uso que les damos (Acceso); solicitar la corrección de su información personal en caso de que esté desactualizada, sea inexacta o incompleta (Rectificación); que la eliminemos de nuestros registros cuando considere que no está siendo utilizada adecuadamente (Cancelación); así como oponerse al uso de sus datos personales para fines específicos (Oposición).',
      'Para ejercer sus derechos ARCO o revocar su consentimiento, puede enviar una solicitud al correo electrónico info@institutoalegria.edu.mx o acudir directamente a la Dirección Escolar en el domicilio del Instituto, presentando identificación oficial vigente del padre, madre o tutor y el nombre completo del alumno.',
    ],
  },
  {
    title: '7. Uso de cookies',
    body: [
      'Nuestro sitio web utiliza únicamente cookies técnicas y de sesión (HttpOnly) estrictamente necesarias para mantener la autenticación segura en el Portal de Padres y el Panel Administrativo. No utilizamos cookies de rastreo publicitario ni compartimos perfiles de navegación con terceros.',
    ],
  },
  {
    title: '8. Cambios al aviso de privacidad',
    body: [
      'El presente Aviso de Privacidad puede sufrir modificaciones, cambios o actualizaciones derivadas de nuevos requerimientos legales o de nuestras necesidades educativas. Cualquier actualización estará disponible permanentemente en esta misma sección.',
    ],
  },
]

export default function Privacy() {
  return (
    <div className="pt-16 md:pt-20 bg-gray-50 min-h-screen">
      <SEO
        title="Aviso de Privacidad — Instituto Educativo Alegría"
        description="Aviso de Privacidad Integral del Instituto Educativo Alegría conforme a la LFPDPPP para la protección de datos de alumnos y familias."
      />

      {/* Hero */}
      <section className="relative py-20 overflow-hidden" style={{ background: 'linear-gradient(135deg, #0e1630 0%, #1e3166 55%, #0b2614 100%)' }}>
        <div className="absolute left-0 top-0 h-full w-1.5 bg-[#166534]" />
        <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: 'radial-gradient(circle, #ffffff 1.5px, transparent 1.5px)', backgroundSize: '28px 28px' }} />
        <div className="relative max-w-4xl mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-2 bg-[#166534] text-white text-xs font-bold px-5 py-2 rounded-full mb-6 uppercase tracking-widest">
            <ShieldCheck className="w-3.5 h-3.5" />
            Protección de Datos · LFPDPPP
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold text-white mb-4">Aviso de Privacidad</h1>
          <div className="w-16 h-1 bg-[#166534] rounded-full mx-auto mb-4" />
          <p className="text-lg text-blue-100/80 max-w-2xl mx-auto">
            Comprometidos con la seguridad y confidencialidad de la información de nuestros alumnos y familias.
          </p>
        </div>
      </section>

      {/* Content */}
      <section className="py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-primary-100 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-primary-700" />
              </div>
              <div>
                <p className="font-bold text-gray-900 text-sm">Instituto Educativo Alegría Bilingüe</p>
                <p className="text-xs text-gray-500">Última actualización: Diciembre 2026</p>
              </div>
            </div>
            <a
              href="mailto:info@institutoalegria.edu.mx"
              className="inline-flex items-center gap-2 text-xs font-semibold text-primary-700 bg-primary-50 hover:bg-primary-100 px-4 py-2 rounded-xl transition-colors"
            >
              <Mail className="w-4 h-4" />
              Contacto ARCO: info@institutoalegria.edu.mx
            </a>
          </div>

          {SECTIONS.map((sec) => (
            <article key={sec.title} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 space-y-3">
              <h2 className="text-lg font-extrabold text-[#1e3166] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#166534] shrink-0" />
                {sec.title}
              </h2>
              {sec.body.map((p, idx) => (
                <p key={idx} className="text-sm text-gray-600 leading-relaxed">{p}</p>
              ))}
              {sec.list && (
                <ul className="space-y-2 pt-1 pl-1">
                  {sec.list.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-gray-600 leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#166534] mt-2 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}

          <div className="text-center pt-4">
            <Link to="/contacto" className="btn-primary inline-flex items-center gap-2 text-sm">
              ¿Dudas sobre tus datos? Contáctanos <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
