import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { BottomNav } from './components/navigation/BottomNav'
import { MapPage } from './pages/MapPage'
import { AddRecordPage } from './pages/AddRecordPage'
import { RecordListPage } from './pages/RecordListPage'
import { RecordDetailPage } from './pages/RecordDetailPage'
import { ProfilePage } from './pages/ProfilePage'
import { ReportsPage } from './pages/ReportsPage'
import { AdminUsersPage } from './pages/AdminUsersPage'
import { LoginPage } from './pages/LoginPage'
import { useSync } from './hooks/useSync'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import styles from './App.module.css'

function LoadingScreen() {
  return (
    <div role="status" aria-live="polite" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
      Carregando…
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
  return (
    <div className={styles.layout}>
      <main className={styles.main}>
        <Routes>
          <Route path="/" element={<MapPage />} />
          <Route path="/add" element={<AddRecordPage />} />
          <Route path="/list" element={<RecordListPage />} />
          <Route path="/records/:id" element={<RecordDetailPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/admin/users" element={<RequireAdmin><AdminUsersPage /></RequireAdmin>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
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
