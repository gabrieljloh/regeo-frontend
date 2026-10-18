import { PageHeader } from '../components/layout/PageHeader'
import { useEffect, useMemo, useState } from 'react'
import { RecordFilters } from '../components/record/RecordFilters'
import { Pager, PAGE_SIZE } from '../components/record/Pager'
import { emptyFilters, matchesFilters, valveStateOf, valveStateConfig, groupByBairro } from '../lib/recordFilters'
import { CollectionState } from '../components/record/CollectionState'
import { useRecordCollection } from '../hooks/useRecordCollection'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronRight, MapPin, Trash2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { db } from '../db/db'
import type { WaterRecord } from '../types'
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

const MATERIAL_LABELS: Record<string, string> = {
  pvc: 'PVC Soldável',
  pvc_defofo: 'PVC DEFOFO',
  pvc_pba: 'PVC PBA',
  ferro_fundido: 'Ferro Fundido',
  amianto: 'Amianto',
  pead: 'PEAD',
}

function formatDistance(meters?: number): string {
  if (meters == null) return ''
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(1)} km`
}

// Selo por POSIÇÃO da válvula (REG/DES/FEC/N-I), com cor do valveStateConfig.
function StateBadge({ record }: { record: { openingStatus?: string | null; actsAsDischarge?: boolean | null } }) {
  const cfg = valveStateConfig[valveStateOf(record)]
  return (
    <div
      className="flex size-[46px] shrink-0 flex-col items-center justify-center rounded-xl"
      style={{ background: cfg.color + '18' }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke={cfg.color} strokeWidth="2" />
        <path d="M8 12h8M12 8v8" stroke={cfg.color} strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="mt-0.5 text-[0.55rem] font-bold tracking-wide" style={{ color: cfg.color }}>
        {cfg.badge}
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

// Card de um registro sincronizado (reutilizado dentro dos grupos de bairro).
function RecordCard({ r }: { r: WaterRecord }) {
  return (
    <li
      className="rounded-xl border border-border bg-card"
      style={{ borderLeft: `4px solid ${valveStateConfig[valveStateOf(r)].color}` }}
    >
      <Link to={`/records/${r.id}`} className="flex items-center gap-3.5 p-3.5 text-inherit no-underline">
        <StateBadge record={r} />

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[0.95rem] font-semibold text-foreground">
              {r.address || valveStateConfig[valveStateOf(r)].label}
            </span>
            {r.distance_meters != null && (
              <span className="whitespace-nowrap rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                {formatDistance(r.distance_meters)}
              </span>
            )}
          </div>

          {r.address && (
            <span className="text-xs text-muted-foreground">
              {valveStateConfig[valveStateOf(r)].label}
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
  )
}

export function RecordListPage() {
  const { role } = useAuth()
  const collection = useRecordCollection(5000, { cacheKey: 'regeo:list-records' })
  const [filters, setFilters] = useState(emptyFilters)
  const [deleteTarget, setDeleteTarget] = useState<{ localId: number; label: string } | null>(null)
  const records = collection.records.filter((r) => !r.id.startsWith('local-') && matchesFilters(r, filters))
  const localRecords = collection.records.filter((r) => r.id.startsWith('local-') && matchesFilters(r, filters)).map((r) => ({ ...r, localId: Number(r.id.slice(6)) }))

  // Agrupamento por bairro (registros sincronizados). Grupos recolhidos por
  // padrão; ao buscar, todos abrem para não esconder resultados.
  const bairroGroups = useMemo(() => groupByBairro(records), [records])
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  // Página atual de CADA bairro (10 por página). Volta ao início quando os
  // filtros mudam, para não ficar preso numa página que deixou de existir.
  const [bairroPages, setBairroPages] = useState<Record<string, number>>({})
  // Paginação da LISTA de bairros (10 bairros por página; ordem alfabética já vem
  // do groupByBairro, com "não informado" por último).
  const [bairroListPage, setBairroListPage] = useState(1)
  const bairroPageCount = Math.max(1, Math.ceil(bairroGroups.length / PAGE_SIZE))
  const safeBairroPage = Math.min(bairroListPage, bairroPageCount)
  const visibleBairros = bairroGroups.slice((safeBairroPage - 1) * PAGE_SIZE, safeBairroPage * PAGE_SIZE)
  useEffect(() => {
    setBairroPages({})
    setBairroListPage(1)
  }, [filters])
  const searchActive = filters.search.trim() !== ''
  function toggleBairro(bairro: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(bairro)) next.delete(bairro)
      else next.add(bairro)
      return next
    })
  }

  async function handleDelete() {
    if (!deleteTarget) return
    await db.pendingRecords.delete(deleteTarget.localId)
    setDeleteTarget(null)
  }


  return (
    <div className="min-h-full bg-muted/30 pb-8">
      <PageHeader title={role === "admin" ? "Todos os registros" : "Registros"} subtitle={`${records.length + localRecords.length} ${records.length + localRecords.length === 1 ? 'registro' : 'registros'} · ${bairroGroups.length} ${bairroGroups.length === 1 ? 'bairro' : 'bairros'}`} />

      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <div className="mb-5"><RecordFilters value={filters} onChange={setFilters} categoryField="valveState" /></div>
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
                  <StateBadge record={r} />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[0.95rem] font-semibold text-foreground">
                        {r.address || valveStateConfig[valveStateOf(r)].label}
                      </span>
                      <SyncStatusBadge status={r.status} />
                    </div>
                    {r.address && (
                      <span className="text-xs text-muted-foreground">
                        {valveStateConfig[valveStateOf(r)].label}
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
                    onClick={() => setDeleteTarget({ localId: r.localId!, label: r.address || valveStateConfig[valveStateOf(r)].label })}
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
            <div className="flex flex-col gap-3">
              {visibleBairros.map(({ bairro, records: groupRecords }) => {
                const open = searchActive || expanded.has(bairro)
                const pageCount = Math.max(1, Math.ceil(groupRecords.length / PAGE_SIZE))
                const groupPage = Math.min(bairroPages[bairro] ?? 1, pageCount)
                const visibleRecords = groupRecords.slice((groupPage - 1) * PAGE_SIZE, groupPage * PAGE_SIZE)
                return (
                  <section key={bairro} className="overflow-hidden rounded-xl border border-border bg-card">
                    <button
                      type="button"
                      onClick={() => toggleBairro(bairro)}
                      aria-expanded={open}
                      className="flex w-full items-center gap-3 p-3.5 text-left"
                    >
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/5 text-primary">
                        <MapPin className="size-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-foreground">{bairro}</span>
                        <span className="text-xs text-muted-foreground">
                          {groupRecords.length} {groupRecords.length === 1 ? 'registro' : 'registros'}
                        </span>
                      </div>
                      <ChevronDown
                        className={`size-5 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {open && (
                      <div className="border-t border-border p-3">
                        <ul className="flex list-none flex-col gap-2.5 p-0">
                          {visibleRecords.map((r) => (
                            <RecordCard key={r.id} r={r} />
                          ))}
                        </ul>
                        <Pager
                          page={groupPage}
                          pageCount={pageCount}
                          onChange={(p) => setBairroPages((prev) => ({ ...prev, [bairro]: p }))}
                          className="mt-3"
                        />
                      </div>
                    )}
                  </section>
                )
              })}
            </div>
            <Pager page={safeBairroPage} pageCount={bairroPageCount} onChange={setBairroListPage} className="mt-4" />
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
