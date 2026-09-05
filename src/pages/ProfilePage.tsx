import { useEffect, useState } from 'react'
import { CircleCheck, Clock, LogOut } from 'lucide-react'
import { supabase } from '../services/supabase'
import { useAuth } from '../contexts/AuthContext'
import { db } from '../db/db'
import { Button } from '@/components/ui/button'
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
    <div className="mt-12 px-4 text-center text-muted-foreground">
      <p>Carregando perfil…</p>
    </div>
  )

  const displayName = user.user_metadata?.name ?? user.email ?? ''
  const initials = getInitials(user.email ?? 'U')

  const infoRows = [
    { label: 'E-mail', value: user.email ?? '—' },
    { label: 'Perfil', value: role === 'admin' ? 'Administrador' : 'Técnico' },
    { label: 'ID do usuário', value: user.id.slice(0, 8) + '…' },
    { label: 'Último acesso', value: user.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString('pt-BR') : '—' },
  ]

  return (
    <div className="pb-20">
      {/* Header com avatar */}
      <div className="bg-[linear-gradient(135deg,#1565c0_0%,#1976d2_100%)] px-4 pb-12 pt-8 text-center text-white">
        <div className="mx-auto mb-3 flex size-20 items-center justify-center rounded-full border-[3px] border-white/50 bg-white/20 text-2xl font-bold tracking-wide">
          {initials}
        </div>
        <h2 className="text-lg font-semibold text-white">{displayName}</h2>
        <p className="mt-1 text-sm text-white/75">{user.email}</p>
        <span className="mt-2 inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
          {role === 'admin' ? 'Administrador' : 'Técnico'}
        </span>
      </div>

      <div className="-mt-6 flex flex-col gap-3 p-4">
        {/* Card de sincronização — apenas para técnicos */}
        {role !== 'admin' && (
          <div className="flex items-center gap-3.5 rounded-xl bg-card p-4 shadow-md">
            <div className={`flex size-11 shrink-0 items-center justify-center rounded-lg ${pendingCount > 0 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>
              {pendingCount > 0 ? <Clock className="size-5" /> : <CircleCheck className="size-5" />}
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Sincronização</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {pendingCount > 0
                  ? `${pendingCount} registro${pendingCount > 1 ? 's' : ''} aguardando envio`
                  : 'Todos os registros sincronizados'}
              </p>
            </div>
            {pendingCount > 0 && (
              <span className="ml-auto rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
                {pendingCount}
              </span>
            )}
          </div>
        )}

        {/* Card de info do usuário */}
        <div className="rounded-xl bg-card px-4 shadow-sm">
          {infoRows.map(({ label, value }) => (
            <div
              key={label}
              className="flex items-start justify-between gap-4 py-3 not-last:border-b not-last:border-border"
            >
              <span className="shrink-0 text-sm font-medium text-muted-foreground">{label}</span>
              <span className="min-w-0 break-words text-right text-sm font-semibold text-foreground">
                {value}
              </span>
            </div>
          ))}
        </div>

        {/* Botão de logout */}
        <Button
          onClick={handleLogout}
          disabled={loggingOut}
          variant="destructive"
          className="mt-2 h-12 w-full text-base"
        >
          <LogOut className="size-4" />
          {loggingOut ? 'Saindo…' : 'Sair da conta'}
        </Button>
      </div>
    </div>
  )
}
