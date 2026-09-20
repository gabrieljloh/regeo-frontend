import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin, Pencil, Trash2 } from 'lucide-react'
import { MiniMap } from '../components/map/MiniMap'
import { PhotoLightbox } from '../components/record/PhotoLightbox'
import { api } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { valveStateOf, valveStateConfig } from '../lib/recordFilters'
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
import type { WaterRecord } from '../types'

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

const ACCESS_CONDITION_LABELS: Record<string, string> = {
  accessible: 'Acessível',
  obstructed: 'Obstruído / Tapado',
}

const OPENING_STATUS_LABELS: Record<string, string> = {
  fully_open: 'Totalmente aberta',
  fully_closed: 'Totalmente fechada',
  partially_open: 'Parcialmente aberta',
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border py-3 last:border-b-0">
      <span className="shrink-0 text-sm font-medium text-muted-foreground">{label}</span>
      <span className="min-w-0 break-words text-right text-sm font-semibold text-foreground">{value}</span>
    </div>
  )
}

const SectionLabel = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{children}</p>
)

export function RecordDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [record, setRecord] = useState<WaterRecord | null>(null)
  const [error, setError] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const navigate = useNavigate()
  const { session, role } = useAuth()

  useEffect(() => {
    if (!id) return
    api.getRecord(id).then(setRecord).catch(() => setError(true))
  }, [id])

  if (error) return (
    <div className="mt-12 px-4 text-center text-muted-foreground">
      <div className="text-3xl">⚠️</div>
      <p className="mt-2">Registro não encontrado.</p>
    </div>
  )

  if (!record) return (
    <div className="mt-12 px-4 text-center text-muted-foreground">
      <p>Carregando…</p>
    </div>
  )

  // Cor de destaque = situação/posição da válvula (azul aberto, verde parcial,
  // vermelho fechado). Sem posição informada → azul da marca (texto branco legível).
  const state = valveStateOf(record)
  const accentColor = state === 'unknown' ? '#1976d2' : valveStateConfig[state].color
  const canModify = role === 'admin' || session?.user?.id === record.authorId

  async function handleDelete() {
    if (!id) return
    setDeleting(true)
    try {
      await api.deleteRecord(id)
      navigate('/', { replace: true })
    } catch {
      setDeleting(false)
      setConfirmDelete(false)
      alert('Erro ao excluir o registro. Tente novamente.')
    }
  }

  const headerBtn =
    'inline-flex items-center gap-1.5 rounded-lg bg-white/20 px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-white/30'

  return (
    <div className="pb-20">
      {/* Header — cor de destaque varia pela posição da válvula (situação) */}
      <div className="relative px-4 pb-6 pt-4 text-white" style={{ background: accentColor }}>
        <button onClick={() => navigate(-1)} className={`mb-3 ${headerBtn}`}>
          <ArrowLeft className="size-4" /> Voltar
        </button>
        <h2 className="text-xl font-semibold text-white">
          {record.address || `Válvula ${TYPE_LABELS[record.type] ?? record.type}`}
        </h2>
        {record.address && (
          <p className="mt-0.5 text-sm text-white/80">Válvula {TYPE_LABELS[record.type] ?? record.type}</p>
        )}
        <p className="mt-1 text-sm text-white/85">
          Cadastrado em {new Date(record.createdAt).toLocaleDateString('pt-BR')} por {record.authorName || '—'}
          {record.authorMatricula && ` (Mat. ${record.authorMatricula})`}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate('/', { state: { focusLat: record.latitude, focusLng: record.longitude } })}
            className={headerBtn}
          >
            <MapPin className="size-4" /> Ver no mapa
          </button>

          {canModify && (
            <>
              <button onClick={() => navigate(`/records/${id}/edit`)} className={headerBtn}>
                <Pencil className="size-4" /> Editar
              </button>
              <button
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/40 bg-white/15 px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-white/25"
              >
                <Trash2 className="size-4" /> Excluir
              </button>
            </>
          )}
        </div>
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={(open) => { if (!open && !deleting) setConfirmDelete(false) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir este registro?</AlertDialogTitle>
            <AlertDialogDescription>
              O registro{record.address ? ` "${record.address}"` : ''} e suas fotos serão excluídos permanentemente. Essa ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <Button variant="destructive" disabled={deleting} onClick={handleDelete}>
              {deleting ? 'Excluindo…' : 'Excluir'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex flex-col gap-4 p-4">
        {/* Fotos */}
        {record.photos.length > 0 && (
          <div>
            <SectionLabel>Fotos</SectionLabel>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {record.photos.map((url, i) => (
                <img
                  key={i}
                  src={url}
                  alt={`Foto ${i + 1}`}
                  width={140}
                  height={140}
                  onClick={() => setOpenIndex(i)}
                  role="button"
                  tabIndex={0}
                  aria-label={`Ampliar foto ${i + 1}`}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpenIndex(i) } }}
                  className="size-[140px] shrink-0 cursor-pointer rounded-xl object-cover"
                />
              ))}
            </div>
          </div>
        )}

        {/* Mapa */}
        {record.latitude !== 0 && record.longitude !== 0 && (
          <div>
            <SectionLabel>Localização</SectionLabel>
            <div className="overflow-hidden rounded-xl">
              <MiniMap latitude={record.latitude} longitude={record.longitude} />
            </div>
          </div>
        )}

        {/* Dados técnicos */}
        <div className="rounded-xl bg-card px-4 shadow-sm">
          <p className="pt-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Dados técnicos
          </p>
          {record.address && (
            <InfoRow label="Endereço" value={record.address} />
          )}
          {record.bairro && (
            <InfoRow label="Bairro" value={record.bairro} />
          )}
          <InfoRow label="Tipo" value={TYPE_LABELS[record.type] ?? record.type} />
          <InfoRow label="Diâmetro da rede" value={`${parseFloat(String(record.diameterMm))} mm`} />
          <InfoRow label="Material da rede" value={MATERIAL_LABELS[record.material] ?? record.material} />
          {record.accessCondition && (
            <InfoRow label="Condição de acesso" value={ACCESS_CONDITION_LABELS[record.accessCondition] ?? record.accessCondition} />
          )}
          {record.openingStatus && (
            <InfoRow
              label="Posição da válvula"
              value={
                record.openingStatus === 'partially_open' && record.turnsOpen != null
                  ? `${OPENING_STATUS_LABELS[record.openingStatus]} (${record.turnsOpen} volta${record.turnsOpen !== 1 ? 's' : ''})`
                  : OPENING_STATUS_LABELS[record.openingStatus] ?? record.openingStatus
              }
            />
          )}
          {record.openingStatus === 'fully_closed' && (
            <InfoRow label="Atua como descarga?" value={record.actsAsDischarge ? 'Sim — descarga da rede' : 'Não — fechada por manutenção'} />
          )}
          {record.observations && (
            <div className="py-3">
              <span className="text-sm font-medium text-muted-foreground">Observações</span>
              <p className="mt-1 text-sm text-foreground">{record.observations}</p>
            </div>
          )}
        </div>

        {/* Histórico */}
        {record.editHistory.length > 0 && (
          <div className="rounded-xl bg-card px-4 shadow-sm">
            <p className="pt-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Histórico
            </p>
            {record.editHistory.map((entry, i) => {
              const ACTION_LABELS: Record<string, { label: string; color: string }> = {
                created:       { label: 'Criado',           color: '#2e7d32' },
                updated:       { label: 'Editado',          color: '#1565c0' },
                photo_added:   { label: 'Foto adicionada',  color: '#6a1b9a' },
                photo_removed: { label: 'Foto removida',    color: '#c62828' },
              }
              const { label, color } = ACTION_LABELS[entry.action] ?? { label: 'Alterado', color: '#616161' }
              return (
                <div
                  key={i}
                  className="flex items-start justify-between gap-3 py-3 not-last:border-b not-last:border-border"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase tracking-wide" style={{ color }}>
                      {label}
                    </span>
                    <span className="truncate text-sm font-medium">
                      {entry.authorName || 'Técnico'}{entry.authorMatricula && ` · Mat. ${entry.authorMatricula}`}
                    </span>
                  </div>
                  <span className="mt-0.5 shrink-0 whitespace-nowrap text-xs text-muted-foreground">
                    {new Date(entry.editedAt).toLocaleString('pt-BR')}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Lightbox: foto ampliada em tela cheia, com navegação e zoom */}
      {openIndex !== null && (
        <PhotoLightbox
          photos={record.photos}
          initialIndex={openIndex}
          onClose={() => setOpenIndex(null)}
        />
      )}
    </div>
  )
}
