import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../services/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card } from '@/components/ui/card'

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
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-[linear-gradient(160deg,#e3f2fd_0%,#bbdefb_100%)] px-4 py-6">
      {/* Identidade do app */}
      <div className="mb-6 text-center">
        <img
          src="/regeo-logo-login.svg"
          alt="ReGeo — Registros de rede de água"
          className="h-auto w-full max-w-[320px]"
        />
      </div>

      {/* Formulário */}
      <Card className="w-full max-w-[360px] gap-4 rounded-3xl p-6 shadow-lg">
        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <p className="text-base font-bold text-foreground">Entrar</p>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              spellCheck={false}
              placeholder="seu@email.com"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="rounded-lg border-l-[3px] border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <Button type="submit" disabled={loading} className="mt-1 w-full">
            {loading ? 'Entrando…' : 'Entrar'}
          </Button>

          <p className="text-center text-sm text-muted-foreground">
            Primeiro acesso?{' '}
            <Link to="/signup" className="font-semibold text-primary">Criar conta</Link>
          </p>
        </form>
      </Card>

      <p className="absolute bottom-4 left-4 m-0 select-none text-xs font-semibold tracking-wide text-[rgba(1,87,155,0.75)]">
        Desenvolvido por: Gabriel Jorge Lóh - 2026
      </p>
    </div>
  )
}
