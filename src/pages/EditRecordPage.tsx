import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { RecordForm } from '../components/record/RecordForm'
import { PageHeader } from '../components/layout/PageHeader'
import { api } from '../services/api'
import type { WaterRecord, ValveType, PipeMaterial, AccessCondition, OpeningStatus } from '../types'

interface FormData {
  type: ValveType
  diameterMm: number
  material: PipeMaterial
  observations?: string
  address?: string
  accessCondition?: AccessCondition
  openingStatus?: OpeningStatus
  turnsOpen?: number
  photoBlobs: Blob[]
}

export function EditRecordPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [record, setRecord] = useState<WaterRecord | null>(null)
  const [error, setError] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!id) return
    api.getRecord(id).then(setRecord).catch(() => setError(true))
  }, [id])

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
        accessCondition: data.accessCondition,
        openingStatus: data.openingStatus,
        turnsOpen: data.turnsOpen,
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
    <div className="pb-20">
      <PageHeader
        title="Editar registro"
        onBack={() => navigate(-1)}
        subtitle={record.address || `Válvula — ${record.type}`}
      />

      <div className="p-4">
        <RecordForm
          latitude={record.latitude}
          longitude={record.longitude}
          initialAddress={record.address}
          initialType={record.type}
          initialDiameterMm={record.diameterMm}
          initialMaterial={record.material}
          initialObservations={record.observations}
          initialAccessCondition={record.accessCondition ?? undefined}
          initialOpeningStatus={record.openingStatus ?? undefined}
          initialTurnsOpen={record.turnsOpen ?? undefined}
          submitLabel="Salvar alterações"
          onSubmit={handleSubmit}
          disabled={saving}
        />
      </div>
    </div>
  )
}
