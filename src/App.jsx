import { Routes, Route, useLocation } from 'react-router-dom'
import { useEffect, useRef, lazy, Suspense } from 'react'
import { hasSessionMarker, logoutSession } from './utils/auth'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import ErrorBoundary from './components/ErrorBoundary'
import Home from './pages/Home'
import NotFound from './pages/NotFound'

// Lazy-load heavy pages to reduce initial bundle size
const About = lazy(() => import('./pages/About'))
const Levels = lazy(() => import('./pages/Levels'))
const Gallery = lazy(() => import('./pages/Gallery'))
const Admissions = lazy(() => import('./pages/Admissions'))
const Payment = lazy(() => import('./pages/Payment'))
const Contact = lazy(() => import('./pages/Contact'))
const Admin = lazy(() => import('./pages/Admin'))
const ParentPortal = lazy(() => import('./pages/ParentPortal'))
const Privacy = lazy(() => import('./pages/Privacy'))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function SessionGuard() {
  const { pathname } = useLocation()
  const prevPathRef = useRef(pathname)

  useEffect(() => {
    const prevPath = prevPathRef.current
    prevPathRef.current = pathname
    if (prevPath === pathname) return

    if (prevPath === '/admin' && pathname !== '/admin' && hasSessionMarker('admin')) {
      logoutSession('admin')
    }

    const parentRoutes = ['/portal', '/pago']
    if (parentRoutes.includes(prevPath) && !parentRoutes.includes(pathname) && hasSessionMarker('parent')) {
      logoutSession('parent')
    }
  }, [pathname])

  return null
}

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 rounded-full border-4 border-gray-200 border-t-[#1e3166] animate-spin" />
        <p className="text-sm text-gray-400 font-medium">Cargando...</p>
      </div>
    </div>
  )
}

export default function App() {
  const location = useLocation()
  const isHiddenNav = location.pathname === '/admin' || location.pathname === '/portal'

  return (
    <ErrorBoundary>
      <ScrollToTop />
      <SessionGuard />
      {!isHiddenNav && <Navbar />}
      <main>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/nosotros" element={<About />} />
            <Route path="/niveles" element={<Levels />} />
            <Route path="/galeria" element={<Gallery />} />
            <Route path="/admisiones" element={<Admissions />} />
            <Route path="/pago" element={<Payment />} />
            <Route path="/contacto" element={<Contact />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/portal" element={<ParentPortal />} />
            <Route path="/privacidad" element={<Privacy />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      {!isHiddenNav && <Footer />}
    </ErrorBoundary>
  )
}

