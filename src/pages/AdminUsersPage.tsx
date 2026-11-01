import { useEffect, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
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
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Pager, PAGE_SIZE } from '../components/record/Pager'
import type { UserRole } from '../types'

interface UserEntry {
  id: string
  name: string
  email: string
  matricula: string | null
  role: string
  active: boolean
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
  const { session } = useAuth()
  const currentUserId = session?.user?.id
  const [users, setUsers] = useState<UserEntry[]>([])
  const [loadingUsers, setLoadingUsers] = useState(true)
  const [showForm, setShowForm] = useState(false)

  // Cadastro
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [matricula, setMatricula] = useState('')
  const [role, setRole] = useState<UserRole>('technician')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [formSuccess, setFormSuccess] = useState(false)

  // Edição
  const [editUser, setEditUser] = useState<UserEntry | null>(null)
  const [editName, setEditName] = useState('')
  const [editMatricula, setEditMatricula] = useState('')
  const [editRole, setEditRole] = useState<UserRole>('technician')
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')

  // Desativação / reativação
  const [deleteTarget, setDeleteTarget] = useState<UserEntry | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [reactivatingId, setReactivatingId] = useState<string | null>(null)
  const [showInactive, setShowInactive] = useState(false)
  const [page, setPage] = useState(1)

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
    if (!/^\d+$/.test(matricula)) {
      setFormError('A matrícula deve conter apenas números.')
      setSubmitting(false)
      return
    }
    try {
      await api.createUser({ name, email, password, matricula, role })
      setFormSuccess(true)
      setName('')
      setEmail('')
      setPassword('')
      setMatricula('')
      setRole('technician')
      setShowForm(false)
      loadUsers()
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setFormError(!msg || msg.startsWith('API error') ? 'Erro ao criar usuário. Verifique os dados e tente novamente.' : msg)
    } finally {
      setSubmitting(false)
    }
  }

  function openEdit(u: UserEntry) {
    setEditUser(u)
    setEditName(u.name)
    setEditMatricula(u.matricula ?? '')
    setEditRole((u.role as UserRole) ?? 'technician')
    setEditError('')
  }

  async function handleSaveEdit() {
    if (!editUser) return
    const isSelf = editUser.id === currentUserId
    const matricula = editMatricula.trim()
    setEditError('')
    if (matricula && !/^\d+$/.test(matricula)) {
      setEditError('A matrícula deve conter apenas números.')
      return
    }
    setEditSaving(true)
    try {
      // Não envia role ao editar a própria conta (evita auto-rebaixamento).
      // Matrícula só é enviada quando informada (não limpa a existente).
      await api.updateUser(editUser.id, {
        name: editName,
        ...(matricula ? { matricula } : {}),
        ...(isSelf ? {} : { role: editRole }),
      })
      setUsers((prev) =>
        prev.map((u) => (u.id === editUser.id
          ? { ...u, name: editName, matricula: matricula || u.matricula, role: isSelf ? u.role : editRole }
          : u)),
      )
      setEditUser(null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setEditError(!msg || msg.startsWith('API error') ? 'Erro ao salvar. Tente novamente.' : msg)
    } finally {
      setEditSaving(false)
    }
  }

  async function handleReactivate(u: UserEntry) {
    setReactivatingId(u.id)
    try {
      await api.reactivateUser(u.id)
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, active: true } : x)))
    } catch {
      alert('Erro ao reativar usuário. Tente novamente.')
    } finally {
      setReactivatingId(null)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.deleteUser(deleteTarget.id)
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id))
      setDeleteTarget(null)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao desativar usuário.')
    } finally {
      setDeleting(false)
    }
  }

  const activeUsers = users.filter((u) => u.active)
  const inactiveUsers = users.filter((u) => !u.active)
  // Paginação dos usuários ativos (10 por página). safePage evita página fora do
  // intervalo quando a lista encolhe (ex.: após desativar alguém).
  const pageCount = Math.max(1, Math.ceil(activeUsers.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const visibleUsers = activeUsers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  return (
    <div className="min-h-dvh bg-muted/40 pb-20">
      {/* Cabeçalho azul */}
      <div className="flex items-end justify-between bg-primary px-4 pb-6 pt-4 text-primary-foreground">
        <div>
          <h2 className="text-xl font-semibold text-primary-foreground">Usuários</h2>
          <p className="mt-1 text-sm text-primary-foreground/85">{activeUsers.length} {activeUsers.length === 1 ? 'usuário ativo' : 'usuários ativos'}</p>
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
              <Label htmlFor="new-name">Nome</Label>
              <Input
                id="new-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Nome completo"
              />
            </div>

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
              <Label htmlFor="new-matricula">Matrícula</Label>
              <Input
                id="new-matricula"
                type="text"
                inputMode="numeric"
                value={matricula}
                onChange={(e) => setMatricula(e.target.value.replace(/\D/g, ''))}
                required
                placeholder="Somente números"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-password">Senha</Label>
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
        ) : activeUsers.length === 0 ? (
          <div className="px-4 py-12 text-center text-muted-foreground">
            <p className="font-medium">Nenhum usuário ativo</p>
          </div>
        ) : (
          <>
          <ul className="flex list-none flex-col gap-2 p-0">
            {visibleUsers.map((u) => {
              const roleStyle = ROLE_STYLE[u.role] ?? { bg: '#f5f5f5', text: '#616161' }
              const isSelf = u.id === currentUserId
              return (
                <li key={u.id} className="flex items-center gap-3.5 rounded-xl bg-card px-4 py-3.5 shadow-sm">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                    {(u.name?.trim()[0] ?? u.email[0] ?? '?').toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">{u.name || u.email}</p>
                      {u.matricula && (
                        <span className="shrink-0 whitespace-nowrap rounded bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-primary">
                          Mat. {u.matricula}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                  </div>
                  <span
                    className="hidden whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold sm:inline"
                    style={{ background: roleStyle.bg, color: roleStyle.text }}
                  >
                    {ROLE_LABELS[u.role] ?? u.role}
                  </span>
                  <button
                    onClick={() => openEdit(u)}
                    aria-label="Editar usuário"
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <Pencil className="size-4" />
                  </button>
                  {!isSelf && (
                    <button
                      onClick={() => setDeleteTarget(u)}
                      aria-label="Desativar usuário"
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-500"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          <Pager page={safePage} pageCount={pageCount} onChange={setPage} className="mt-3" />
          </>
        )}

        {/* Usuários inativos (desativados) */}
        {inactiveUsers.length > 0 && (
          <div className="mt-4">
            <button
              onClick={() => setShowInactive((v) => !v)}
              className="text-sm font-medium text-muted-foreground underline-offset-2 hover:underline"
            >
              {showInactive ? 'Ocultar' : 'Mostrar'} inativos ({inactiveUsers.length})
            </button>
            {showInactive && (
              <ul className="mt-2 flex list-none flex-col gap-2 p-0">
                {inactiveUsers.map((u) => (
                  <li key={u.id} className="flex items-center gap-3.5 rounded-xl bg-card px-4 py-3.5 opacity-70 shadow-sm">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold text-muted-foreground">
                      {(u.name?.trim()[0] ?? u.email[0] ?? '?').toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-foreground">{u.name || u.email}</p>
                        {u.matricula && (
                          <span className="shrink-0 whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">
                            Mat. {u.matricula}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold text-muted-foreground">
                      Inativo
                    </span>
                    <Button size="sm" variant="outline" onClick={() => handleReactivate(u)} disabled={reactivatingId === u.id}>
                      {reactivatingId === u.id ? '…' : 'Reativar'}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Modal de edição */}
      <Dialog open={editUser !== null} onOpenChange={(open) => { if (!open) setEditUser(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar usuário</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3.5 py-2">
            <p className="text-sm text-muted-foreground">{editUser?.email}</p>
            {editError && <p role="alert" className="text-sm text-destructive">{editError}</p>}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-name">Nome</Label>
              <Input id="edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-matricula">Matrícula</Label>
              <Input
                id="edit-matricula"
                type="text"
                inputMode="numeric"
                value={editMatricula}
                onChange={(e) => setEditMatricula(e.target.value.replace(/\D/g, ''))}
                placeholder="Somente números"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Perfil</Label>
              <Select
                value={editRole}
                onValueChange={(v) => setEditRole(v as UserRole)}
                disabled={editUser?.id === currentUserId}
              >
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="technician">Técnico</SelectItem>
                  <SelectItem value="admin">Administrador</SelectItem>
                </SelectContent>
              </Select>
              {editUser?.id === currentUserId && (
                <span className="text-xs text-muted-foreground">Você não pode alterar o próprio perfil.</span>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditUser(null)} disabled={editSaving}>Cancelar</Button>
            <Button onClick={handleSaveEdit} disabled={editSaving || !editName.trim()}>
              {editSaving ? 'Salvando…' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação de desativação */}
      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desativar {deleteTarget?.name || deleteTarget?.email}?</AlertDialogTitle>
            <AlertDialogDescription>
              O usuário perderá o acesso ao sistema e deixará de aparecer na lista. Os registros cadastrados
              por ele são preservados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Desativando…' : 'Desativar'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
