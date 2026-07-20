import { Routes, Route, useLocation } from 'react-router-dom'
import { useEffect, lazy, Suspense } from 'react'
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

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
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

  // Security feature: Clear session tokens if the user navigates away from protected areas
  useEffect(() => {
    if (location.pathname !== '/admin') {
      sessionStorage.removeItem('iea_auth')
    }
    if (location.pathname !== '/portal') {
      sessionStorage.removeItem('iea_parent_auth')
    }
  }, [location.pathname])

  return (
    <ErrorBoundary>
      <ScrollToTop />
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
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      {!isHiddenNav && <Footer />}
    </ErrorBoundary>
  )
}

