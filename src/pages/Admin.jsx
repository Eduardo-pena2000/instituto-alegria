import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Search, Plus, Edit2, Trash2, X, CreditCard, LogOut,
  Eye, CheckCircle, AlertCircle, Clock, Filter, ChevronUp,
  ChevronDown, User, BookOpen, Lock,
  ShieldCheck, Users, AlertTriangle, Bell, Download,
  MessageCircle, BarChart3, Calendar, Moon, Sun, Send, ArrowLeft, ShoppingBag
} from 'lucide-react'
import { apiFetch, markSessionActive, shouldRestoreSession, clearLocalSession, logoutSession } from '../utils/auth'
import { getTuitionStatus, fmtDate, getNextDueDate, localISODate } from '../utils/helpers'
import { getCurrentTuition, NIVEL_LABELS, NIVEL_COLORS } from '../utils/constants'

/* ─── Local Constants & Helpers ───────────────────────── */

const GRADES_BY_LEVEL = {
  preescolar: ['Maternal', 'Kínder 1', 'Kínder 2', 'Kínder 3'],
  primaria: ['1°', '2°', '3°', '4°', '5°', '6°'],
  secundaria: ['1°', '2°', '3°'],
  egresado: ['egresado'],
}

function createEmptyForm() {
  return {
    matricula: '', nombre: '', apellido: '', nivel: 'primaria', grado: '1°', grupo: 'A',
    fechaNacimiento: '', curp: '', nombrePadre: '', nombreMadre: '',
    telefono: '', email: '', direccion: '', pin: '1234',
    fechaInscripcion: localISODate(),
    ultimoPago: '',
  }
}

const EDITABLE_STUDENT_FIELDS = [
  'matricula', 'nombre', 'apellido', 'nivel', 'grado', 'grupo',
  'fechaNacimiento', 'curp', 'nombrePadre', 'nombreMadre',
  'telefono', 'email', 'direccion', 'fechaInscripcion', 'ultimoPago',
]

const AUDIT_ACTION_META = {
  ADMIN_LOGIN: { label: 'Inicio de sesión', color: 'bg-blue-100 text-blue-700' },
  CHANGE_PASSWORD: { label: 'Cambio de contraseña', color: 'bg-indigo-100 text-indigo-700' },
  CREATE_STUDENT: { label: 'Alta de alumno', color: 'bg-green-100 text-green-700' },
  UPDATE_STUDENT: { label: 'Edición de alumno', color: 'bg-amber-100 text-amber-700' },
  DELETE_STUDENT: { label: 'Eliminación de alumno', color: 'bg-red-100 text-red-700' },
  EXPORT_CSV: { label: 'Exportación CSV', color: 'bg-purple-100 text-purple-700' },
  RECORD_MANUAL_PAYMENT: { label: 'Pago manual', color: 'bg-emerald-100 text-emerald-700' },
  UPDATE_STORE_ORDER: { label: 'Pedido tienda', color: 'bg-cyan-100 text-cyan-700' },
  SEND_REMINDERS: { label: 'Recordatorios masivos', color: 'bg-teal-100 text-teal-700' },
  SEND_REMINDER: { label: 'Recordatorio individual', color: 'bg-teal-100 text-teal-700' },
  SEND_TEST_WHATSAPP: { label: 'Prueba WhatsApp', color: 'bg-sky-100 text-sky-700' },
}

function csvCell(val) {
  let s = val == null ? '' : String(val)
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`
  }
  return `"${s.replace(/"/g, '""')}"`
}

