import { PageHeader } from '../components/layout/PageHeader'
import { useState } from 'react'
import { RecordFilters } from '../components/record/RecordFilters'
import { emptyFilters, matchesFilters } from '../lib/recordFilters'
import { CollectionState } from '../components/record/CollectionState'
import { useRecordCollection } from '../hooks/useRecordCollection'
import { Link } from 'react-router-dom'
import { ChevronRight, MapPin, Trash2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { db } from '../db/db'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import type { PendingRecord } from '../types'

const TYPE_LABELS: Record<string, string> = {
  gate: 'Gaveta',
  butterfly: 'Borboleta',
  ball: 'Esfera',
  check: 'Retenção',
  other: 'Outro',
}

const MATERIAL_LABELS: Record<string, string> = {
  pvc: 'PVC Soldável',
  pvc_defofo: 'PVC DEFOFO',
  pvc_pba: 'PVC PBA',
  ferro_fundido: 'Ferro Fundido',
  amianto: 'Amianto',
  pead: 'PEAD',
}

const TYPE_COLOR: Record<string, string> = {
  gate: '#1565c0',
  butterfly: '#1565c0',
  ball: '#1565c0',
  check: '#1565c0',
  other: '#1565c0',
}

function formatDistance(meters?: number): string {
  if (meters == null) return ''
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(1)} km`
}

function TypeBadge({ type }: { type: string }) {
  const color = TYPE_COLOR[type] ?? '#757575'
  const label = TYPE_LABELS[type] ?? type ?? '?'
  return (
    <div
      className="flex size-[46px] shrink-0 flex-col items-center justify-center rounded-xl"
      style={{ background: color + '18' }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2" />
        <path d="M8 12h8M12 8v8" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="mt-0.5 text-[0.55rem] font-bold tracking-wide" style={{ color }}>
        {label.slice(0, 3).toUpperCase()}
      </span>
    </div>
  )
}

function MaterialTag({ material }: { material: string }) {
  const bg = '#f3f5f7'
  const text = '#52616e'
  return (
    <span
      className="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold"
      style={{ background: bg, color: text }}
    >
      {MATERIAL_LABELS[material] ?? material}
    </span>
  )
}

function SyncStatusBadge({ status }: { status: PendingRecord['status'] }) {
  const isError = status === 'error'
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${
        isError ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
      }`}
    >
      {isError ? 'Erro de sinc.' : 'Pendente'}
    </span>
  )
}

const SectionHeader = ({ dotClass, children }: { dotClass: string; children: React.ReactNode }) => (
  <div className="mb-2.5 flex items-center gap-2">
    <div className={`size-2 shrink-0 rounded-full ${dotClass}`} />
    <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{children}</span>
  </div>
)

