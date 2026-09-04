import { useEffect, useState } from 'react'
import { api } from '../services/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
    <div className="min-h-screen bg-muted/40 pb-20">
      {/* Cabeçalho azul */}
      <div className="flex items-end justify-between bg-primary px-4 pb-6 pt-4 text-primary-foreground">
        <div>
          <h2 className="text-xl font-semibold text-primary-foreground">Usuários</h2>
          <p className="mt-1 text-sm text-primary-foreground/85">Gerenciamento de acesso</p>
        </div>
        <button
          onClick={() => { setShowForm((v) => !v); setFormError(null); setFormSuccess(false) }}
          className="rounded-lg border border-white/40 bg-white/20 px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-white/30"
        >
          {showForm ? 'Cancelar' : '+ Novo usuário'}
        </button>
      </div>

      <div className="mx-auto max-w-[600px] p-4">
        {formSuccess && (
          <div className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            Usuário criado com sucesso.
          </div>
        )}

        {showForm && (
          <form onSubmit={handleCreate} className="mb-5 flex flex-col gap-3.5 rounded-xl bg-card p-4 shadow-md">
            <h3 className="text-base font-semibold text-foreground">Novo usuário</h3>

            {formError && (
              <p role="alert" className="text-sm text-destructive">{formError}</p>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-email">E-mail</Label>
              <Input
                id="new-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="tecnico@empresa.com"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-password">Senha provisória</Label>
              <Input
                id="new-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                placeholder="Mínimo 8 caracteres"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Perfil</Label>
              <Select value={role} onValueChange={(v) => setRole(v as UserRole)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="technician">Técnico</SelectItem>
                  <SelectItem value="admin">Administrador</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Criando…' : 'Criar usuário'}
            </Button>
          </form>
        )}

        {loadingUsers ? (
          <p className="p-8 text-center text-muted-foreground">Carregando…</p>
        ) : users.length === 0 ? (
          <div className="px-4 py-12 text-center text-muted-foreground">
            <p className="font-medium">Nenhum usuário cadastrado</p>
          </div>
        ) : (
          <ul className="flex list-none flex-col gap-2 p-0">
            {users.map((u) => {
              const roleStyle = ROLE_STYLE[u.role] ?? { bg: '#f5f5f5', text: '#616161' }
              return (
                <li key={u.id} className="flex items-center gap-3.5 rounded-xl bg-card px-4 py-3.5 shadow-sm">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                    {(u.email[0] ?? '?').toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{u.email}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Desde {new Date(u.createdAt).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                  <span
                    className="whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold"
                    style={{ background: roleStyle.bg, color: roleStyle.text }}
                  >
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
