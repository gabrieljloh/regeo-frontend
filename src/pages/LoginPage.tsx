import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../services/supabase'

function translateError(msg: string): string {
  if (msg.toLowerCase().includes('invalid login credentials')) return 'E-mail ou senha incorretos.'
  if (msg.toLowerCase().includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar.'
  if (msg.toLowerCase().includes('too many requests')) return 'Muitas tentativas. Aguarde alguns minutos.'
  return 'Erro ao entrar. Tente novamente.'
}

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) setError(translateError(error.message))
    else navigate('/')
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1.5rem 1rem',
      background: '#f0f4f8',
    }}>
      {/* Identidade do app */}
      <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
        <div style={{
          width: 64,
          height: 64,
          background: '#1565c0',
          borderRadius: 18,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '2rem',
          margin: '0 auto 0.875rem',
          boxShadow: '0 4px 16px rgba(21,101,192,0.3)',
        }}>
          💧
        </div>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1565c0', letterSpacing: -0.5, margin: 0 }}>
          ReGeo
        </h1>
        <p style={{ color: '#78909c', fontSize: '0.8rem', marginTop: 4 }}>
          Registros de rede de água
        </p>
      </div>

      {/* Formulário */}
      <form
        onSubmit={handleLogin}
        style={{
          width: '100%',
          maxWidth: 360,
          background: '#fff',
          borderRadius: 20,
          padding: '1.5rem',
          boxShadow: '0 2px 16px rgba(0,0,0,0.08)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}
      >
        <p style={{ fontWeight: 700, fontSize: '1rem', color: '#212121', margin: 0 }}>Entrar</p>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.875rem' }}>
          E-mail
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            spellCheck={false}
            placeholder="seu@email.com"
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.875rem' }}>
          Senha
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            placeholder="••••••••"
          />
        </label>

        {error && (
          <div role="alert" aria-live="polite" style={{
            background: '#fdecea',
            color: '#c62828',
            fontSize: '0.82rem',
            padding: '0.5rem 0.75rem',
            borderRadius: 8,
            borderLeft: '3px solid #c62828',
          }}>
            {error}
          </div>
        )}

        <button type="submit" disabled={loading} style={{ marginTop: '0.25rem' }}>
          {loading ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  )
}
