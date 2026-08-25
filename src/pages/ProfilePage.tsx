import { useEffect, useState } from 'react'
import { supabase } from '../services/supabase'
import { useAuth } from '../contexts/AuthContext'
import { db } from '../db/db'
import type { User } from '@supabase/supabase-js'

function getInitials(email: string): string {
  const name = email.split('@')[0]
  const parts = name.split(/[._-]/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

export function ProfilePage() {
  const { role } = useAuth()
  const [user, setUser] = useState<User | null>(null)
  const [pendingCount, setPendingCount] = useState(0)
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user))
    if (role !== 'admin') {
      db.pendingRecords.where('status').equals('pending').count().then(setPendingCount)
    }
  }, [role])

  async function handleLogout() {
    setLoggingOut(true)
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  if (!user) return (
    <div style={{ padding: '1rem', textAlign: 'center', color: '#9e9e9e', marginTop: '3rem' }}>
      <p>Carregando perfil…</p>
    </div>
  )

  const displayName = user.user_metadata?.name ?? user.email ?? ''
  const initials = getInitials(user.email ?? 'U')

  return (
    <div style={{ paddingBottom: '5rem' }}>
      {/* Header com avatar */}
      <div style={{
        background: 'linear-gradient(135deg, #1565c0 0%, #1976d2 100%)',
        padding: '2rem 1rem 3rem',
        textAlign: 'center',
        color: '#fff',
      }}>
        <div style={{
          width: 80,
          height: 80,
          borderRadius: '50%',
          background: 'rgba(255,255,255,0.2)',
          border: '3px solid rgba(255,255,255,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 0.75rem',
          fontSize: '1.75rem',
          fontWeight: 700,
          letterSpacing: 1,
        }}>
          {initials}
        </div>
        <h2 style={{ color: '#fff', fontSize: '1.1rem' }}>{displayName}</h2>
        <p style={{ opacity: 0.75, fontSize: '0.85rem', marginTop: 4 }}>{user.email}</p>
        <span style={{
          display: 'inline-block',
          marginTop: 8,
          background: role === 'admin' ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.15)',
          color: '#fff',
          fontSize: '0.7rem',
          fontWeight: 700,
          padding: '3px 10px',
          borderRadius: 999,
          letterSpacing: 0.5,
          textTransform: 'uppercase',
        }}>
          {role === 'admin' ? 'Administrador' : 'Técnico'}
        </span>
      </div>

      <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '-1.5rem' }}>
        {/* Card de sincronização — apenas para técnicos */}
        {role !== 'admin' && <div style={{
          background: '#fff',
          borderRadius: 12,
          padding: '1rem',
          boxShadow: '0 2px 8px rgba(0,0,0,0.10)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.875rem',
        }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 10,
            background: pendingCount > 0 ? '#fff3e0' : '#e8f5e9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.25rem',
            flexShrink: 0,
          }}>
            {pendingCount > 0 ? '⏳' : '✅'}
          </div>
          <div>
            <p style={{ fontWeight: 600, fontSize: '0.9rem', color: '#212121' }}>Sincronização</p>
            <p style={{ fontSize: '0.8rem', color: '#757575', marginTop: 2 }}>
              {pendingCount > 0
                ? `${pendingCount} registro${pendingCount > 1 ? 's' : ''} aguardando envio`
                : 'Todos os registros sincronizados'}
            </p>
          </div>
          {pendingCount > 0 && (
            <span style={{
              marginLeft: 'auto',
              background: '#ff6f00',
              color: '#fff',
              borderRadius: 999,
              fontSize: '0.75rem',
              fontWeight: 700,
              padding: '2px 10px',
            }}>
              {pendingCount}
            </span>
          )}
        </div>}

        {/* Card de info do usuário */}
        <div style={{
          background: '#fff',
          borderRadius: 12,
          padding: '0 1rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
        }}>
          {[
            { label: 'E-mail', value: user.email ?? '—' },
            { label: 'Perfil', value: role === 'admin' ? 'Administrador' : 'Técnico' },
            { label: 'ID do usuário', value: user.id.slice(0, 8) + '…' },
            { label: 'Último acesso', value: user.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString('pt-BR') : '—' },
          ].map(({ label, value }, i, arr) => (
            <div key={label} style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '0.75rem 0',
              borderBottom: i < arr.length - 1 ? '1px solid #f0f0f0' : 'none',
            }}>
              <span style={{ fontSize: '0.85rem', color: '#757575', fontWeight: 500 }}>{label}</span>
              <span style={{ fontSize: '0.85rem', color: '#212121', fontWeight: 600, textAlign: 'right', maxWidth: '60%', wordBreak: 'break-all' }}>
                {value}
              </span>
            </div>
          ))}
        </div>

        {/* Botão de logout */}
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          style={{
            background: loggingOut ? '#ef9a9a' : '#c62828',
            color: '#fff',
            borderRadius: 12,
            padding: '0.875rem',
            fontSize: '0.95rem',
            fontWeight: 600,
            width: '100%',
            marginTop: '0.5rem',
          }}
        >
          {loggingOut ? 'Saindo…' : 'Sair da conta'}
        </button>
      </div>
    </div>
  )
}