export function RecordListPage() {
  const { role } = useAuth()
  const collection = useRecordCollection(5000, { cacheKey: 'regeo:list-records' })
  const [filters, setFilters] = useState(emptyFilters)
  const [deleteTarget, setDeleteTarget] = useState<{ localId: number; label: string } | null>(null)
  const records = collection.records.filter((r) => !r.id.startsWith('local-') && matchesFilters(r, filters))
  const localRecords = collection.records.filter((r) => r.id.startsWith('local-') && matchesFilters(r, filters)).map((r) => ({ ...r, localId: Number(r.id.slice(6)) }))

  async function handleDelete() {
    if (!deleteTarget) return
    await db.pendingRecords.delete(deleteTarget.localId)
    setDeleteTarget(null)
  }


  return (
    <div className="min-h-full bg-muted/30 pb-8">
      <PageHeader title={role === "admin" ? "Todos os registros" : "Registros"} subtitle={`${records.length + localRecords.length} encontrados · consulte e acompanhe os cadastros`} />

      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="mb-5"><RecordFilters value={filters} onChange={setFilters} /></div>
        <CollectionState loading={collection.loading} error={collection.error} empty={false} retry={collection.retry} />
        {localRecords.length > 0 && (
          <section className="mb-6">
            <SectionHeader dotClass="bg-amber-500">
              Pendentes de sincronização ({localRecords.length})
            </SectionHeader>
            <ul className="flex list-none flex-col gap-2.5 p-0">
              {localRecords.map((r) => (
                <li
                  key={r.localId}
                  className="flex items-center gap-3.5 rounded-xl border border-border bg-card p-3.5"
                  style={{ borderLeft: `4px solid ${r.status === 'error' ? '#f44336' : '#ff9800'}` }}
                >
                  <TypeBadge type={r.type} />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[0.95rem] font-semibold text-foreground">
                        {r.address || `Válvula ${TYPE_LABELS[r.type] ?? r.type}`}
                      </span>
                      <SyncStatusBadge status={r.status} />
                    </div>
                    {r.address && (
                      <span className="text-xs text-muted-foreground">
                        Válvula {TYPE_LABELS[r.type] ?? r.type}
                      </span>
                    )}

                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-foreground/80">
                        Diâmetro da rede: {r.diameterMm} mm
                      </span>
                      <MaterialTag material={r.material} />
                    </div>

                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span>{new Date(r.createdAt).toLocaleDateString('pt-BR')}</span>
                      <span>·</span>
                      <span className="truncate">{r.authorName}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setDeleteTarget({ localId: r.localId!, label: r.address || `Válvula ${TYPE_LABELS[r.type] ?? r.type}` })}
                    aria-label="Excluir registro pendente"
                    className="flex shrink-0 items-center justify-center rounded-lg p-2 text-muted-foreground/60 transition-colors hover:bg-red-50 hover:text-red-500"
                  >
                    <Trash2 className="size-[18px]" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {records.length === 0 && localRecords.length === 0 && !collection.loading && !collection.error ? (
          <div className="px-4 py-12 text-center text-muted-foreground">
            <MapPin className="mx-auto mb-2 size-10 text-primary/70" />
            <p className="font-medium">Nenhum registro encontrado</p>
            <p className="mt-1 text-sm">Ajuste os filtros ou tente outra busca.</p>
          </div>
        ) : records.length > 0 && (
          <>
            {localRecords.length > 0 && (
              <SectionHeader dotClass="bg-primary">Sincronizados ({records.length})</SectionHeader>
            )}
            <ul className="flex list-none flex-col gap-2.5 p-0">
              {records.map((r) => (
                <li
                  key={r.id}
                  className="rounded-xl border border-border bg-card"
                  style={{ borderLeft: `4px solid ${TYPE_COLOR[r.type] ?? '#bdbdbd'}` }}
                >
                  <Link
                    to={`/records/${r.id}`}
                    className="flex items-center gap-3.5 p-3.5 text-inherit no-underline"
                  >
                    <TypeBadge type={r.type} />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[0.95rem] font-semibold text-foreground">
                          {r.address || `Válvula ${TYPE_LABELS[r.type] ?? r.type}`}
                        </span>
                        {r.distance_meters != null && (
                          <span className="whitespace-nowrap rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                            {formatDistance(r.distance_meters)}
                          </span>
                        )}
                      </div>

                      {r.address && (
                        <span className="text-xs text-muted-foreground">
                          Válvula {TYPE_LABELS[r.type] ?? r.type}
                        </span>
                      )}

                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-foreground/80">
                          Diâmetro da rede: {r.diameterMm} mm
                        </span>
                        <MaterialTag material={r.material} />
                      </div>

                      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{new Date(r.createdAt).toLocaleDateString('pt-BR')}</span>
                        <span>·</span>
                        <span className="truncate">{r.authorName}</span>
                      </div>
                    </div>

                    <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cadastro pendente?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget ? `"${deleteTarget.label}" ` : ''}ainda não foi enviado ao servidor. Ao excluir, os dados e as fotos salvos neste dispositivo serão perdidos. Essa ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <Button variant="destructive" onClick={handleDelete}>Excluir</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
