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
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1.5rem 1rem',
      background: 'linear-gradient(160deg, #e3f2fd 0%, #bbdefb 100%)',
    }}>
      {/* Identidade do app */}
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <img
          src="/regeo-logo-login.svg"
          alt="ReGeo — Registros de rede de água"
          style={{ width: '100%', maxWidth: 320, height: 'auto' }}
        />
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

      <p style={{
        position: 'absolute',
        bottom: '1rem',
        left: '1rem',
        margin: 0,
        fontSize: '0.75rem',
        fontWeight: 600,
        color: 'rgba(1,87,155,0.75)',
        letterSpacing: '0.02em',
        userSelect: 'none',
      }}>
        Desenvolvido por: Gabriel Jorge Lóh - 2026
      </p>
    </div>
  )
}
