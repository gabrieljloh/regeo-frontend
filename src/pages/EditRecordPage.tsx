import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { RecordForm } from '../components/record/RecordForm'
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
    <div style={{ padding: '1rem', textAlign: 'center', color: '#9e9e9e', marginTop: '3rem' }}>
      <div style={{ fontSize: '2rem' }}>⚠️</div>
      <p style={{ marginTop: 8 }}>Registro não encontrado.</p>
    </div>
  )

  if (!record) return (
    <div style={{ padding: '1rem', textAlign: 'center', color: '#9e9e9e', marginTop: '3rem' }}>
      <p>Carregando…</p>
    </div>
  )

  return (
    <div style={{ paddingBottom: '5rem' }}>
      <div style={{
        background: '#1976d2',
        padding: '1rem 1rem 1.5rem',
        color: '#fff',
      }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            background: 'rgba(255,255,255,0.2)',
            color: '#fff',
            padding: '0.375rem 0.75rem',
            borderRadius: 8,
            fontSize: '0.85rem',
            marginBottom: '0.75rem',
          }}
        >
          ← Voltar
        </button>
        <h2 style={{ color: '#fff', fontSize: '1.2rem' }}>
          Editar registro
        </h2>
        <p style={{ opacity: 0.85, fontSize: '0.8rem', marginTop: 2 }}>
          {record.address || `Válvula — ${record.type}`}
        </p>
      </div>

      <div style={{ padding: '1rem' }}>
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
