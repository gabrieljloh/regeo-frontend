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
import { useSync } from './hooks/useSync'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import styles from './App.module.css'

function LoadingScreen() {
  return (
    <div role="status" aria-live="polite" style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100vh',
      background: 'linear-gradient(160deg, #e3f2fd 0%, #bbdefb 100%)',
      gap: '1rem',
    }}>
      <img
        src="/regeo-logo-login.svg"
        alt="ReGeo"
        style={{ width: '100%', maxWidth: 280, height: 'auto' }}
      />
      <span style={{ fontSize: '0.8rem', color: 'rgba(1,87,155,0.6)' }}>Carregando…</span>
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
        <div style={{
          position: 'absolute',
          inset: 0,
          visibility: isMapRoute ? 'visible' : 'hidden',
          pointerEvents: isMapRoute ? 'auto' : 'none',
        }}>
          <MapPage />
        </div>

        {/* Outras rotas renderizam sobre o mapa com fundo opaco */}
        {!isMapRoute && (
          <div style={{ position: 'absolute', inset: 0, background: '#fff', overflowY: 'auto' }}>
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
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<RedirectIfAuth><LoginPage /></RedirectIfAuth>} />
          <Route path="/*" element={<RequireAuth><AppLayout /></RequireAuth>} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