function exportCSV(students) {
  const headers = 'Matrícula,Nombre,Apellido,Nivel,Grado,Grupo,CURP,Padre,Madre,Teléfono,Email,Último Pago,Estado\n'
  const rows = students.map(s => {
    const st = getTuitionStatus(s.ultimoPago)
    return [
      s.matricula, s.nombre, s.apellido, s.nivel, s.grado, s.grupo,
      s.curp, s.nombrePadre, s.nombreMadre, s.telefono, s.email,
      s.ultimoPago, st.label,
    ].map(csvCell).join(',')
  }).join('\n')
  const blob = new Blob(['\uFEFF' + headers + rows], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `alumnos_iea_${localISODate()}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function normalizeMexicanPhone(raw) {
  if (!raw) return ''
  let digits = String(raw).replace(/\D/g, '')
  if (digits.length === 13 && digits.startsWith('521')) digits = digits.slice(3)
  else if (digits.length === 12 && digits.startsWith('52')) digits = digits.slice(2)
  return digits
}

function sendWhatsApp(student) {
  const phone = normalizeMexicanPhone(student.telefono)
  if (phone.length < 10) return
  const st = getTuitionStatus(student.ultimoPago)
  const amount = getCurrentTuition(student.nivel).amount
  const msg = [
    'Estimado(a) padre/madre de familia,',
    '',
    `Le informamos que la colegiatura de *${student.nombre} ${student.apellido}* (${student.nivel} ${student.grado}) se encuentra *${st.label}*.`,
    '',
    `Monto: *$${amount.toLocaleString()} MXN*`,
    `Último pago: ${fmtDate(student.ultimoPago)}`,
    '',
    'Puede realizar su pago en línea en nuestra página web.',
    '',
    'Instituto Educativo Alegría 📚',
  ].join('\n')
  window.open(`https://wa.me/52${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer')
}

const normNivel = (n) => (n || '').trim().toLowerCase()

function SortIcon({ field, sortField, sortAsc }) {
  if (sortField !== field) return <ChevronUp className="w-3 h-3 text-gray-300" />
  return sortAsc
    ? <ChevronUp className="w-3 h-3 text-[#1e3166]" />
    : <ChevronDown className="w-3 h-3 text-[#1e3166]" />
}

/* ─── Login ─────────────────────────────────────────── */
function LoginScreen({ onLogin }) {
  const [user, setUser] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [shake, setShake] = useState(false)
  const [loading, setLoading] = useState(false)

  const handle = async (e) => {
    e.preventDefault()
    if (loading) return
    setLoading(true)
    setErr('')
    try {
      const res = await apiFetch('/api/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify({ username: user, password: pass }),
      })
      if (!res.ok) {
        throw new Error('Credenciales incorrectas')
      }
      markSessionActive('admin')
      onLogin()
    } catch {
      setErr('Usuario o contraseña incorrectos.')
      setShake(true)
      setTimeout(() => setShake(false), 600)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[100dvh] flex items-center justify-center overflow-hidden relative"
      style={{ background: 'linear-gradient(135deg, #080e1c 0%, #1e3166 45%, #0d3a1a 100%)' }}>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[
          { w: 300, t: '-top-20', l: '-left-20', c: '#166534', o: 0.08, dur: '18s' },
          { w: 200, t: 'top-1/3', l: 'right-[-60px]', c: '#1e3166', o: 0.12, dur: '22s' },
          { w: 150, t: 'bottom-10', l: 'left-1/4', c: '#166534', o: 0.06, dur: '15s' },
          { w: 100, t: 'top-20', l: 'right-1/3', c: '#ffffff', o: 0.04, dur: '20s' },
        ].map((b, i) => (
          <div key={i} className={`absolute ${b.t} ${b.l} rounded-full`}
            style={{
              width: b.w, height: b.w, background: b.c, opacity: b.o,
              animation: `float${i} ${b.dur} ease-in-out infinite alternate`
            }} />
        ))}
      </div>
      <div className="absolute inset-0 opacity-[0.03]"
        style={{ backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
      <div className="relative w-full max-w-[400px] mx-4"
        style={shake ? { animation: 'shakeX 0.6s ease' } : undefined}>
        <div className="rounded-3xl shadow-[0_25px_60px_rgba(0,0,0,0.5)] p-8 sm:p-10 border border-white/10"
          style={{ background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(20px)' }}>
          <div className="text-center mb-8">
            <div className="w-20 h-20 mx-auto mb-4 rounded-2xl overflow-hidden shadow-lg ring-4 ring-[#1e3166]/10">
              <img src="/logo.jpg" alt="IEA" className="w-full h-full object-cover" />
            </div>
            <h1 className="text-2xl font-extrabold text-[#1e3166] tracking-tight">Panel Administrativo</h1>
            <p className="text-gray-400 text-sm mt-1 font-medium">Instituto Educativo Alegría Bilingüe</p>
            <div className="w-12 h-1 bg-gradient-to-r from-[#1e3166] to-[#166534] rounded-full mx-auto mt-3" />
          </div>

          <form onSubmit={handle} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Usuario</label>
              <div className="relative group">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300 group-focus-within:text-[#1e3166] transition-colors" />
                <input type="text" value={user} onChange={e => { setUser(e.target.value); setErr('') }}
                  className="w-full pl-11 pr-4 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-[#1e3166] focus:bg-white text-base sm:text-sm font-medium text-gray-800 outline-none transition-all placeholder:text-gray-300"
                  placeholder="Usuario" autoComplete="off" required />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Contraseña</label>
              <div className="relative group">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300 group-focus-within:text-[#1e3166] transition-colors" />
                <input type="password" value={pass} onChange={e => { setPass(e.target.value); setErr('') }}
                  className="w-full pl-11 pr-4 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-[#1e3166] focus:bg-white text-base sm:text-sm font-medium text-gray-800 outline-none transition-all placeholder:text-gray-300"
                  placeholder="Contraseña" autoComplete="new-password" required />
              </div>
            </div>
            {err && (
              <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 rounded-xl p-3.5 border border-red-100">
                <AlertCircle className="w-4 h-4 shrink-0" /> {err}
              </div>
            )}
            <button type="submit" disabled={loading}
              className="w-full py-3.5 rounded-xl text-white font-bold text-sm shadow-lg hover:shadow-xl transform hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, #1e3166 0%, #166534 100%)' }}>
              {loading ? 'Ingresando...' : 'Ingresar'}
            </button>
          </form>

          <div className="mt-6 flex flex-col items-center gap-4">
            <Link to="/" className="text-sm font-semibold text-[#1e3166] hover:text-[#166534] transition-colors flex items-center gap-1.5 bg-white px-4 py-2 rounded-lg shadow-sm border border-gray-100/50 hover:shadow-md">
              <ArrowLeft className="w-4 h-4" />
              Volver al sitio web principal
            </Link>
            <div className="flex items-center justify-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-gray-300" />
              <p className="text-xs text-gray-300 font-medium">Acceso exclusivo personal autorizado</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ─── Sección helper ─────────────────────────────────────────── */
function Section({ title, value }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">{title}</p>
      <p className="text-sm text-gray-800 font-medium mt-0.5 break-words">{value || '—'}</p>
    </div>
  )
}

/* ─── Field Component ─────────────────────────────────────────── */
const Field = ({ label, name, type = 'text', placeholder, required, minLength, maxLength, uppercase, hint, form, set }) => (
  <div>
    <div className="flex items-center justify-between mb-1">
      <label className="block text-xs font-medium text-gray-600">{label}{required && ' *'}</label>
      {hint && <span className="text-[11px] text-gray-400 font-mono">{hint}</span>}
    </div>
    <input
      type={type}
      value={form[name] || ''}
      onChange={e => set(name, uppercase ? e.target.value.toUpperCase() : e.target.value)}
      placeholder={placeholder}
      required={required}
      minLength={minLength}
      maxLength={maxLength}
      className="input-field text-sm"
    />
  </div>
)

function StudentModal({ student, onSave, onClose }) {
  const isEditing = Boolean(student)
  const [form, setForm] = useState(() =>
    student
      ? {
          ...student,
          nombrePadre: student.nombrePadre || '',
          nombreMadre: student.nombreMadre || '',
          ultimoPago: student.ultimoPago || '',
          pin: '',
        }
      : createEmptyForm()
  )
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const set = (k, v) => {
    setFormError('')
    setForm(f => ({ ...f, [k]: v }))
  }

  const handleNivelChange = (newNivel) => {
    setFormError('')
    const validGrades = GRADES_BY_LEVEL[newNivel] || ['1°']
    setForm(f => ({
      ...f,
      nivel: newNivel,
      grado: validGrades.includes(f.grado) ? f.grado : validGrades[0],
    }))
  }

  const gradeOptions = useMemo(() => {
    const base = GRADES_BY_LEVEL[form.nivel] || GRADES_BY_LEVEL.primaria
    if (form.grado && !base.includes(form.grado)) {
      return [form.grado, ...base]
    }
    return base
  }, [form.nivel, form.grado])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setFormError('')

    const payload = {}
    for (const key of EDITABLE_STUDENT_FIELDS) {
      if (form[key] !== undefined) payload[key] = form[key]
    }
    if (form.pin) {
      payload.pin = form.pin
    }
    if (isEditing) {
      payload.id = student.id
    }

    const result = await onSave(payload)
    if (result && !result.ok) {
      setFormError(result.error || 'Error al guardar alumno')
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-8 overflow-x-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">
            {isEditing ? 'Editar alumno' : 'Nuevo alumno'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Datos del alumno</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Field form={form} set={set} label="Matrícula" name="matricula" required placeholder="IEA-2026-0001" />
              </div>
              <Field form={form} set={set} label="Nombre" name="nombre" required placeholder="Nombre(s)" />
              <Field form={form} set={set} label="Apellidos" name="apellido" required placeholder="Apellido paterno y materno" />
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Nivel *</label>
                <select value={form.nivel} onChange={e => handleNivelChange(e.target.value)} className="input-field text-sm" required>
                  <option value="preescolar">Preescolar</option>
                  <option value="primaria">Primaria</option>
                  <option value="secundaria">Secundaria</option>
                  {isEditing && <option value="egresado">Egresado</option>}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Grado *</label>
                  <select value={form.grado} onChange={e => set('grado', e.target.value)} className="input-field text-sm" required>
                    {gradeOptions.map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Grupo</label>
                  <select value={form.grupo} onChange={e => set('grupo', e.target.value)} className="input-field text-sm">
                    {['A', 'B', 'C', 'D'].map(g => <option key={g}>{g}</option>)}
                  </select>
                </div>
              </div>
              <Field form={form} set={set} label="Fecha de nacimiento" name="fechaNacimiento" type="date" required />
              <Field
                form={form}
                set={set}
                label="CURP"
                name="curp"
                placeholder="CURP (18 caracteres)"
                required
                minLength={18}
                maxLength={18}
                uppercase
                hint={`${(form.curp || '').length}/18`}
              />
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Datos del tutor</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field form={form} set={set} label="Nombre del padre" name="nombrePadre" placeholder="Nombre completo" />
              <Field form={form} set={set} label="Nombre de la madre" name="nombreMadre" placeholder="Nombre completo" />
              <Field form={form} set={set} label="Teléfono" name="telefono" placeholder="(55) 1234-5678" required />
              <Field form={form} set={set} label="Correo electrónico" name="email" type="email" placeholder="correo@email.com" required />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <Field form={form} set={set} label="Dirección" name="direccion" placeholder="Calle, número, colonia" required />
              <Field
                form={form}
                set={set}
                label="PIN de Acceso (Portal)"
                name="pin"
                placeholder={isEditing ? 'Dejar vacío para no cambiar' : '1234 (opcional)'}
                minLength={4}
                maxLength={4}
              />
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Datos escolares</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field form={form} set={set} label="Fecha de inscripción" name="fechaInscripcion" type="date" required />
              <Field form={form} set={set} label="Último pago de colegiatura" name="ultimoPago" type="date" />
            </div>
          </div>

          {formError && (
            <div className="flex items-center gap-2 p-3.5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={saving} className="btn-primary flex-1 disabled:opacity-50">
              {saving ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Agregar alumno'}
            </button>
            <button type="button" onClick={onClose} disabled={saving} className="btn-outline px-6 disabled:opacity-50">Cancelar</button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ─── Modal detalle ─────────────────────────────────────────── */
function DetailModal({ student, onClose, onEdit, onPay, paying }) {
  const status = getTuitionStatus(student.ultimoPago)
  const [history, setHistory] = useState([])
  const [reminders, setReminders] = useState([])
  const [loadingExtra, setLoadingExtra] = useState(true)

  useEffect(() => {
    let active = true
    setLoadingExtra(true)
    Promise.all([
      apiFetch(`/api/payments/student/${student.id}`).then(r => (r.ok ? r.json() : [])),
      apiFetch(`/api/notifications/student/${student.id}`).then(r => (r.ok ? r.json() : [])),
    ])
      .then(([payData, notifData]) => {
        if (!active) return
        setHistory(payData)
        setReminders(notifData)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingExtra(false)
      })
    return () => { active = false }
  }, [student.id, student.ultimoPago])

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-8 overflow-x-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{student.nombre} {student.apellido}</h2>
            <span className={`inline-block text-xs px-2 py-0.5 rounded-full font-semibold ${NIVEL_COLORS[student.nivel] || 'bg-gray-100 text-gray-700'}`}>
              {NIVEL_LABELS[student.nivel] || student.nivel} · {student.grado} "{student.grupo}"
            </span>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className={`rounded-xl p-4 flex flex-wrap sm:flex-nowrap items-center gap-3 ${status.color}`}>
            <span className={`w-3 h-3 rounded-full ${status.dot} shrink-0`} />
            <div>
              <p className="font-bold text-sm">Colegiatura: {status.label}</p>
              <p className="text-xs opacity-75">Último pago: {fmtDate(student.ultimoPago)}</p>
            </div>
            {status.label !== 'VIGENTE' && (
              <button onClick={onPay} disabled={paying} className="ml-auto btn-primary text-xs py-1.5 px-4 disabled:opacity-50">
                {paying ? 'Registrando...' : 'Registrar pago'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Section title="Matrícula" value={student.matricula} />
            <Section title="CURP" value={student.curp} />
            <Section title="Fecha de nacimiento" value={fmtDate(student.fechaNacimiento)} />
            <Section title="Nombre del padre" value={student.nombrePadre} />
            <Section title="Nombre de la madre" value={student.nombreMadre} />
            <Section title="Teléfono" value={student.telefono} />
            <Section title="Correo electrónico" value={student.email} />
            <div className="sm:col-span-2">
              <Section title="Dirección" value={student.direccion} />
            </div>
            <Section title="PIN de Acceso" value="••••" />
            <Section title="Fecha de inscripción" value={fmtDate(student.fechaInscripcion)} />
            <Section title="Último pago" value={fmtDate(student.ultimoPago)} />
          </div>

          {/* Historial de pagos del alumno */}
          <div className="border-t border-gray-100 pt-5">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Historial de pagos</h3>
            {loadingExtra ? (
              <p className="text-xs text-gray-400">Cargando historial...</p>
            ) : history.length === 0 ? (
              <p className="text-xs text-gray-400">Sin pagos registrados en sistema.</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {history.map(h => (
                  <div key={h.id} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-gray-50 border border-gray-100 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-800 truncate">{h.title || 'Pago'}</p>
                      <p className="text-gray-400">
                        {fmtDate(h.date)} · Folio #{h.folio}
                        {h.type === 'tuition' ? ` · ${h.method === 'online' ? 'En línea' : 'Caja'}` : ''}
                      </p>
                    </div>
                    <span className="font-bold text-[#166534] whitespace-nowrap">${(h.displayAmount || h.amount || 0).toLocaleString()} MXN</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recordatorios enviados al alumno */}
          <div className="border-t border-gray-100 pt-5">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Recordatorios mensuales enviados</h3>
            {loadingExtra ? (
              <p className="text-xs text-gray-400">Cargando avisos...</p>
            ) : reminders.length === 0 ? (
              <p className="text-xs text-gray-400">Sin recordatorios enviados a este alumno.</p>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {reminders.map(r => (
                  <div key={r.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-50 border border-gray-100 text-xs">
                    <span className="text-gray-700 font-medium">
                      {r.type === 'vencida' ? 'Colegiatura vencida' : 'Por vencer'} · {new Date(r.createdAt).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${r.status === 'sent' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {r.status === 'sent' ? 'ENVIADO' : 'FALLIDO'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-3 p-6 pt-0">
          <button onClick={onEdit} className="btn-outline flex items-center gap-2 text-sm">
            <Edit2 className="w-4 h-4" /> Editar
          </button>
          <button onClick={onPay} disabled={paying} className="btn-primary flex items-center gap-2 text-sm disabled:opacity-50">
            <CreditCard className="w-4 h-4" /> {paying ? 'Registrando...' : 'Registrar pago'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ─── Confirmación eliminar ─────────────────────────────────────────── */
function DeleteModal({ student, onConfirm, onClose, deleting }) {
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center overflow-x-hidden">
        <div className="w-14 h-14 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-7 h-7 text-red-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">¿Eliminar alumno?</h2>
        <p className="text-gray-500 text-sm mb-6">
          Se eliminará el registro de <strong>{student.nombre} {student.apellido}</strong>. Esta acción no se puede deshacer.
        </p>
        <div className="flex gap-3">
          <button onClick={onClose} disabled={deleting} className="btn-outline flex-1 disabled:opacity-50">Cancelar</button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-2.5 px-4 rounded-xl transition-colors disabled:opacity-50"
          >
            {deleting ? 'Eliminando...' : 'Eliminar'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ─── Toast ─────────────────────────────────────────── */
function Toast({ message, type = 'success' }) {
  return (
    <div className="fixed bottom-4 sm:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-[100] flex items-center gap-3 px-5 sm:px-6 py-3.5 sm:py-4 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] font-semibold text-sm text-white max-w-md"
      style={{
        background: type === 'success'
          ? 'linear-gradient(135deg, #166534 0%, #22a84a 100%)'
          : 'linear-gradient(135deg, #dc2626 0%, #ef4444 100%)',
        animation: 'slideInRight 0.4s ease-out',
      }}>
      <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center shrink-0">
        <CheckCircle className="w-4 h-4" />
      </div>
      {message}
    </div>
  )
}

/* ─── Change Password Modal ─────────────────────────────────────────── */
function ChangePasswordModal({ onClose, showToast }) {
  const [current, setCurrent] = useState('')
  const [newPass, setNewPass] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (newPass.length < 8) return showToast('La nueva contraseña debe tener al menos 8 caracteres', 'error')
    setLoading(true)
    try {
      const res = await apiFetch('/api/auth/admin/change-password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword: current, newPassword: newPass }),
      })
      if (res.ok) {
        showToast('Contraseña actualizada correctamente')
        onClose()
      } else {
        const data = await res.json().catch(() => ({}))
        showToast(data.error || 'Error al cambiar contraseña', 'error')
      }
    } catch {
      showToast('Error de conexión', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 overflow-x-hidden">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">Cambiar Contraseña</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Contraseña Actual</label>
            <input type="password" value={current} onChange={e => setCurrent(e.target.value)} required
              className="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 focus:border-[#1e3166] text-base sm:text-sm outline-none" />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Nueva Contraseña</label>
            <input type="password" value={newPass} onChange={e => setNewPass(e.target.value)} required minLength={8}
              className="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 focus:border-[#1e3166] text-base sm:text-sm outline-none" />
          </div>
          <button type="submit" disabled={loading}
            className="w-full py-2.5 rounded-xl text-white font-bold text-sm bg-[#1e3166] hover:bg-[#162550] transition-colors disabled:opacity-50">
            {loading ? 'Guardando...' : 'Actualizar'}
          </button>
        </form>
      </div>
    </div>
  )
}

/* ─── Panel principal ─────────────────────────────────────────── */
export default function Admin() {
  const [auth, setAuth] = useState(false)
  const [checkingAuth, setCheckingAuth] = useState(true)
  const [students, setStudents] = useState([])
  const [loadingData, setLoadingData] = useState(true)

  const [search, setSearch] = useState('')
  const [filterNivel, setFilterNivel] = useState('active')
  const [filterStatus, setFilterStatus] = useState('all')
  const [sortField, setSortField] = useState('apellido')
  const [sortAsc, setSortAsc] = useState(true)

  const [modalAdd, setModalAdd] = useState(false)
  const [modalEdit, setModalEdit] = useState(null)
  const [modalDetail, setModalDetail] = useState(null)
  const [modalDelete, setModalDelete] = useState(null)
  const [modalPassword, setModalPassword] = useState(false)
  const [toast, setToast] = useState(null)
  const [dark, setDark] = useState(() => localStorage.getItem('iea_admin_dark') === '1')
  const [tab, setTab] = useState('alumnos')
  const [showNotif, setShowNotif] = useState(false)
  const [paymentHistory, setPaymentHistory] = useState([])
  const [storeOrders, setStoreOrders] = useState([])
  const [notifications, setNotifications] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [twilioStatus, setTwilioStatus] = useState({ enabled: false, configured: false, hasTemplate: false, mxPrefix: '+52' })
  const [sendingReminders, setSendingReminders] = useState(false)
  const [testPhone, setTestPhone] = useState('')
  const [sendingTest, setSendingTest] = useState(false)
  const [payingId, setPayingId] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const toastTimerRef = useRef(null)
  const remindersEnabled = twilioStatus.enabled

  useEffect(() => {
    localStorage.setItem('iea_admin_dark', dark ? '1' : '0')
  }, [dark])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return
      setModalAdd(false)
      setModalEdit(null)
      setModalDetail(null)
      setModalDelete(null)
      setModalPassword(false)
      setShowNotif(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  /* Check active HttpOnly cookie session (reload only; exit/back logs out) */
  useEffect(() => {
    let active = true
    if (!shouldRestoreSession('admin')) {
      logoutSession('admin').finally(() => {
        if (active) setCheckingAuth(false)
      })
      return () => { active = false }
    }
    apiFetch('/api/auth/admin/me')
      .then(res => {
        if (!active) return
        if (res.ok) {
          markSessionActive('admin')
          setAuth(true)
        } else {
          clearLocalSession('admin')
        }
      })
      .catch(() => {
        if (active) clearLocalSession('admin')
      })
      .finally(() => {
        if (active) setCheckingAuth(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const onPageShow = (e) => {
      if (!e.persisted) return
      logoutSession('admin')
      setAuth(false)
      setStudents([])
      setPaymentHistory([])
      setStoreOrders([])
      setNotifications([])
      setAuditLogs([])
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

  /* Load data from API */
  useEffect(() => {
    if (!auth) return
    setLoadingData(true)
    const load = async () => {
      try {
        const [studRes, payRes, ordersRes, notifRes, auditRes, statusRes] = await Promise.all([
          apiFetch('/api/students'),
          apiFetch('/api/payments'),
          apiFetch('/api/store/orders'),
          apiFetch('/api/notifications'),
          apiFetch('/api/audit'),
          apiFetch('/api/notifications/status'),
        ])
        if (studRes.ok) setStudents(await studRes.json())
        if (payRes.ok) setPaymentHistory(await payRes.json())
        if (ordersRes.ok) setStoreOrders(await ordersRes.json())
        if (notifRes.ok) setNotifications(await notifRes.json())
        if (auditRes.ok) setAuditLogs(await auditRes.json())
        if (statusRes.ok) {
          const st = await statusRes.json()
          setTwilioStatus({
            enabled: Boolean(st.enabled),
            configured: Boolean(st.configured),
            hasTemplate: Boolean(st.hasTemplate),
            mxPrefix: st.mxPrefix || '+52',
          })
        }
      } catch (err) {
        console.error('Error loading data:', err)
      } finally {
        setLoadingData(false)
      }
    }
    load()
  }, [auth])

  useEffect(() => {
    if (!auth || tab !== 'auditoria') return
    apiFetch('/api/audit')
      .then(r => (r.ok ? r.json() : null))
      .then(data => { if (data) setAuditLogs(data) })
      .catch(() => {})
  }, [auth, tab])

  const showToast = useCallback((msg, type = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ msg, type })
    toastTimerRef.current = setTimeout(() => setToast(null), 3000)
  }, [])

  /* ── Memoized derived data (all hooks BEFORE any early return) ── */
  const activeStudents = useMemo(
    () => students.filter(s => normNivel(s.nivel) !== 'egresado'),
    [students]
  )
  const egresadosCount = students.length - activeStudents.length
  const total = activeStudents.length

  const { vigentes, porVencer, vencidas } = useMemo(() => {
    return activeStudents.reduce((acc, s) => {
      const label = getTuitionStatus(s.ultimoPago).label
      if (label === 'VIGENTE') acc.vigentes++
      else if (label === 'POR VENCER') acc.porVencer++
      else acc.vencidas++
      return acc
    }, { vigentes: 0, porVencer: 0, vencidas: 0 })
  }, [activeStudents])

  const levelCounts = useMemo(() => {
    const counts = { preescolar: 0, primaria: 0, secundaria: 0, otros: 0 }
    for (const s of activeStudents) {
      const key = normNivel(s.nivel)
      if (key === 'preescolar' || key === 'primaria' || key === 'secundaria') {
        counts[key]++
      } else {
        counts.otros++
      }
    }
    return counts
  }, [activeStudents])

  const gradeBreakdown = useMemo(() => {
    const map = { preescolar: {}, primaria: {}, secundaria: {} }
    for (const s of activeStudents) {
      const n = normNivel(s.nivel)
      if (!map[n]) continue
      const g = (s.grado || 'Sin grado').trim()
      map[n][g] = (map[n][g] || 0) + 1
    }
    const sortEntries = (obj) =>
      Object.entries(obj).sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }))
    return {
      preescolar: sortEntries(map.preescolar),
      primaria: sortEntries(map.primaria),
      secundaria: sortEntries(map.secundaria),
    }
  }, [activeStudents])

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    return students
      .filter(s => {
        const matchQ = !q ||
          s.nombre.toLowerCase().includes(q) ||
          s.apellido.toLowerCase().includes(q) ||
          (s.matricula || '').toLowerCase().includes(q) ||
          s.telefono.includes(q) ||
          (s.email || '').toLowerCase().includes(q)
        const n = normNivel(s.nivel)
        const matchN =
          filterNivel === 'all' ? true :
          filterNivel === 'active' ? n !== 'egresado' :
          n === filterNivel
        const matchS = filterStatus === 'all' || getTuitionStatus(s.ultimoPago).label === filterStatus
        return matchQ && matchN && matchS
      })
      .sort((a, b) => {
        if (sortField === 'status') {
          const va = getTuitionStatus(a.ultimoPago).order
          const vb = getTuitionStatus(b.ultimoPago).order
          return sortAsc ? va - vb : vb - va
        }
        const va = a[sortField] || ''
        const vb = b[sortField] || ''
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va)
      })
  }, [students, search, filterNivel, filterStatus, sortField, sortAsc])

  const pendingReminders = useMemo(() => {
    return activeStudents.filter(s => getTuitionStatus(s.ultimoPago).label !== 'VIGENTE')
  }, [activeStudents])

  const calendarStudents = useMemo(() => {
    return activeStudents
      .map(s => ({
        ...s,
        venc: getNextDueDate(s.ultimoPago),
        st: getTuitionStatus(s.ultimoPago),
      }))
      .sort((a, b) => {
        if (!a.venc && !b.venc) return 0
        if (!a.venc) return -1
        if (!b.venc) return 1
        return a.venc - b.venc
      })
  }, [activeStudents])

  /* ── Auth ── */
  const login = () => setAuth(true)
  const logout = async () => {
    await logoutSession('admin')
    setAuth(false)
    setStudents([])
    setPaymentHistory([])
    setStoreOrders([])
    setNotifications([])
    setAuditLogs([])
  }

  if (checkingAuth) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-gray-50">
        <div className="w-10 h-10 rounded-full border-4 border-gray-200 border-t-[#1e3166] animate-spin" />
      </div>
    )
  }

  if (!auth) return <LoginScreen onLogin={login} />

  const toggleSort = field => {
    if (sortField === field) setSortAsc(a => !a)
    else { setSortField(field); setSortAsc(true) }
  }

  /* ── CRUD ── */
  const addStudent = async (form) => {
    try {
      const res = await apiFetch('/api/students', {
        method: 'POST',
        body: JSON.stringify(form),
      })
      if (res.ok) {
        const newStudent = await res.json()
        setStudents(prev => [newStudent, ...prev])
        setModalAdd(false)
        showToast('Alumno agregado correctamente')
        return { ok: true }
      }
      const err = await res.json().catch(() => ({}))
      const message = err.error || 'Error al agregar alumno'
      showToast(message, 'error')
      return { ok: false, error: message }
    } catch {
      showToast('Error de conexión', 'error')
      return { ok: false, error: 'Error de conexión' }
    }
  }

  const editStudent = async (form) => {
    try {
      const res = await apiFetch(`/api/students/${form.id}`, {
        method: 'PUT',
        body: JSON.stringify(form),
      })
      if (res.ok) {
        const updated = await res.json()
        setStudents(prev => prev.map(s => s.id === updated.id ? updated : s))
        setModalEdit(null)
        setModalDetail(null)
        showToast('Datos actualizados')
        return { ok: true }
      }
      const err = await res.json().catch(() => ({}))
      const message = err.error || 'Error al actualizar'
      showToast(message, 'error')
      return { ok: false, error: message }
    } catch {
      showToast('Error de conexión', 'error')
      return { ok: false, error: 'Error de conexión' }
    }
  }

  const deleteStudent = async (id) => {
    if (deleting) return
    setDeleting(true)
    try {
      const res = await apiFetch(`/api/students/${id}`, { method: 'DELETE' })
      if (res.ok) {
        setStudents(prev => prev.filter(s => s.id !== id))
        setModalDelete(null)
        setModalDetail(null)
        showToast('Alumno eliminado', 'error')
      } else {
        showToast('Error al eliminar alumno', 'error')
      }
    } catch {
      showToast('Error de conexión', 'error')
    } finally {
      setDeleting(false)
    }
  }

  const registerPayment = async (id) => {
    if (payingId) return
    setPayingId(id)
    try {
      const res = await apiFetch('/api/payments/admin-record', {
        method: 'POST',
        body: JSON.stringify({ studentId: id }),
      })
      if (res.ok) {
        const payment = await res.json()
        const newUltimoPago = payment.ultimoPago || localISODate()
        setStudents(prev => prev.map(s => s.id === id ? { ...s, ultimoPago: newUltimoPago } : s))
        setModalDetail(prev => prev ? { ...prev, ultimoPago: newUltimoPago } : null)
        setPaymentHistory(prev => [payment, ...prev])
        showToast('Pago registrado — colegiatura VIGENTE')
      } else {
        const err = await res.json().catch(() => ({}))
        showToast(err.error || 'Error al registrar pago', 'error')
      }
    } catch {
      showToast('Error de conexión', 'error')
    } finally {
      setPayingId(null)
    }
  }

  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      const res = await apiFetch(`/api/store/orders/${orderId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus }),
      })
      if (res.ok) {
        const updated = await res.json()
        setStoreOrders(prev => prev.map(o => o.id === orderId ? updated : o))
        showToast('Estado del pedido actualizado')
      } else {
        showToast('Error al actualizar pedido', 'error')
      }
    } catch {
      showToast('Error de conexión', 'error')
    }
  }

  /* ── Render ── */
  const bg = dark ? 'bg-gray-900' : 'bg-gradient-to-br from-gray-50 via-white to-gray-100'
  const cardSurface = dark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'
  const inputSurface = dark
    ? 'bg-gray-700 border-gray-600 text-white placeholder:text-gray-400 focus:border-blue-400'
    : 'bg-gray-50 border-gray-100 text-gray-800 placeholder:text-gray-300 focus:border-[#1e3166] focus:bg-white'

  return (
    <div className={`min-h-[100dvh] w-full max-w-full overflow-x-clip ${bg} transition-colors duration-300`}>
      {/* Top bar */}
      <header className="sticky top-0 z-40 w-full shadow-xl" style={{ background: 'linear-gradient(135deg, #0e1630 0%, #1e3166 60%, #132a14 100%)' }}>
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
        <div className="relative max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl overflow-hidden ring-2 ring-white/15 shadow-lg shrink-0">
              <img src="/logo.jpg" alt="IEA" className="h-full w-full object-cover" />
            </div>
            <div className="min-w-0">
              <p className="text-white font-bold text-sm leading-tight tracking-wide truncate">Panel de Administración</p>
              <p className="text-blue-200/50 text-[11px] font-medium truncate hidden sm:block">Instituto Educativo Alegría · Valores para VIVIR</p>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div className="relative">
              <button onClick={() => setShowNotif(!showNotif)} className="p-2 text-blue-200/70 hover:text-white hover:bg-white/10 rounded-lg transition-all relative" aria-label="Notificaciones">
                <Bell className="w-4 h-4" />
                {vencidas > 0 && <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 rounded-full text-[9px] font-bold text-white flex items-center justify-center">{vencidas}</span>}
              </button>
              {showNotif && (
                <div className={`absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-72 max-w-xs rounded-xl shadow-2xl border overflow-hidden z-50 ${dark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'}`}>
                  <div className={`p-3 border-b ${dark ? 'border-gray-700 bg-gray-900/60' : 'border-gray-100 bg-gray-50'}`}>
                    <p className={`text-xs font-bold ${dark ? 'text-gray-200' : 'text-gray-700'}`}>Notificaciones</p>
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    {vencidas > 0 && <div className={`p-3 border-b flex items-start gap-2 ${dark ? 'border-gray-700' : 'border-gray-50'}`}><AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" /><p className={`text-xs ${dark ? 'text-gray-300' : 'text-gray-600'}`}><strong className="text-red-500">{vencidas} alumno{vencidas > 1 ? 's' : ''}</strong> con colegiatura vencida</p></div>}
                    {porVencer > 0 && <div className={`p-3 border-b flex items-start gap-2 ${dark ? 'border-gray-700' : 'border-gray-50'}`}><Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" /><p className={`text-xs ${dark ? 'text-gray-300' : 'text-gray-600'}`}><strong className="text-amber-500">{porVencer} alumno{porVencer > 1 ? 's' : ''}</strong> por vencer esta semana</p></div>}
                    {vencidas === 0 && porVencer === 0 && <div className="p-4 text-center text-xs text-gray-400">Sin alertas pendientes ✅</div>}
                  </div>
                </div>
              )}
            </div>
            <button onClick={() => setDark(!dark)} className="p-2 text-blue-200/70 hover:text-white hover:bg-white/10 rounded-lg transition-all" title={dark ? 'Modo claro' : 'Modo oscuro'}>
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button onClick={() => setModalPassword(true)} className="p-2 text-blue-200/70 hover:text-white hover:bg-white/10 rounded-lg transition-all" title="Cambiar contraseña">
              <Lock className="w-4 h-4" />
            </button>
            <button onClick={() => {
              exportCSV(filtered)
              apiFetch('/api/audit/export-csv', {
                method: 'POST',
                body: JSON.stringify({ count: filtered.length }),
              }).catch(() => {})
              showToast('Archivo CSV descargado')
            }} className="flex items-center gap-1.5 text-blue-200/70 hover:text-white hover:bg-white/10 p-2 sm:px-2.5 sm:py-2 rounded-lg transition-all text-xs font-medium" title="Exportar CSV">
              <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </button>
            <div className="w-px h-6 bg-white/10 mx-0.5 sm:mx-1" />
            <button onClick={logout} className="flex items-center gap-2 text-blue-200/70 hover:text-white text-sm transition-all duration-200 hover:bg-white/10 p-2 sm:px-3 sm:py-2 rounded-lg" title="Salir">
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline font-medium">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5 sm:space-y-6">

        {/* Welcome banner */}
        <div className="rounded-2xl p-5 sm:p-6 relative overflow-hidden shadow-sm" style={{ background: 'linear-gradient(135deg, #1e3166 0%, #243d80 50%, #1a5a2f 100%)' }}>
          <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
          <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-extrabold text-white tracking-tight">¡Bienvenido, Administrador!</h1>
              <p className="text-blue-200/70 text-xs sm:text-sm mt-1">Gestiona a los alumnos del Instituto Educativo Alegría desde este panel.</p>
            </div>
            <div className="flex items-center gap-2 bg-white/10 rounded-xl px-3.5 py-2 backdrop-blur-sm border border-white/10 shrink-0">
              <BookOpen className="w-4 h-4 text-green-300/90 shrink-0" />
              <span className="text-white/90 text-xs sm:text-sm font-semibold">
                {total} alumnos activos{egresadosCount > 0 ? ` · ${egresadosCount} egresados` : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Tab Navigation (no horizontal scroll) */}
        <div className={`grid grid-cols-5 gap-1 rounded-2xl p-1.5 shadow-sm border ${cardSurface}`}>
          {[
            { id: 'alumnos', label: 'Alumnos', icon: Users },
            { id: 'reportes', label: 'Reportes', icon: BarChart3 },
            { id: 'calendario', label: 'Calendario', icon: Calendar },
            { id: 'notificaciones', label: 'WhatsApp', icon: Bell },
            { id: 'auditoria', label: 'Auditoría', icon: ShieldCheck },
          ].map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)}
              className={`min-w-0 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-2 sm:py-2.5 px-1 sm:px-3 rounded-xl text-[10px] sm:text-sm font-semibold transition-all ${tab === id
                ? 'bg-[#1e3166] text-white shadow-md'
                : dark ? 'text-gray-400 hover:text-gray-200 hover:bg-gray-700/50' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}>
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full">{label}</span>
            </button>
          ))}
        </div>

        {tab === 'alumnos' && (<>
          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              { label: 'Alumnos activos', value: total, icon: Users, gradient: 'from-[#1e3166] to-[#2d4a9e]', ring: 'ring-blue-100', bg: dark ? 'bg-gray-800' : 'bg-blue-50/50', border: dark ? 'border-gray-700' : 'border-blue-100', valueColor: dark ? 'text-blue-300' : 'text-[#1e3166]' },
              { label: 'Vigentes', value: vigentes, icon: CheckCircle, gradient: 'from-[#166534] to-[#22a84a]', ring: 'ring-green-100', bg: dark ? 'bg-gray-800' : 'bg-green-50/50', border: dark ? 'border-gray-700' : 'border-green-100', valueColor: dark ? 'text-green-400' : 'text-[#166534]' },
              { label: 'Por vencer', value: porVencer, icon: Clock, gradient: 'from-amber-600 to-amber-400', ring: 'ring-amber-100', bg: dark ? 'bg-gray-800' : 'bg-amber-50/50', border: dark ? 'border-gray-700' : 'border-amber-100', valueColor: dark ? 'text-amber-400' : 'text-amber-700' },
              { label: 'Vencidas', value: vencidas, icon: AlertCircle, gradient: 'from-red-600 to-red-400', ring: 'ring-red-100', bg: dark ? 'bg-gray-800' : 'bg-red-50/50', border: dark ? 'border-gray-700' : 'border-red-100', valueColor: dark ? 'text-red-400' : 'text-red-600' },
            ].map(({ label, value, icon: Icon, gradient, ring, bg: cardBg, border, valueColor }) => (
              <div key={label} className={`${cardBg} border ${border} rounded-2xl p-4 sm:p-5 min-w-0 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 group`}>
                <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
                  <p className={`text-[11px] sm:text-xs font-semibold uppercase tracking-wider truncate ${dark ? 'text-gray-400' : 'text-gray-500'}`}>{label}</p>
                  <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center shadow-md ${ring} ring-2 shrink-0 group-hover:scale-110 transition-transform duration-300`}>
                    <Icon className="w-4 h-4 text-white" />
                  </div>
                </div>
                <p className={`text-2xl sm:text-4xl font-extrabold ${valueColor} tracking-tight`}>{value}</p>
                {label === 'Alumnos activos' && <p className="text-[11px] sm:text-xs text-gray-400 mt-1 truncate">{egresadosCount > 0 ? `+ ${egresadosCount} egresados` : 'en todos los niveles'}</p>}
                {label === 'Vigentes' && <p className="text-[11px] sm:text-xs text-gray-400 mt-1 truncate">{total ? Math.round(vigentes / total * 100) : 0}% del total</p>}
                {label === 'Por vencer' && porVencer > 0 && <p className="text-[11px] sm:text-xs text-amber-500 mt-1 font-medium truncate">⚠ Requieren atención</p>}
                {label === 'Vencidas' && vencidas > 0 && <p className="text-[11px] sm:text-xs text-red-500 mt-1 font-medium truncate">⚠ Notificar familias</p>}
              </div>
            ))}
          </div>

          {/* Toolbar */}
          <div className={`rounded-2xl shadow-sm border p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center gap-3 ${cardSurface}`}>
            <div className="relative sm:col-span-2 lg:flex-1 min-w-0 group">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300 group-focus-within:text-[#1e3166] transition-colors" />
              <input
                type="text" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Buscar por nombre, matrícula, teléfono o correo..."
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl border-2 text-base sm:text-sm outline-none transition-all ${inputSurface}`}
              />
            </div>

            <div className="relative min-w-0">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <select value={filterNivel} onChange={e => setFilterNivel(e.target.value)}
                className={`w-full lg:w-auto pl-9 pr-8 py-2.5 rounded-xl border-2 text-base sm:text-sm outline-none transition-all appearance-none cursor-pointer ${inputSurface}`}>
                <option value="active">Alumnos activos</option>
                <option value="preescolar">Preescolar</option>
                <option value="primaria">Primaria</option>
                <option value="secundaria">Secundaria</option>
                <option value="egresado">Egresados</option>
                <option value="all">Todos (incl. egresados)</option>
              </select>
            </div>

            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
              className={`w-full lg:w-auto py-2.5 px-3 pr-8 rounded-xl border-2 text-base sm:text-sm outline-none transition-all appearance-none cursor-pointer ${inputSurface}`}>
              <option value="all">Todos los estados</option>
              <option value="VIGENTE">Vigente</option>
              <option value="POR VENCER">Por vencer</option>
              <option value="VENCIDA">Vencida</option>
            </select>

            <button
              onClick={() => setModalAdd(true)}
              className="sm:col-span-2 lg:w-auto flex items-center justify-center gap-2 text-sm whitespace-nowrap lg:ml-auto text-white font-bold py-2.5 px-5 rounded-xl shadow-lg hover:shadow-xl transform hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
              style={{ background: 'linear-gradient(135deg, #1e3166 0%, #166534 100%)' }}
            >
              <Plus className="w-4 h-4" />
              Nuevo alumno
            </button>
          </div>

          {/* Mobile cards + Desktop table */}
          <div className={`rounded-2xl shadow-sm border overflow-hidden ${cardSurface}`}>
            {/* Mobile view (no horizontal scroll) */}
            <div className={`md:hidden divide-y ${dark ? 'divide-gray-700' : 'divide-gray-100'}`}>
              {loadingData ? (
                <div className="text-center py-12 text-gray-400">
                  <div className="w-8 h-8 mx-auto mb-3 rounded-full border-4 border-gray-200 border-t-[#1e3166] animate-spin" />
                  Cargando alumnos...
                </div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  No se encontraron alumnos
                </div>
              ) : filtered.map(s => {
                const st = getTuitionStatus(s.ultimoPago)
                return (
                  <div key={s.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className={`font-bold text-sm truncate ${dark ? 'text-white' : 'text-gray-900'}`}>{s.nombre} {s.apellido}</p>
                        <p className="text-xs text-gray-400">{s.matricula}</p>
                      </div>
                      <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 ${st.color}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                        {st.label}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`inline-block px-2 py-0.5 rounded-full font-semibold ${NIVEL_COLORS[s.nivel] || 'bg-gray-100 text-gray-700'}`}>
                        {NIVEL_LABELS[s.nivel] || s.nivel} · {s.grado} "{s.grupo}"
                      </span>
                      <span className="text-gray-400">Últ. pago: {fmtDate(s.ultimoPago)}</span>
                    </div>
                    <div className={`text-xs space-y-0.5 ${dark ? 'text-gray-300' : 'text-gray-600'}`}>
                      <p className="truncate">Tutor: {s.nombrePadre || s.nombreMadre || '—'}</p>
                      <p>Tel: {s.telefono}</p>
                    </div>
                    <div className="flex items-center gap-1 pt-1">
                      <button onClick={() => setModalDetail(s)} className="flex-1 py-2 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold flex items-center justify-center gap-1"><Eye className="w-3.5 h-3.5" /> Ver</button>
                      <button onClick={() => setModalEdit(s)} className="p-2 rounded-lg bg-indigo-50 text-indigo-700" title="Editar"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => registerPayment(s.id)} disabled={payingId === s.id} className="p-2 rounded-lg bg-green-50 text-green-700 disabled:opacity-50" title="Registrar pago"><CreditCard className="w-3.5 h-3.5" /></button>
                      <button onClick={() => sendWhatsApp(s)} className="p-2 rounded-lg bg-emerald-50 text-emerald-700" title="WhatsApp"><MessageCircle className="w-3.5 h-3.5" /></button>
                      <button onClick={() => setModalDelete(s)} className="p-2 rounded-lg bg-red-50 text-red-700" title="Eliminar"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Desktop table (fits cleanly with horizontal fallback on tablets) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className={dark ? 'bg-gray-800/80 border-b border-gray-700' : 'bg-gradient-to-r from-gray-50 to-gray-50/80 border-b border-gray-100'}>
                  <tr>
                    <th
                      onClick={() => toggleSort('apellido')}
                      className={`text-left px-3 lg:px-4 py-3 text-xs font-bold uppercase tracking-wide whitespace-nowrap cursor-pointer select-none ${dark ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                      <span className="inline-flex items-center gap-1">
                        Alumno <SortIcon field="apellido" sortField={sortField} sortAsc={sortAsc} />
                      </span>
                    </th>
                    <th
                      onClick={() => toggleSort('nivel')}
                      className={`text-left px-3 lg:px-4 py-3 text-xs font-bold uppercase tracking-wide whitespace-nowrap cursor-pointer select-none ${dark ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                      <span className="inline-flex items-center gap-1">
                        Nivel / Grado <SortIcon field="nivel" sortField={sortField} sortAsc={sortAsc} />
                      </span>
                    </th>
                    <th
                      onClick={() => toggleSort('nombrePadre')}
                      className={`hidden lg:table-cell text-left px-3 lg:px-4 py-3 text-xs font-bold uppercase tracking-wide whitespace-nowrap cursor-pointer select-none ${dark ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                      <span className="inline-flex items-center gap-1">
                        Tutor <SortIcon field="nombrePadre" sortField={sortField} sortAsc={sortAsc} />
                      </span>
                    </th>
                    <th className={`hidden xl:table-cell text-left px-3 lg:px-4 py-3 text-xs font-bold uppercase tracking-wide whitespace-nowrap ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                      Teléfono
                    </th>
                    <th
                      onClick={() => toggleSort('ultimoPago')}
                      className={`text-left px-3 lg:px-4 py-3 text-xs font-bold uppercase tracking-wide whitespace-nowrap cursor-pointer select-none ${dark ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                      <span className="inline-flex items-center gap-1">
                        Último pago <SortIcon field="ultimoPago" sortField={sortField} sortAsc={sortAsc} />
                      </span>
                    </th>
                    <th
                      onClick={() => toggleSort('status')}
                      className={`text-left px-3 lg:px-4 py-3 text-xs font-bold uppercase tracking-wide whitespace-nowrap cursor-pointer select-none ${dark ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                      <span className="inline-flex items-center gap-1">
                        Estado <SortIcon field="status" sortField={sortField} sortAsc={sortAsc} />
                      </span>
                    </th>
                    <th className={`text-left px-3 lg:px-4 py-3 text-xs font-bold uppercase tracking-wide whitespace-nowrap ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className={dark ? 'divide-y divide-gray-700' : 'divide-y divide-gray-50'}>
                  {loadingData ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-gray-400">
                        <div className="w-8 h-8 mx-auto mb-3 rounded-full border-4 border-gray-200 border-t-[#1e3166] animate-spin" />
                        Cargando alumnos...
                      </td>
                    </tr>
                  ) : filtered.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-gray-400">
                        <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-30" />
                        No se encontraron alumnos
                      </td>
                    </tr>
                  ) : filtered.map(s => {
                    const st = getTuitionStatus(s.ultimoPago)
                    return (
                      <tr key={s.id} className={`${dark ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'} transition-colors`}>
                        <td className="px-3 lg:px-4 py-3 max-w-[200px] lg:max-w-[240px]">
                          <p className={`font-semibold truncate ${dark ? 'text-white' : 'text-gray-900'}`}>{s.nombre} {s.apellido}</p>
                          <p className="text-xs text-gray-400 truncate">{s.matricula}</p>
                          <p className="text-[11px] text-gray-400 truncate lg:hidden">{s.nombrePadre || s.nombreMadre || s.telefono}</p>
                        </td>
                        <td className="px-3 lg:px-4 py-3 whitespace-nowrap">
                          <span className={`inline-block text-xs px-2 py-0.5 rounded-full font-semibold ${NIVEL_COLORS[s.nivel] || 'bg-gray-100 text-gray-700'}`}>
                            {NIVEL_LABELS[s.nivel] || s.nivel}
                          </span>
                          <p className={`text-xs mt-0.5 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>{s.grado} "{s.grupo}"</p>
                        </td>
                        <td className="hidden lg:table-cell px-3 lg:px-4 py-3 max-w-[160px]">
                          <p className={`truncate ${dark ? 'text-gray-300' : 'text-gray-700'}`}>{s.nombrePadre || s.nombreMadre || '—'}</p>
                        </td>
                        <td className={`hidden xl:table-cell px-3 lg:px-4 py-3 whitespace-nowrap ${dark ? 'text-gray-300' : 'text-gray-600'}`}>{s.telefono}</td>
                        <td className={`px-3 lg:px-4 py-3 whitespace-nowrap ${dark ? 'text-gray-300' : 'text-gray-600'}`}>{fmtDate(s.ultimoPago)}</td>
                        <td className="px-3 lg:px-4 py-3 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${st.color}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                            {st.label}
                          </span>
                        </td>
                        <td className="px-3 lg:px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-0.5 lg:gap-1">
                            <button
                              onClick={() => setModalDetail(s)}
                              title="Ver detalle"
                              className="p-1.5 hover:bg-blue-50 text-gray-400 hover:text-blue-600 rounded-lg transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setModalEdit(s)}
                              title="Editar"
                              className="p-1.5 hover:bg-indigo-50 text-gray-400 hover:text-indigo-600 rounded-lg transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => registerPayment(s.id)}
                              disabled={payingId === s.id}
                              title="Registrar pago"
                              className="p-1.5 hover:bg-green-50 text-gray-400 hover:text-green-600 rounded-lg transition-colors disabled:opacity-50"
                            >
                              <CreditCard className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setModalDelete(s)}
                              title="Eliminar"
                              className="p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-600 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => sendWhatsApp(s)}
                              title="Enviar recordatorio WhatsApp"
                              className="p-1.5 hover:bg-green-50 text-gray-400 hover:text-green-600 rounded-lg transition-colors"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {filtered.length > 0 && (
              <div className={`px-4 sm:px-5 py-3.5 border-t text-xs text-gray-400 flex flex-wrap items-center justify-between gap-2 ${dark ? 'border-gray-700 bg-gray-800/50' : 'border-gray-100 bg-gradient-to-r from-gray-50 to-white'}`}>
                <span>Mostrando <strong className={dark ? 'text-gray-200' : 'text-gray-600'}>{filtered.length}</strong> de <strong className={dark ? 'text-gray-200' : 'text-gray-600'}>{students.length}</strong> registros</span>
                <span className="text-[10px] text-gray-400">Instituto Educativo Alegría · Panel Admin</span>
              </div>
            )}
          </div>
        </>)}

        {/* ═══ REPORTES TAB ═══ */}
        {tab === 'reportes' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className={`${cardSurface} rounded-2xl shadow-sm border p-6`}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className={`font-bold text-sm ${dark ? 'text-white' : 'text-gray-900'}`}>Alumnos activos por nivel</h3>
                  {egresadosCount > 0 && (
                    <span className="text-xs text-gray-400 font-medium">{egresadosCount} egresados excluidos</span>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-8">
                  <div className="relative w-36 h-36 shrink-0">
                    {(() => {
                      const { preescolar: pre, primaria: pri, secundaria: sec } = levelCounts
                      const activeTotal = pre + pri + sec
                      const t = activeTotal || 1
                      const p1 = (pre / t) * 100
                      const p2 = (pri / t) * 100
                      const p3 = Math.max(0, 100 - p1 - p2)
                      return (
                        <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                          {activeTotal === 0 ? (
                            <circle cx="18" cy="18" r="15.9" fill="none" stroke="#e5e7eb" strokeWidth="3.2" />
                          ) : (
                            <>
                              <circle cx="18" cy="18" r="15.9" fill="none" stroke="#f472b6" strokeWidth="3.2" strokeDasharray={`${p1} ${100 - p1}`} strokeDashoffset="0" />
                              <circle cx="18" cy="18" r="15.9" fill="none" stroke="#60a5fa" strokeWidth="3.2" strokeDasharray={`${p2} ${100 - p2}`} strokeDashoffset={`${-p1}`} />
                              <circle cx="18" cy="18" r="15.9" fill="none" stroke="#34d399" strokeWidth="3.2" strokeDasharray={`${p3} ${100 - p3}`} strokeDashoffset={`${-(p1 + p2)}`} />
                            </>
                          )}
                          <text x="18" y="19.5" textAnchor="middle" transform="rotate(90 18 18)" className={`${dark ? 'fill-white' : 'fill-gray-800'} text-[6px] font-extrabold`}>
                            {activeTotal}
                          </text>
                        </svg>
                      )
                    })()}
                  </div>
                  <div className="space-y-3 w-full sm:w-auto">
                    {[
                      { label: 'Preescolar', count: levelCounts.preescolar, dot: 'bg-pink-400' },
                      { label: 'Primaria', count: levelCounts.primaria, dot: 'bg-blue-400' },
                      { label: 'Secundaria', count: levelCounts.secundaria, dot: 'bg-emerald-400' },
                    ].map(({ label, count, dot }) => {
                      const pct = total ? Math.round((count / total) * 100) : 0
                      return (
                        <div key={label} className="flex items-center justify-between sm:justify-start gap-3">
                          <div className="flex items-center gap-2">
                            <span className={`w-3 h-3 rounded-full ${dot} shrink-0`} />
                            <span className={`text-sm ${dark ? 'text-gray-300' : 'text-gray-600'}`}>{label}</span>
                          </div>
                          <span className={`text-sm font-bold ${dark ? 'text-white' : 'text-gray-900'}`}>
                            {count} <span className="text-xs font-normal text-gray-400">({pct}%)</span>
                          </span>
                        </div>
                      )
                    })}
                    {levelCounts.otros > 0 && (
                      <p className="text-xs text-amber-500">Otros niveles sin clasificar: {levelCounts.otros}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className={`${cardSurface} rounded-2xl shadow-sm border p-6`}>
                <h3 className={`font-bold text-sm mb-4 ${dark ? 'text-white' : 'text-gray-900'}`}>Estado de colegiaturas (activos)</h3>
                <div className="space-y-4 mt-6">
                  {[
                    { label: 'Vigentes', value: vigentes, max: total, color: 'bg-green-500' },
                    { label: 'Por vencer', value: porVencer, max: total, color: 'bg-amber-500' },
                    { label: 'Vencidas', value: vencidas, max: total, color: 'bg-red-500' },
                  ].map(({ label, value, max, color }) => (
                    <div key={label}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className={dark ? 'text-gray-300' : 'text-gray-600'}>{label}</span>
                        <span className={`font-bold ${dark ? 'text-white' : 'text-gray-900'}`}>{value}</span>
                      </div>
                      <div className={`h-3 ${dark ? 'bg-gray-700' : 'bg-gray-100'} rounded-full overflow-hidden`}>
                        <div className={`h-full ${color} rounded-full transition-all duration-700`} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Desglose por nivel y grado */}
            <div className={`${cardSurface} rounded-2xl shadow-sm border p-6`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className={`font-bold text-sm ${dark ? 'text-white' : 'text-gray-900'}`}>Desglose por nivel y grado</h3>
                <span className="text-xs text-gray-400">Total activos: {total}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { key: 'preescolar', title: 'Preescolar', badge: 'bg-pink-100 text-pink-700' },
                  { key: 'primaria', title: 'Primaria', badge: 'bg-blue-100 text-blue-700' },
                  { key: 'secundaria', title: 'Secundaria', badge: 'bg-emerald-100 text-emerald-700' },
                ].map(({ key, title, badge }) => (
                  <div key={key} className={`rounded-xl p-4 border ${dark ? 'border-gray-700 bg-gray-900/40' : 'border-gray-100 bg-gray-50/70'}`}>
                    <div className="flex items-center justify-between mb-3">
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${badge}`}>{title}</span>
                      <span className={`text-sm font-extrabold ${dark ? 'text-white' : 'text-gray-900'}`}>{levelCounts[key]}</span>
                    </div>
                    {gradeBreakdown[key].length === 0 ? (
                      <p className="text-xs text-gray-400">Sin alumnos registrados</p>
                    ) : (
                      <div className="space-y-1.5">
                        {gradeBreakdown[key].map(([grado, count]) => (
                          <div key={grado} className="flex items-center justify-between text-xs">
                            <span className={dark ? 'text-gray-300' : 'text-gray-600'}>{grado}</span>
                            <span className={`font-bold ${dark ? 'text-white' : 'text-gray-800'}`}>{count}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className={`${cardSurface} rounded-2xl shadow-sm border p-6`}>
              <h3 className={`font-bold text-sm mb-4 ${dark ? 'text-white' : 'text-gray-900'}`}>Historial de pagos recientes</h3>
              {paymentHistory.length === 0 ? (
                <p className="text-center text-sm text-gray-400 py-8">No hay pagos registrados aún</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {paymentHistory.slice(0, 10).map(p => (
                    <div key={p.id} className={`flex items-center justify-between p-3 rounded-xl ${dark ? 'bg-gray-700/50' : 'bg-gray-50'}`}>
                      <div className="min-w-0 pr-2">
                        <p className={`font-semibold text-sm truncate ${dark ? 'text-white' : 'text-gray-900'}`}>{p.studentName}</p>
                        <p className="text-xs text-gray-400 truncate">{fmtDate(p.date)} · Folio #{p.folio}</p>
                      </div>
                      <span className="font-bold text-sm text-[#166534] shrink-0">${p.amount?.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pedidos de Tienda (Uniformes y Libros) */}
            <div className={`${cardSurface} rounded-2xl shadow-sm border p-6`}>
              <div className="flex items-center justify-between gap-2 mb-4">
                <h3 className={`font-bold text-sm flex items-center gap-2 ${dark ? 'text-white' : 'text-gray-900'}`}>
                  <ShoppingBag className="w-4 h-4 text-[#166534]" />
                  Pedidos de Tienda (Uniformes y Libros)
                </h3>
                <span className="text-xs text-gray-400">{storeOrders.length} pedidos</span>
              </div>
              {storeOrders.length === 0 ? (
                <p className="text-center text-sm text-gray-400 py-6">No hay pedidos de tienda registrados aún</p>
              ) : (
                <div className="space-y-3 max-h-80 overflow-y-auto">
                  {storeOrders.slice(0, 30).map(order => {
                    const itemsList = Array.isArray(order.items) ? order.items : []
                    return (
                      <div key={order.id} className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border ${dark ? 'border-gray-700 bg-gray-900/40' : 'border-gray-100 bg-gray-50/70'}`}>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className={`font-semibold text-sm truncate ${dark ? 'text-white' : 'text-gray-900'}`}>{order.studentName}</p>
                            <span className="text-xs font-mono text-gray-400">#{order.id.slice(0, 8).toUpperCase()}</span>
                          </div>
                          <p className="text-xs text-gray-400 mt-0.5 break-words">
                            {itemsList.map(i => `${i.name}${i.selectedSize ? ` (${i.selectedSize})` : ''} ×${i.qty}`).join(', ') || 'Artículos'}
                          </p>
                          <p className="text-[11px] text-gray-400 mt-0.5">{fmtDate(order.date)}</p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-bold text-sm text-[#166534]">${((order.totalCents || 0) / 100).toLocaleString()}</span>
                          <select
                            value={order.status}
                            onChange={e => updateOrderStatus(order.id, e.target.value)}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold outline-none ${inputSurface}`}
                          >
                            <option value="pending">Pendiente</option>
                            <option value="delivered">Entregado</option>
                            <option value="cancelled">Cancelado</option>
                          </select>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ═══ CALENDARIO TAB ═══ */}
        {tab === 'calendario' && (
          <div className={`${cardSurface} rounded-2xl shadow-sm border p-6`}>
            <h3 className={`font-bold text-sm mb-6 ${dark ? 'text-white' : 'text-gray-900'}`}>Próximos vencimientos de colegiatura</h3>
            <div className="space-y-2">
              {calendarStudents.map(s => (
                <div key={s.id} className={`flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 p-3 rounded-xl ${dark ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'} transition-colors`}>
                  <div className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center text-xs font-bold shrink-0 ${s.st.label === 'VENCIDA' ? 'bg-red-100 text-red-700' :
                    s.st.label === 'POR VENCER' ? 'bg-amber-100 text-amber-700' :
                      'bg-green-100 text-green-700'
                    }`}>
                    {s.venc ? (
                      <>
                        <span className="text-[10px] uppercase">{s.venc.toLocaleDateString('es-MX', { month: 'short' })}</span>
                        <span className="text-base leading-none">{s.venc.getDate()}</span>
                      </>
                    ) : (
                      <span className="text-[10px] text-center leading-tight">Sin pago</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`font-semibold text-sm truncate ${dark ? 'text-white' : 'text-gray-900'}`}>{s.nombre} {s.apellido}</p>
                    <p className="text-xs text-gray-400 truncate">{NIVEL_LABELS[s.nivel] || s.nivel} · {s.grado} "{s.grupo}"</p>
                  </div>
                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full ${s.st.color}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${s.st.dot}`} />{s.st.label}
                  </span>
                  <span className={`text-sm font-bold ${dark ? 'text-gray-300' : 'text-gray-700'}`}>
                    ${getCurrentTuition(s.nivel).amount.toLocaleString()}
                  </span>
                  <button onClick={() => sendWhatsApp(s)} title="WhatsApp" className="p-1.5 hover:bg-green-50 text-gray-400 hover:text-green-600 rounded-lg transition-colors">
                    <MessageCircle className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═══ NOTIFICACIONES TAB ═══ */}
        {tab === 'notificaciones' && (
          <div className="space-y-6">
            <div className={`${cardSurface} rounded-2xl shadow-sm border p-6`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className={`font-bold text-sm ${dark ? 'text-white' : 'text-gray-900'}`}>Recordatorios Mensuales de WhatsApp</h3>
                  <p className={`text-xs mt-1 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                    {remindersEnabled
                      ? 'Verificación diaria a las 9:00 AM (CDMX) · Máximo 1 recordatorio mensual por alumno con adeudo'
                      : 'Envíos automáticos pausados temporalmente (ningún mensaje saldrá por Twilio)'}
                  </p>
                </div>
                <button
                  onClick={async () => {
                    if (!remindersEnabled) return
                    setSendingReminders(true)
                    try {
                      const res = await apiFetch('/api/notifications/send-now', { method: 'POST', body: '{}' })
                      const data = await res.json().catch(() => ({}))
                      if (res.ok) {
                        showToast(`Enviados: ${data.sent} | Fallidos: ${data.failed} | Omitidos: ${data.skipped}`)
                        const notifRes = await apiFetch('/api/notifications')
                        if (notifRes.ok) setNotifications(await notifRes.json())
                      } else {
                        showToast(data.error || 'Error al enviar', 'error')
                      }
                    } catch {
                      showToast('Error de conexión', 'error')
                    } finally {
                      setSendingReminders(false)
                    }
                  }}
                  disabled={!remindersEnabled || sendingReminders}
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors"
                >
                  <Send className="w-4 h-4" />
                  {!remindersEnabled ? 'Envíos pausados' : sendingReminders ? 'Enviando...' : 'Enviar recordatorios ahora'}
                </button>
              </div>

              {pendingReminders.length > 0 ? (
                <div className={`rounded-xl p-4 ${dark ? 'bg-amber-900/20 border-amber-800' : 'bg-amber-50 border-amber-200'} border`}>
                  <p className={`text-sm font-semibold ${dark ? 'text-amber-300' : 'text-amber-800'}`}>
                    <AlertTriangle className="w-4 h-4 inline mr-1" />
                    {pendingReminders.length} alumno{pendingReminders.length !== 1 ? 's' : ''} con colegiatura por vencer o vencida
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {pendingReminders.slice(0, 10).map(s => {
                      const st = getTuitionStatus(s.ultimoPago)
                      return (
                        <span key={s.id} className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full ${st.color}`}>
                          {s.nombre} {s.apellido} — {st.label}
                        </span>
                      )
                    })}
                    {pendingReminders.length > 10 && <span className={`text-xs ${dark ? 'text-gray-400' : 'text-gray-500'}`}>+{pendingReminders.length - 10} más</span>}
                  </div>
                </div>
              ) : (
                <div className={`rounded-xl p-4 ${dark ? 'bg-green-900/20 border-green-800' : 'bg-green-50 border-green-200'} border`}>
                  <p className={`text-sm font-semibold ${dark ? 'text-green-300' : 'text-green-800'}`}>
                    <CheckCircle className="w-4 h-4 inline mr-1" />
                    Todas las colegiaturas están al día
                  </p>
                </div>
              )}

              {/* Estado de configuración Railway + Prueba segura */}
              <div className="mt-5 pt-5 border-t border-gray-100/80 dark:border-gray-700 space-y-4">
                <div className="flex flex-wrap gap-2">
                  <span className={`text-xs font-semibold px-3 py-1 rounded-full ${twilioStatus.configured ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                    Twilio: {twilioStatus.configured ? 'Configurado' : 'Sin configurar'}
                  </span>
                  <span className={`text-xs font-semibold px-3 py-1 rounded-full ${twilioStatus.hasTemplate ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                    Plantilla Meta: {twilioStatus.hasTemplate ? 'Configurada' : 'Pendiente (solo Sandbox)'}
                  </span>
                  <span className={`text-xs font-semibold px-3 py-1 rounded-full ${remindersEnabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                    Automático: {remindersEnabled ? 'Activo (9:00 AM CDMX)' : 'Pausado'}
                  </span>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    if (!twilioStatus.configured || sendingTest) return
                    setSendingTest(true)
                    try {
                      const res = await apiFetch('/api/notifications/test', {
                        method: 'POST',
                        body: JSON.stringify({ phone: testPhone }),
                      })
                      const data = await res.json().catch(() => ({}))
                      if (res.ok) {
                        showToast('Mensaje de prueba enviado por WhatsApp')
                        setTestPhone('')
                      } else {
                        showToast(data.error || 'No se pudo enviar la prueba', 'error')
                      }
                    } catch {
                      showToast('Error de conexión', 'error')
                    } finally {
                      setSendingTest(false)
                    }
                  }}
                  className="flex flex-col sm:flex-row sm:items-center gap-2.5"
                >
                  <input
                    type="tel"
                    value={testPhone}
                    onChange={e => setTestPhone(e.target.value)}
                    placeholder="Tu número a 10 dígitos para prueba segura"
                    disabled={!twilioStatus.configured || sendingTest}
                    className={`flex-1 px-3.5 py-2 rounded-xl border text-base sm:text-sm outline-none transition-all disabled:opacity-50 ${inputSurface}`}
                    required
                  />
                  <button
                    type="submit"
                    disabled={!twilioStatus.configured || sendingTest}
                    className="px-4 py-2 rounded-xl bg-[#1e3166] hover:bg-[#162550] disabled:bg-gray-400 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    {sendingTest ? 'Enviando prueba...' : 'Enviar prueba a mi número'}
                  </button>
                </form>
                <p className={`text-[11px] ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                  Prueba segura a un solo número: nunca envía mensajes a padres ni alumnos registrados.
                </p>
              </div>
            </div>

            <div className={`${cardSurface} rounded-2xl shadow-sm border p-6`}>
              <h3 className={`font-bold text-sm mb-4 ${dark ? 'text-white' : 'text-gray-900'}`}>Historial de notificaciones</h3>
              {notifications.length === 0 ? (
                <p className={`text-sm ${dark ? 'text-gray-400' : 'text-gray-500'}`}>No se han enviado notificaciones aún.</p>
              ) : (
                <div className="space-y-2 max-h-[500px] overflow-y-auto">
                  {notifications.map(n => (
                    <div key={n.id} className={`flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 p-3 rounded-xl ${dark ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'} transition-colors`}>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${n.status === 'sent' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                        {n.status === 'sent' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`font-semibold text-sm truncate ${dark ? 'text-white' : 'text-gray-900'}`}>
                          {n.student?.nombre} {n.student?.apellido}
                        </p>
                        <p className={`text-xs truncate ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                          {n.student?.nivel} · {n.student?.grado} · Tel: {n.phone}
                        </p>
                      </div>
                      <span className={`inline-flex items-center text-[10px] font-bold px-2 py-1 rounded-full ${n.type === 'vencida' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                        {n.type === 'vencida' ? 'VENCIDA' : 'POR VENCER'}
                      </span>
                      <span className={`inline-flex items-center text-[10px] font-bold px-2 py-1 rounded-full ${n.status === 'sent' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {n.status === 'sent' ? 'ENVIADO' : 'FALLIDO'}
                      </span>
                      <span className={`text-xs ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                        {new Date(n.createdAt).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ═══ AUDITORÍA TAB ═══ */}
        {tab === 'auditoria' && (
          <div className={`${cardSurface} rounded-2xl shadow-sm border p-6`}>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className={`font-bold text-sm ${dark ? 'text-white' : 'text-gray-900'}`}>Bitácora de Auditoría</h3>
                <p className={`text-xs mt-1 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>Registro de acciones administrativas sensibles (últimos 100 eventos)</p>
              </div>
              <span className="text-xs font-semibold text-gray-400">{auditLogs.length} eventos</span>
            </div>

            {auditLogs.length === 0 ? (
              <p className={`text-sm ${dark ? 'text-gray-400' : 'text-gray-500'}`}>No hay eventos registrados aún.</p>
            ) : (
              <div className="space-y-2 max-h-[550px] overflow-y-auto">
                {auditLogs.map(log => {
                  const meta = AUDIT_ACTION_META[log.action] || { label: log.action, color: 'bg-gray-100 text-gray-700' }
                  return (
                    <div key={log.id} className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl border ${dark ? 'border-gray-700 hover:bg-gray-700/40' : 'border-gray-100 hover:bg-gray-50'} transition-colors`}>
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <span className={`inline-flex items-center text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 ${meta.color}`}>
                          {meta.label}
                        </span>
                        <div className="min-w-0">
                          <p className={`font-semibold text-sm truncate ${dark ? 'text-white' : 'text-gray-900'}`}>
                            {log.target || meta.label}
                          </p>
                          <p className={`text-xs truncate ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                            Por: <strong>{log.actor}</strong>
                            {log.details ? ` · ${log.details}` : ''}
                            {log.ip ? ` · IP: ${log.ip}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs text-gray-400 whitespace-nowrap shrink-0">
                        {new Date(log.createdAt).toLocaleDateString('es-MX', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

      </main>

      {/* Modals */}
      {modalAdd && <StudentModal onSave={addStudent} onClose={() => setModalAdd(false)} />}
      {modalEdit && <StudentModal student={modalEdit} onSave={editStudent} onClose={() => setModalEdit(null)} />}
      {modalDetail && (
        <DetailModal
          student={modalDetail}
          onClose={() => setModalDetail(null)}
          onEdit={() => { setModalEdit(modalDetail); setModalDetail(null) }}
          onPay={() => registerPayment(modalDetail.id)}
          paying={payingId === modalDetail.id}
        />
      )}
      {modalDelete && (
        <DeleteModal
          student={modalDelete}
          onConfirm={() => deleteStudent(modalDelete.id)}
          onClose={() => setModalDelete(null)}
          deleting={deleting}
        />
      )}
      {modalPassword && <ChangePasswordModal onClose={() => setModalPassword(false)} showToast={showToast} />}
      {toast && <Toast message={toast.msg} type={toast.type} />}
    </div>
  )
}
