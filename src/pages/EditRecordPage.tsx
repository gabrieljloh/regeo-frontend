import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { X } from 'lucide-react'
import { RecordForm } from '../components/record/RecordForm'
import { PageHeader } from '../components/layout/PageHeader'
import { useAuth } from '../contexts/AuthContext'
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
import { api } from '../services/api'
import type { WaterRecord, ValveType, PipeMaterial, AccessCondition, OpeningStatus } from '../types'

interface FormData {
  type: ValveType
  diameterMm: number
  material: PipeMaterial
  observations?: string
  address?: string
  bairro?: string
  accessCondition?: AccessCondition
  openingStatus?: OpeningStatus
  turnsOpen?: number
  actsAsDischarge?: boolean
  photoBlobs: Blob[]
}

interface ExistingPhoto {
  id: string
  publicUrl: string
}

export function EditRecordPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { role } = useAuth()
  const [record, setRecord] = useState<WaterRecord | null>(null)
  const [error, setError] = useState(false)
  const [saving, setSaving] = useState(false)
  const [photos, setPhotos] = useState<ExistingPhoto[]>([])
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    api.getRecord(id).then(setRecord).catch(() => setError(true))
  }, [id])

  // Só admin gerencia as fotos existentes (remover)
  useEffect(() => {
    if (!id || role !== 'admin') return
    api.listPhotos(id).then(setPhotos).catch(() => {})
  }, [id, role])

  async function handleRemovePhoto(photoId: string) {
    if (!id) return
    setRemovingId(photoId)
    try {
      await api.deletePhoto(id, photoId)
      setPhotos((prev) => prev.filter((p) => p.id !== photoId))
      setConfirmId(null)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao remover a foto. Tente novamente.')
    } finally {
      setRemovingId(null)
    }
  }

  async function handleSubmit(data: FormData) {
    if (!id) return
    setSaving(true)
    try {
      await api.updateRecord(id, {
        type: data.type,
        diameterMm: data.diameterMm,
        material: data.material,
        observations: data.observations,
        address: data.address,
        bairro: data.bairro,
        accessCondition: data.accessCondition,
        openingStatus: data.openingStatus,
        turnsOpen: data.turnsOpen,
        actsAsDischarge: data.actsAsDischarge,
      })
      for (let i = 0; i < data.photoBlobs.length; i++) {
        await api.uploadPhoto(id, data.photoBlobs[i], i)
      }
      navigate(`/records/${id}`, { replace: true })
    } catch (err) {
      setSaving(false)
      alert(err instanceof Error ? err.message : 'Erro ao salvar. Tente novamente.')
    }
  }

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

  return (
    <div className="min-h-full bg-muted/30">
      <PageHeader
        title="Editar registro"
        onBack={() => navigate(-1)}
        subtitle={record.address || `Válvula — ${record.type}`}
      />

      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-5">
        {/* Fotos atuais — apenas admin pode remover */}
        {role === 'admin' && photos.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Fotos atuais
            </p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {photos.map((p) => (
                <div key={p.id} className="relative size-[100px] shrink-0">
                  <img src={p.publicUrl} alt="Foto do registro" className="size-full rounded-lg object-cover" />
                  <button
                    onClick={() => setConfirmId(p.id)}
                    aria-label="Remover foto"
                    className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-red-600"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <RecordForm
          latitude={record.latitude}
          longitude={record.longitude}
          initialAddress={record.address}
          initialBairro={record.bairro}
          initialType={record.type}
          initialDiameterMm={record.diameterMm}
          initialMaterial={record.material}
          initialObservations={record.observations}
          initialAccessCondition={record.accessCondition ?? undefined}
          initialOpeningStatus={record.openingStatus ?? undefined}
          initialTurnsOpen={record.turnsOpen ?? undefined}
          initialActsAsDischarge={record.actsAsDischarge ?? undefined}
          submitLabel="Salvar alterações"
          onSubmit={handleSubmit}
          disabled={saving}
        />
      </div>

      <AlertDialog open={confirmId !== null} onOpenChange={(open) => { if (!open) setConfirmId(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover esta foto?</AlertDialogTitle>
            <AlertDialogDescription>
              A foto será excluída permanentemente do registro. Essa ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removingId !== null}>Cancelar</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={removingId !== null}
              onClick={() => { if (confirmId) handleRemovePhoto(confirmId) }}
            >
              {removingId ? 'Removendo…' : 'Remover'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
