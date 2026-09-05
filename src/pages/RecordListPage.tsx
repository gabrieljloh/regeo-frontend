import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { Link } from 'react-router-dom'
import { ChevronRight, MapPin, Trash2 } from 'lucide-react'
import { useGeolocation } from '../hooks/useGeolocation'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../services/api'
import { db } from '../db/db'
import type { PendingRecord, WaterRecord } from '../types'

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
  butterfly: '#6a1b9a',
  ball: '#00695c',
  check: '#2e7d32',
  other: '#4e342e',
}

const MATERIAL_COLOR: Record<string, { bg: string; text: string }> = {
  pvc:          { bg: '#e3f2fd', text: '#1565c0' },
  pvc_defofo:   { bg: '#e0f7fa', text: '#00838f' },
  pvc_pba:      { bg: '#e8eaf6', text: '#283593' },
  ferro_fundido:{ bg: '#eceff1', text: '#37474f' },
  amianto:      { bg: '#ffebee', text: '#b71c1c' },
  pead:         { bg: '#e8f5e9', text: '#1b5e20' },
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
  const { bg, text } = MATERIAL_COLOR[material] ?? { bg: '#f5f5f5', text: '#616161' }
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
  const { latitude, longitude } = useGeolocation()
  const [records, setRecords] = useState<WaterRecord[]>([])
  const [localRecords, setLocalRecords] = useState<PendingRecord[]>([])

  useEffect(() => {
    if (role === 'admin') {
      api.getAllRecords().then(setRecords).catch(() => {})
    } else {
      if (latitude == null || longitude == null) return
      api.getNearbyRecords(latitude, longitude).then(setRecords).catch(() => {})
    }
  }, [role, latitude, longitude])

  useEffect(() => {
    if (role === 'admin') return
    const subscription = liveQuery(() =>
      db.pendingRecords.where('status').anyOf(['pending', 'error']).toArray()
    ).subscribe({
      next: setLocalRecords,
      error: () => {},
    })
    return () => subscription.unsubscribe()
  }, [role])

  async function handleDelete(localId: number) {
    await db.pendingRecords.delete(localId)
  }

  const hasContent = records.length > 0 || localRecords.length > 0

  return (
    <div className="min-h-screen bg-muted/40 pb-20">
      {/* Cabeçalho azul */}
      <div className="bg-primary px-4 pb-6 pt-4 text-primary-foreground">
        <h2 className="text-xl font-semibold text-primary-foreground">
          {role === 'admin' ? 'Todos os registros' : 'Registros'}
        </h2>
        {hasContent && (
          <p className="mt-1 text-sm text-primary-foreground/85">
            {records.length + localRecords.length} encontrados
          </p>
        )}
      </div>

      <div className="mx-auto max-w-[600px] p-4">
        {localRecords.length > 0 && (
          <section className="mb-6">
            <SectionHeader dotClass="bg-amber-500">
              Pendentes de sincronização ({localRecords.length})
            </SectionHeader>
            <ul className="flex list-none flex-col gap-2.5 p-0">
              {localRecords.map((r) => (
                <li
                  key={r.localId}
                  className="flex items-center gap-3.5 rounded-xl bg-card p-3.5 shadow-sm"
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

                    <div className="mt-1.5 flex items-center gap-2">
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
                    onClick={() => handleDelete(r.localId!)}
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

        {records.length === 0 && localRecords.length === 0 ? (
          <div className="px-4 py-12 text-center text-muted-foreground">
            <MapPin className="mx-auto mb-2 size-10 text-primary/70" />
            <p className="font-medium">Nenhum registro encontrado</p>
            <p className="mt-1 text-sm">nas proximidades</p>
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
                  className="rounded-xl bg-card shadow-sm"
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

                      <div className="mt-1.5 flex items-center gap-2">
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
    </div>
  )
}
