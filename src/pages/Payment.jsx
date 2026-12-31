import { useState, useEffect, useRef } from 'react'
import SEO from '../components/SEO'
import { useLocation } from 'react-router-dom'
import {
  CreditCard, Lock, CheckCircle, Shield, AlertCircle,
  ArrowLeft, ShieldCheck, Calendar, Send
} from 'lucide-react'
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js'
import { apiFetch, markSessionActive, shouldRestoreSession, clearLocalSession, logoutSession } from '../utils/auth'
import { stripePromise } from '../lib/stripe'
import { getTuitionStatus, fmtDate, getNextDueDate, fmtDateObj, localISODate } from '../utils/helpers'
import { getCurrentTuition } from '../utils/constants'

/* ─── Stripe Checkout Form ──────────────────────────── */
function CheckoutForm({ selected, tuition, onSuccess, onBack }) {
  const stripe = useStripe()
  const elements = useElements()
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState(null)
  const [elementReady, setElementReady] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!stripe || !elements || !elementReady) return
    setProcessing(true)
    setError(null)

    const { error: submitError } = await elements.submit()
    if (submitError) {
      setError(submitError.message)
      setProcessing(false)
      return
    }

    const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/pago?success=true`,
      },
      redirect: 'if_required',
    })

    if (confirmError) {
      setError(confirmError.message)
      setProcessing(false)
      return
    }

    if (paymentIntent && paymentIntent.status === 'succeeded') {
      let realFolio = 'PENDIENTE'
      let nextUltimoPago = localISODate()
      try {
        const res = await apiFetch('/api/payments/record', {
          method: 'POST',
          body: JSON.stringify({
            studentId: selected.id,
            stripePaymentId: paymentIntent.id,
          }),
        })
        if (res.ok) {
          const data = await res.json()
          if (data.folio) realFolio = data.folio
          if (data.ultimoPago) nextUltimoPago = data.ultimoPago
        }
      } catch {
        // Payment succeeded in Stripe, webhook will handle if this fails
      }
      onSuccess(paymentIntent.id, realFolio, nextUltimoPago)
    } else {
      setError('El pago no pudo completarse. Intenta de nuevo.')
      setProcessing(false)
    }
  }

  return (
    <div className="relative">
      {processing && (
        <div className="absolute inset-0 z-10 bg-white/95 backdrop-blur-sm flex flex-col items-center justify-center rounded-xl py-16">
          <div className="w-16 h-16 mx-auto mb-6 rounded-full flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #1e3166, #166534)' }}>
            <svg className="w-8 h-8 animate-spin text-white" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
              <path d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" fill="currentColor" className="opacity-75" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Procesando tu pago...</h3>
          <p className="text-sm text-gray-400">No cierres esta ventana. Esto tomará unos segundos.</p>
          <div className="w-48 h-1.5 bg-gray-100 rounded-full mx-auto mt-6 overflow-hidden">
            <div className="h-full rounded-full animate-pulse" style={{ background: 'linear-gradient(90deg, #1e3166, #166534)', width: '70%' }} />
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className={`space-y-5 ${processing ? 'invisible' : ''}`}>
        <PaymentElement
          onReady={() => setElementReady(true)}
          options={{ layout: 'tabs' }}
        />

        {error && (
          <div className="flex items-center gap-2 p-3.5 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        <button type="submit" disabled={!stripe || !elements || !elementReady || processing}
          className="w-full py-4 rounded-xl text-white font-bold text-base shadow-lg hover:shadow-xl transform hover:scale-[1.01] active:scale-[0.99] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ background: 'linear-gradient(135deg, #166534 0%, #22a84a 100%)' }}>
          <Lock className="w-5 h-5" />
          Pagar {tuition?.display}
        </button>

        <button type="button" onClick={onBack}
          className="w-full py-2.5 text-sm text-gray-400 hover:text-[#1e3166] font-medium transition-colors">
          Volver al resumen
        </button>

        <div className="flex items-center justify-center gap-4 text-xs text-gray-300 pt-1">
          <span className="flex items-center gap-1"><Shield className="w-3 h-3" /> Pago seguro con Stripe</span>
          <span>•</span>
          <span className="flex items-center gap-1"><Lock className="w-3 h-3" /> Cifrado PCI DSS</span>
        </div>
      </form>
    </div>
  )
}

/* ─── Main Component ────────────────────────────────── */
export default function Payment() {
  // Steps: 1=identify by CURP, 2=adeudo, 3=payment form, 4=success
  const [step, setStep] = useState(1)
  const [selected, setSelected] = useState(null)
  const [curpInput, setCurpInput] = useState('')
  const [curpError, setCurpError] = useState('')
  const [identifying, setIdentifying] = useState(false)
  const [clientSecret, setClientSecret] = useState(null)
  const [folio, setFolio] = useState('')
  const [paymentError, setPaymentError] = useState('')
  const [isStartingPayment, setIsStartingPayment] = useState(false)
  const idempotencyKeyRef = useRef(crypto.randomUUID())
  const location = useLocation()

  // Restore from Portal navigation or active session (reload / Stripe return only)
  useEffect(() => {
    if (location.state?.fromPortal && location.state?.student) {
      markSessionActive('parent')
      setSelected(location.state.student)
      setStep(2)
      return
    }
    let active = true
    if (!shouldRestoreSession('parent')) {
      logoutSession('parent')
      return () => { active = false }
    }
    apiFetch('/api/auth/parent/me')
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (!active) return
        if (data?.student) {
          markSessionActive('parent')
          setSelected(data.student)
          setStep(2)
        } else {
          clearLocalSession('parent')
        }
      })
      .catch(() => {
        if (active) clearLocalSession('parent')
      })
    return () => { active = false }
  }, [location.state])

  useEffect(() => {
    const onPageShow = (e) => {
      if (!e.persisted) return
      logoutSession('parent')
      idempotencyKeyRef.current = crypto.randomUUID()
      setStep(1)
      setSelected(null)
      setClientSecret(null)
      setPaymentError('')
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

  const identifyByCurp = async (e) => {
    e.preventDefault()
    if (identifying) return
    setIdentifying(true)
    setCurpError('')
    try {
      const res = await apiFetch('/api/auth/parent/login', {
        method: 'POST',
        body: JSON.stringify({ curp: curpInput }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.student) {
        markSessionActive('parent')
        idempotencyKeyRef.current = crypto.randomUUID()
        setSelected(data.student)
        setStep(2)
        setCurpError('')
      } else {
        setCurpError(data.error || 'No se encontró un alumno con ese CURP. Verifícalo e intenta de nuevo.')
      }
    } catch {
      setCurpError('Error de conexión. Intenta de nuevo.')
    } finally {
      setIdentifying(false)
    }
  }

  const startPayment = async () => {
    if (isStartingPayment) return
    setIsStartingPayment(true)
    setPaymentError('')
    try {
      const res = await apiFetch('/api/create-payment-intent', {
        method: 'POST',
        body: JSON.stringify({
          studentId: selected.id,
          idempotencyKey: idempotencyKeyRef.current,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Error creando intención de pago')
      }
      const { clientSecret: cs } = await res.json()
      setClientSecret(cs)
      setStep(3)
    } catch (err) {
      setPaymentError(err.message || 'Error al preparar el pago. Verifica tu conexión e intenta de nuevo.')
    } finally {
      setIsStartingPayment(false)
    }
  }

  const handlePaymentSuccess = (_stripePaymentId, realFolio, nextUltimoPago) => {
    idempotencyKeyRef.current = crypto.randomUUID()
    setSelected(prev => ({ ...prev, ultimoPago: nextUltimoPago || localISODate() }))
    setFolio(realFolio || 'PENDIENTE')
    setClientSecret(null)
    setStep(4)
  }

  const reset = async () => {
    await logoutSession('parent')
    idempotencyKeyRef.current = crypto.randomUUID()
    setStep(1)
    setSelected(null)
    setCurpInput('')
    setCurpError('')
    setClientSecret(null)
    setPaymentError('')
  }

  const status = selected ? getTuitionStatus(selected.ultimoPago) : null
  const tuition = selected ? getCurrentTuition(selected.nivel) : null
  const nextDue = selected ? getNextDueDate(selected.ultimoPago) : null

  const visibleSteps = [
    { n: 1, label: 'Identificar' },
    { n: 2, label: 'Adeudo' },
    { n: 3, label: 'Pagar' },
    { n: 4, label: 'Listo' },
  ]

  return (
    <div className="pt-16 md:pt-20 bg-gradient-to-br from-gray-50 via-white to-gray-100 min-h-screen">
      <SEO
        title="Pagar Colegiatura — Instituto Educativo Alegría"
        description="Realiza el pago de colegiatura en línea de forma rápida y segura. Plataforma oficial del Instituto Educativo Alegría."
      />

      {/* Hero Header */}
      <section className="relative py-14 overflow-hidden" style={{ background: 'linear-gradient(135deg, #0e1630 0%, #1e3166 55%, #0b2614 100%)' }}>
        <div className="absolute left-0 top-0 h-full w-1.5 bg-[#166534]" />
        <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: 'radial-gradient(circle, #ffffff 1.5px, transparent 1.5px)', backgroundSize: '28px 28px' }} />
        <div className="relative max-w-3xl mx-auto px-4 text-center">
          <div className="w-16 h-16 bg-[#166534] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <CreditCard className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white mb-3">Pago de Colegiatura en Línea</h1>
          <div className="w-16 h-1 bg-[#166534] rounded-full mx-auto mb-3" />
          <p className="text-blue-100/80 text-lg">
            Ingresa el CURP del alumno para consultar su estado de cuenta y realizar el pago de forma segura.
          </p>
        </div>
      </section>

      {/* Steps indicator */}
      <div className="bg-white border-b border-gray-100 shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-center justify-center gap-2 sm:gap-3">
            {visibleSteps.map(({ n, label }, i, arr) => (
              <div key={n} className="flex items-center gap-2 sm:gap-3">
                <div className={`flex items-center gap-1.5 ${step >= n ? 'text-[#1e3166]' : 'text-gray-300'}`}>
                  <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm transition-all duration-300 ${step > n ? 'bg-[#166534] text-white shadow-md' :
                    step === n ? 'bg-[#1e3166] text-white shadow-md' :
                      'bg-gray-100 text-gray-400'
                    }`}>
                    {step > n ? '✓' : i + 1}
                  </div>
                  <span className="hidden sm:block text-xs font-medium">{label}</span>
                </div>
                {i < arr.length - 1 && <div className={`w-6 sm:w-10 h-0.5 rounded-full transition-all ${step > n ? 'bg-[#166534]' : 'bg-gray-200'}`} />}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

        {/* ═══ Step 1: Identify by CURP ═══ */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#1e3166] to-[#2d4a9e] flex items-center justify-center shadow-md">
                  <ShieldCheck className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Identificación del alumno</h2>
                  <p className="text-sm text-gray-400">Ingresa el CURP completo de tu hijo(a) para acceder</p>
                </div>
              </div>

              <form onSubmit={identifyByCurp} className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">CURP del alumno</label>
                  <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300 group-focus-within:text-[#1e3166] transition-colors" />
                    <input
                      type="text"
                      value={curpInput}
                      onChange={e => { setCurpInput(e.target.value.toUpperCase()); setCurpError('') }}
                      placeholder="Ingresa los 18 caracteres del CURP"
                      maxLength={18}
                      className="w-full pl-12 pr-4 py-4 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-[#1e3166] focus:bg-white text-base font-mono font-medium text-gray-800 outline-none transition-all placeholder:text-gray-300 placeholder:font-sans tracking-wider"
                      required
                    />
                  </div>
                  <p className="text-xs text-gray-400 mt-2">El CURP fue proporcionado al momento de la inscripción</p>
                </div>

                {curpError && (
                  <div className="flex items-center gap-2 p-3.5 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600">
                    <AlertCircle className="w-4 h-4 shrink-0" /> {curpError}
                  </div>
                )}

                <button type="submit" disabled={identifying}
                  className="w-full py-3.5 rounded-xl text-white font-bold text-sm shadow-lg hover:shadow-xl transform hover:scale-[1.01] active:scale-[0.99] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #1e3166 0%, #166534 100%)' }}>
                  <ShieldCheck className="w-4 h-4" />
                  {identifying ? 'Verificando...' : 'Consultar colegiatura'}
                </button>
              </form>

              <div className="mt-6 flex items-start gap-3 p-4 bg-blue-50/50 rounded-xl border border-blue-100/50">
                <Shield className="w-4 h-4 text-[#1e3166] mt-0.5 shrink-0" />
                <p className="text-xs text-gray-500">
                  Para proteger la privacidad de nuestros estudiantes, no mostramos listados públicos de alumnos.
                  Solo quien cuente con el <strong>CURP</strong> puede consultar y pagar.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ═══ Step 2: Adeudo / Balance ═══ */}
        {step === 2 && selected && (
          <div className="space-y-6">
            <button onClick={reset} className="flex items-center gap-2 text-sm text-gray-400 hover:text-[#1e3166] transition-colors font-medium">
              <ArrowLeft className="w-4 h-4" /> Cambiar de alumno
            </button>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-6 pb-4" style={{ background: 'linear-gradient(135deg, #1e3166 0%, #243d80 60%, #1a5a2f 100%)' }}>
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-sm flex items-center justify-center text-white font-bold text-lg border border-white/20">
                    {selected.nombre[0]}{selected.apellido[0]}
                  </div>
                  <div>
                    <h2 className="text-xl font-extrabold text-white">{selected.nombre} {selected.apellido}</h2>
                    <p className="text-blue-200/70 text-sm font-medium">{getCurrentTuition(selected.nivel).label} · {selected.grado} "{selected.grupo}"</p>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-5">
                <div className={`rounded-xl p-5 flex items-center gap-4 ${status.label === 'VIGENTE' ? 'bg-green-50 border border-green-100' :
                  status.label === 'POR VENCER' ? 'bg-amber-50 border border-amber-100' :
                    'bg-red-50 border border-red-100'
                  }`}>
                  <span className={`w-4 h-4 rounded-full ${status.dot} shrink-0`} />
                  <div className="flex-1">
                    <p className="font-bold text-base">
                      {status.label === 'VIGENTE' && 'Colegiatura al corriente'}
                      {status.label === 'POR VENCER' && 'Colegiatura por vencer'}
                      {status.label === 'VENCIDA' && 'Colegiatura vencida'}
                    </p>
                    <p className="text-sm opacity-70">Último pago registrado: {fmtDate(selected.ultimoPago)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-gray-50 rounded-xl">
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Colegiatura mensual</p>
                    <p className="text-sm font-bold text-[#1e3166] mt-0.5">{tuition?.display}</p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-xl">
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Próximo vencimiento</p>
                    <p className="text-sm font-medium text-gray-800 mt-0.5">
                      {nextDue ? fmtDateObj(nextDue) : '—'}
                    </p>
                  </div>
                </div>

                {paymentError && (
                  <div className="flex items-center gap-2 p-3.5 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600">
                    <AlertCircle className="w-4 h-4 shrink-0" /> {paymentError}
                  </div>
                )}

                {status.label !== 'VIGENTE' ? (
                  <button onClick={startPayment}
                    disabled={isStartingPayment}
                    className="w-full py-4 rounded-xl text-white font-bold text-base shadow-lg hover:shadow-xl transform hover:scale-[1.01] active:scale-[0.99] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{ background: 'linear-gradient(135deg, #166534 0%, #22a84a 100%)' }}>
                    {isStartingPayment ? (
                      <span className="flex items-center gap-2">
                        <svg className="w-5 h-5 animate-spin text-white" viewBox="0 0 24 24" fill="none">
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
                          <path d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" fill="currentColor" className="opacity-75" />
                        </svg>
                        Procesando...
                      </span>
                    ) : (
                      <>
                        <CreditCard className="w-5 h-5" />
                        Pagar colegiatura — {tuition?.display}
                      </>
                    )}
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div className="text-center p-4 bg-green-50 rounded-xl border border-green-100">
                      <p className="text-green-700 font-semibold text-sm">La colegiatura está al corriente. No hay adeudo pendiente.</p>
                    </div>
                    <button onClick={startPayment}
                      disabled={isStartingPayment}
                      className="w-full py-3 rounded-xl border-2 border-gray-200 text-gray-600 font-semibold text-sm hover:border-[#1e3166] hover:text-[#1e3166] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                      <Calendar className="w-4 h-4" />
                      {isStartingPayment ? 'Procesando...' : 'Adelantar próximo mes'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ═══ Step 3: Stripe Payment Form ═══ */}
        {step === 3 && selected && clientSecret && stripePromise && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              <div className="lg:col-span-2">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sticky top-28">
                  <h3 className="font-bold text-gray-900 mb-4 text-sm uppercase tracking-wider">Resumen</h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Alumno</span>
                      <span className="font-semibold text-gray-800">{selected.nombre} {selected.apellido}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Nivel</span>
                      <span className="font-medium text-gray-800">{getCurrentTuition(selected.nivel).label}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Grado</span>
                      <span className="font-medium text-gray-800">{selected.grado} "{selected.grupo}"</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Concepto</span>
                      <span className="font-medium text-gray-800">Colegiatura mensual</span>
                    </div>
                    <hr className="border-gray-100" />
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-gray-900">Total a pagar</span>
                      <span className="text-2xl font-extrabold text-[#166534]">{tuition?.display}</span>
                    </div>
                    {tuition?.isLate && (
                      <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700">
                        <strong>Nota:</strong> Se ha aplicado un recargo por pago extemporáneo (después del día 10).
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-3">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1e3166] to-[#166534] flex items-center justify-center shadow-md">
                      <CreditCard className="w-5 h-5 text-white" />
                    </div>
                    <h2 className="text-lg font-bold text-gray-900">Datos de pago</h2>
                  </div>

                  <Elements stripe={stripePromise} options={{
                    clientSecret,
                    appearance: {
                      theme: 'stripe',
                      variables: {
                        colorPrimary: '#1e3166',
                        borderRadius: '12px',
                        fontFamily: 'Inter, system-ui, sans-serif',
                      },
                    },
                  }}>
                    <CheckoutForm
                      selected={selected}
                      tuition={tuition}
                      onSuccess={handlePaymentSuccess}
                      onBack={() => { setStep(2); setClientSecret(null) }}
                    />
                  </Elements>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ═══ Step 4: Success ═══ */}
        {step === 4 && selected && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-10 sm:p-12 text-center">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg"
              style={{ background: 'linear-gradient(135deg, #166534 0%, #22a84a 100%)', animation: 'popIn 0.5s ease-out' }}>
              <CheckCircle className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-3xl font-extrabold text-gray-900 mb-2">¡Pago exitoso!</h2>
            <p className="text-gray-400 mb-4 max-w-sm mx-auto">
              La colegiatura de <strong className="text-gray-700">{selected.nombre} {selected.apellido}</strong> ha sido registrada correctamente.
            </p>
            <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-100 text-blue-700 text-sm font-medium px-4 py-2 rounded-full mb-8"
              style={{ animation: 'slideInRight 0.5s ease-out 0.5s both' }}>
              <Send className="w-3.5 h-3.5" />
              Recibo enviado por Stripe a tu correo
            </div>

            <div className="bg-gradient-to-br from-gray-50 to-white rounded-2xl p-6 max-w-sm mx-auto mb-8 text-left space-y-3 border border-gray-100">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Alumno</span>
                <span className="font-semibold text-gray-800">{selected.nombre} {selected.apellido}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Nivel / Grado</span>
                <span className="font-medium text-gray-800">{getCurrentTuition(selected.nivel).label} · {selected.grado}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Monto pagado</span>
                <span className="font-bold text-[#166534]">{tuition?.display}</span>
              </div>
              <hr className="border-gray-100" />
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Folio</span>
                <span className="font-mono text-xs text-[#1e3166] font-bold bg-blue-50 px-2 py-0.5 rounded">#{folio}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Fecha</span>
                <span className="font-medium text-gray-800">{fmtDate(localISODate())}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Estado</span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                  VIGENTE
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 justify-center">
              <button onClick={() => window.print()}
                className="px-6 py-2.5 rounded-xl border-2 border-gray-200 text-gray-600 font-semibold text-sm hover:border-[#1e3166] hover:text-[#1e3166] transition-all">
                Imprimir comprobante
              </button>
              <button onClick={reset}
                className="px-6 py-2.5 rounded-xl text-white font-bold text-sm shadow-lg hover:shadow-xl transition-all"
                style={{ background: 'linear-gradient(135deg, #1e3166 0%, #166534 100%)' }}>
                Realizar otro pago
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
