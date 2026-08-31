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
      background: '#f0f4f8',
      gap: '0.875rem',
    }}>
      <div style={{
        width: 56,
        height: 56,
        background: '#1565c0',
        borderRadius: 16,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '1.75rem',
        boxShadow: '0 4px 16px rgba(21,101,192,0.3)',
      }}>
        💧
      </div>
      <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1565c0', letterSpacing: -0.5 }}>
        ReGeo
      </span>
      <span style={{ fontSize: '0.8rem', color: '#78909c' }}>Carregando…</span>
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
