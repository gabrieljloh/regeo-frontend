import { useEffect, useState } from 'react'
import { CircleCheck, Clock, KeyRound, LogOut, Pencil } from 'lucide-react'
import { supabase } from '../services/supabase'
import { useAuth } from '../contexts/AuthContext'
import { db } from '../db/db'
import { api } from '../services/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { User } from '@supabase/supabase-js'

function getInitials(value: string): string {
  const base = value.includes('@') ? value.split('@')[0] : value
  const parts = base.trim().split(/[\s._-]+/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return base.slice(0, 2).toUpperCase()
}

export function ProfilePage() {
  const { role } = useAuth()
  const [user, setUser] = useState<User | null>(null)
  const [pendingCount, setPendingCount] = useState(0)
  const [loggingOut, setLoggingOut] = useState(false)

  // Editar nome
  const [editingName, setEditingName] = useState(false)
  const [newName, setNewName] = useState('')
  const [savingName, setSavingName] = useState(false)

  // Alterar senha
  const [changingPass, setChangingPass] = useState(false)
  const [newPass, setNewPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [savingPass, setSavingPass] = useState(false)
  const [passError, setPassError] = useState('')
  const [passSuccess, setPassSuccess] = useState(false)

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

  async function handleSaveName() {
    setSavingName(true)
    try {
      await api.updateMyProfile(newName.trim())
      const { data } = await supabase.auth.getUser()
      setUser(data.user)
      setEditingName(false)
    } catch {
      alert('Erro ao salvar o nome. Tente novamente.')
    } finally {
      setSavingName(false)
    }
  }

  async function handleChangePassword() {
    setPassError('')
    if (newPass.length < 8) {
      setPassError('A senha deve ter no mínimo 8 caracteres.')
      return
    }
    if (newPass !== confirmPass) {
      setPassError('As senhas não coincidem.')
      return
    }
    setSavingPass(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPass })
      if (error) throw error
      setPassSuccess(true)
      setNewPass('')
      setConfirmPass('')
      setTimeout(() => { setChangingPass(false); setPassSuccess(false) }, 1200)
    } catch {
      setPassError('Erro ao alterar a senha. Tente novamente.')
    } finally {
      setSavingPass(false)
    }
  }

  if (!user) return (
    <div className="mt-12 px-4 text-center text-muted-foreground">
      <p>Carregando perfil…</p>
    </div>
  )

  const displayName = (user.user_metadata?.name as string) ?? user.email ?? ''
  const initials = getInitials(displayName || user.email || 'U')

  const infoRows = [
    { label: 'Nome', value: displayName },
    { label: 'E-mail', value: user.email ?? '—' },
    { label: 'Perfil', value: role === 'admin' ? 'Administrador' : 'Técnico' },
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

        {/* Ações do perfil */}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => { setNewName(displayName); setEditingName(true) }}>
            <Pencil className="size-4" /> Editar perfil
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => { setPassError(''); setPassSuccess(false); setNewPass(''); setConfirmPass(''); setChangingPass(true) }}>
            <KeyRound className="size-4" /> Alterar senha
          </Button>
        </div>

        {/* Logout */}
        <Button onClick={handleLogout} disabled={loggingOut} variant="destructive" className="mt-2 h-12 w-full text-base">
          <LogOut className="size-4" />
          {loggingOut ? 'Saindo…' : 'Sair da conta'}
        </Button>
      </div>

      {/* Modal editar nome */}
      <Dialog open={editingName} onOpenChange={setEditingName}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar perfil</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-1.5 py-2">
            <Label htmlFor="profile-name">Nome</Label>
            <Input id="profile-name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Seu nome" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingName(false)} disabled={savingName}>Cancelar</Button>
            <Button onClick={handleSaveName} disabled={savingName || !newName.trim()}>
              {savingName ? 'Salvando…' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal alterar senha */}
      <Dialog open={changingPass} onOpenChange={setChangingPass}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Alterar senha</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-2">
            {passSuccess ? (
              <p className="text-sm font-medium text-emerald-700">Senha alterada com sucesso.</p>
            ) : (
              <>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="new-pass">Nova senha</Label>
                  <Input id="new-pass" type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="Mínimo 8 caracteres" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="confirm-pass">Confirmar senha</Label>
                  <Input id="confirm-pass" type="password" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} placeholder="Repita a nova senha" />
                </div>
                {passError && <p role="alert" className="text-sm text-destructive">{passError}</p>}
              </>
            )}
          </div>
          {!passSuccess && (
            <DialogFooter>
              <Button variant="outline" onClick={() => setChangingPass(false)} disabled={savingPass}>Cancelar</Button>
              <Button onClick={handleChangePassword} disabled={savingPass}>
                {savingPass ? 'Salvando…' : 'Alterar senha'}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
