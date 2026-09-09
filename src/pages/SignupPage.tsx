import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { api } from '../services/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card } from '@/components/ui/card'

export function SignupPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [matricula, setMatricula] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!/^\d+$/.test(matricula)) {
      setError('A matrícula deve conter apenas números.')
      return
    }
    setLoading(true)
    try {
      await api.signup({ name: name.trim(), email: email.trim(), password, matricula })
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar a conta. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-[linear-gradient(160deg,#e3f2fd_0%,#bbdefb_100%)] px-4 py-6">
      <div className="mb-6 text-center">
        <img src="/regeo-logo-login.svg" alt="ReGeo — Registros de rede de água" className="h-auto w-full max-w-[320px]" />
      </div>

      <Card className="w-full max-w-[360px] gap-4 rounded-3xl p-6 shadow-lg">
        {done ? (
          <div className="flex flex-col items-center gap-3 py-2 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
              <CheckCircle2 className="size-7" />
            </div>
            <p className="text-base font-bold text-foreground">Conta criada!</p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Sua conta foi criada com sucesso. Faça login com seu e-mail e senha para começar.
            </p>
            <Button className="mt-1 h-12 w-full" onClick={() => navigate('/login')}>
              Ir para o login
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <Link to="/login" aria-label="Voltar ao login" className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
                <ArrowLeft className="size-5" />
              </Link>
              <p className="text-base font-bold text-foreground">Primeiro acesso</p>
            </div>
            <p className="-mt-2 text-sm text-muted-foreground">Crie sua conta de técnico para começar a cadastrar registros.</p>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">Nome completo</Label>
              <Input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" placeholder="Seu nome" />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" spellCheck={false} placeholder="seu@email.com" />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="matricula">Matrícula</Label>
              <Input
                id="matricula"
                type="text"
                inputMode="numeric"
                value={matricula}
                onChange={(e) => setMatricula(e.target.value.replace(/\D/g, ''))}
                required
                placeholder="Somente números"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Senha</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" placeholder="Mínimo 8 caracteres" />
            </div>

            {error && (
              <div role="alert" aria-live="polite" className="rounded-lg border-l-[3px] border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </div>
            )}

            <Button type="submit" disabled={loading} className="mt-1 h-12 w-full">
              {loading ? 'Criando conta…' : 'Criar conta'}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Já tem conta?{' '}
              <Link to="/login" className="font-semibold text-primary">Entrar</Link>
            </p>
          </form>
        )}
      </Card>

      <p className="absolute bottom-4 left-4 m-0 select-none text-xs font-semibold tracking-wide text-[rgba(1,87,155,0.75)]">
        Desenvolvido por: Gabriel Jorge Lóh - 2026
      </p>
    </div>
  )
}
