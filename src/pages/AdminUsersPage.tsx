import { useEffect, useState } from 'react'
import { api } from '../services/api'
import type { UserRole } from '../types'

interface UserEntry {
  id: string
  email: string
  role: string
  createdAt: string
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador',
  technician: 'Técnico',
}

const ROLE_STYLE: Record<string, { bg: string; text: string }> = {
  admin:      { bg: '#e8eaf6', text: '#283593' },
  technician: { bg: '#e8f5e9', text: '#1b5e20' },
}

export function AdminUsersPage() {
  const [users, setUsers] = useState<UserEntry[]>([])
  const [loadingUsers, setLoadingUsers] = useState(true)
  const [showForm, setShowForm] = useState(false)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<UserRole>('technician')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [formSuccess, setFormSuccess] = useState(false)

  function loadUsers() {
    setLoadingUsers(true)
    api.listUsers()
      .then(setUsers)
      .catch(() => {})
      .finally(() => setLoadingUsers(false))
  }

  useEffect(() => { loadUsers() }, [])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setFormError(null)
    setFormSuccess(false)
    try {
      await api.createUser({ email, password, role })
      setFormSuccess(true)
      setEmail('')
      setPassword('')
      setRole('technician')
      setShowForm(false)
      loadUsers()
    } catch {
      setFormError('Erro ao criar usuário. Verifique os dados e tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa', paddingBottom: '5rem' }}>
      {/* Cabeçalho azul */}
      <div style={{ background: '#1976d2', padding: '1rem 1rem 1.5rem', color: '#fff', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ color: '#fff', fontSize: '1.2rem', margin: 0 }}>Usuários</h2>
          <p style={{ opacity: 0.85, fontSize: '0.8rem', marginTop: 4 }}>Gerenciamento de acesso</p>
        </div>
        <button
          onClick={() => { setShowForm((v) => !v); setFormError(null); setFormSuccess(false) }}
          style={{
            background: 'rgba(255,255,255,0.2)',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.4)',
            borderRadius: 8,
            padding: '0.4rem 0.875rem',
            fontWeight: 600,
            fontSize: '0.82rem',
            cursor: 'pointer',
          }}
        >
          {showForm ? 'Cancelar' : '+ Novo usuário'}
        </button>
      </div>

      <div style={{ padding: '1rem', maxWidth: 600, margin: '0 auto' }}>

      {formSuccess && (
        <div style={{
          background: '#e8f5e9',
          color: '#1b5e20',
          borderRadius: 8,
          padding: '0.75rem 1rem',
          marginBottom: '1rem',
          fontSize: '0.875rem',
          fontWeight: 500,
        }}>
          Usuário criado com sucesso.
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} style={{
          background: '#fff',
          borderRadius: 12,
          padding: '1rem',
          boxShadow: '0 1px 4px rgba(0,0,0,0.1)',
          marginBottom: '1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.875rem',
        }}>
          <h3 style={{ margin: 0, fontSize: '1rem', color: '#212121' }}>Novo usuário</h3>

          {formError && (
            <p role="alert" style={{ color: '#c62828', fontSize: '0.8rem', margin: 0 }}>{formError}</p>
          )}

          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.875rem', fontWeight: 500 }}>
            E-mail
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="tecnico@empresa.com"
              style={{ padding: '0.5rem', borderRadius: 6, border: '1px solid #e0e0e0', fontSize: '0.9rem' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.875rem', fontWeight: 500 }}>
            Senha provisória
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              placeholder="Mínimo 8 caracteres"
              style={{ padding: '0.5rem', borderRadius: 6, border: '1px solid #e0e0e0', fontSize: '0.9rem' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.875rem', fontWeight: 500 }}>
            Perfil
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              style={{ padding: '0.5rem', borderRadius: 6, border: '1px solid #e0e0e0', fontSize: '0.9rem' }}
            >
              <option value="technician">Técnico</option>
              <option value="admin">Administrador</option>
            </select>
          </label>

          <button
            type="submit"
            disabled={submitting}
            style={{
              background: submitting ? '#90caf9' : '#1565c0',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              padding: '0.625rem',
              fontWeight: 600,
              fontSize: '0.9rem',
              cursor: submitting ? 'not-allowed' : 'pointer',
            }}
          >
            {submitting ? 'Criando…' : 'Criar usuário'}
          </button>
        </form>
      )}

      {loadingUsers ? (
        <p style={{ color: '#9e9e9e', textAlign: 'center', padding: '2rem' }}>Carregando…</p>
      ) : users.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#9e9e9e' }}>
          <p style={{ fontWeight: 500 }}>Nenhum usuário cadastrado</p>
        </div>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {users.map((u) => {
            const roleStyle = ROLE_STYLE[u.role] ?? { bg: '#f5f5f5', text: '#616161' }
            return (
              <li key={u.id} style={{
                background: '#fff',
                borderRadius: 12,
                padding: '0.875rem 1rem',
                boxShadow: '0 1px 3px rgba(0,0,0,0.07)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.875rem',
              }}>
                <div style={{
                  width: 38,
                  height: 38,
                  borderRadius: '50%',
                  background: '#e3f2fd',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  color: '#1565c0',
                  flexShrink: 0,
                }}>
                  {(u.email[0] ?? '?').toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontWeight: 600, fontSize: '0.9rem', color: '#212121', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {u.email}
                  </p>
                  <p style={{ fontSize: '0.75rem', color: '#9e9e9e', marginTop: 2 }}>
                    Desde {new Date(u.createdAt).toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <span style={{
                  background: roleStyle.bg,
                  color: roleStyle.text,
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: 999,
                  whiteSpace: 'nowrap',
                }}>
                  {ROLE_LABELS[u.role] ?? u.role}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      </div>
    </div>
  )
}
