import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { BottomNav } from './components/navigation/BottomNav'
import { MapPage } from './pages/MapPage'
import { AddRecordPage } from './pages/AddRecordPage'
import { RecordListPage } from './pages/RecordListPage'
import { RecordDetailPage } from './pages/RecordDetailPage'
import { EditRecordPage } from './pages/EditRecordPage'
import { ProfilePage } from './pages/ProfilePage'
import { ReportsPage } from './pages/ReportsPage'
import { AdminUsersPage } from './pages/AdminUsersPage'
import { LoginPage } from './pages/LoginPage'
import { SignupPage } from './pages/SignupPage'
import { useSync } from './hooks/useSync'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { Toaster } from './components/ui/sonner'
import { WhatsNewDialog } from './components/WhatsNewDialog'
import styles from './App.module.css'

function LoadingScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-dvh flex-col items-center justify-center gap-4 bg-[linear-gradient(160deg,#e3f2fd_0%,#bbdefb_100%)]"
    >
      <img src="/regeo-logo-login.svg" alt="ReGeo" className="h-auto w-full max-w-[280px]" />
      <span className="text-sm text-[rgba(1,87,155,0.6)]">Carregando…</span>
    </div>
  )
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (!session) return <Navigate to="/login" replace />
  return <>{children}</>
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { role, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (role !== 'admin') return <Navigate to="/" replace />
  return <>{children}</>
}

function RedirectIfAuth({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (session) return <Navigate to="/" replace />
  return <>{children}</>
}

function AppLayout() {
  useSync()
  const location = useLocation()
  const isMapRoute = location.pathname === '/'

  return (
    <div className={styles.layout}>
      <main className={styles.main}>
        {/* MapPage fica sempre montado; estado e mapa persistem entre navegações */}
        <div className={`absolute inset-0 ${isMapRoute ? '' : 'hidden'}`}>
          <MapPage />
        </div>

        {/* Outras rotas renderizam sobre o mapa com fundo opaco */}
        {!isMapRoute && (
          <div className="absolute inset-0 overflow-y-auto bg-white">
            <Routes>
              <Route path="/add" element={<AddRecordPage />} />
              <Route path="/list" element={<RecordListPage />} />
              <Route path="/records/:id" element={<RecordDetailPage />} />
              <Route path="/records/:id/edit" element={<EditRecordPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/admin/users" element={<RequireAdmin><AdminUsersPage /></RequireAdmin>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        )}
      </main>
      <BottomNav />
      {/* Pop-up de novidades: aparece uma vez após a atualização de versão. */}
      <WhatsNewDialog />
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<RedirectIfAuth><LoginPage /></RedirectIfAuth>} />
          <Route path="/signup" element={<RedirectIfAuth><SignupPage /></RedirectIfAuth>} />
          <Route path="/*" element={<RequireAuth><AppLayout /></RequireAuth>} />
        </Routes>
      </AuthProvider>
      {/* Toasts globais (ex.: aviso de nova versão do PWA). top-center para não
          colidir com a barra de navegação inferior. */}
      <Toaster position="top-center" />
    </BrowserRouter>
  )
}

export default App
