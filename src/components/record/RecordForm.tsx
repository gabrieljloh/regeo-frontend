import { useState } from 'react'
import type { ValveType, PipeMaterial, PendingRecord } from '../../types'
import { PhotoCapture } from './PhotoCapture'

type FormData = Omit<PendingRecord, 'localId' | 'status' | 'authorId' | 'authorName' | 'editHistory'>

interface RecordFormProps {
  latitude: number
  longitude: number
  onSubmit: (data: FormData) => void
  disabled?: boolean
}

export function RecordForm({ latitude, longitude, onSubmit, disabled = false }: RecordFormProps) {
  const [type, setType] = useState<ValveType>('gate')
  const [diameterMm, setDiameterMm] = useState(50)
  const [material, setMaterial] = useState<PipeMaterial>('ferro_fundido')
  const [observations, setObservations] = useState('')
  const [photoBlobs, setPhotoBlobs] = useState<Blob[]>([])

  function handleCapture(blob: Blob) {
    setPhotoBlobs((prev) => [...prev, blob])
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    onSubmit({
      latitude,
      longitude,
      type,
      diameterMm,
      material,
      observations,
      photoBlobs,
      photos: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <PhotoCapture onCapture={handleCapture} />
      {photoBlobs.length > 0 && (
        <p style={{ color: '#555' }}>{photoBlobs.length} foto(s) capturada(s)</p>
      )}

      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        Tipo de registro
        <select value={type} onChange={(e) => setType(e.target.value as ValveType)}>
          <option value="gate">Gaveta</option>
          <option value="butterfly">Borboleta</option>
          <option value="ball">Esfera</option>
          <option value="check">Retenção</option>
          <option value="other">Outro</option>
        </select>
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        Diâmetro (mm)
        <input
          type="number"
          inputMode="numeric"
          value={diameterMm}
          onChange={(e) => setDiameterMm(Number(e.target.value))}
          min={25}
          max={2000}
          required
        />
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        Material
        <select value={material} onChange={(e) => setMaterial(e.target.value as PipeMaterial)}>
          <option value="ferro_fundido">Ferro Fundido</option>
          <option value="pvc">PVC</option>
          <option value="amianto">Amianto</option>
          <option value="pead">PEAD</option>
          <option value="other">Outro</option>
        </select>
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        Observações
        <textarea
          value={observations}
          onChange={(e) => setObservations(e.target.value)}
          rows={3}
          placeholder="Informações adicionais…"
        />
      </label>

      <button type="submit" disabled={disabled}>
        {disabled ? 'Salvando…' : 'Salvar registro'}
      </button>
    </form>
  )
}
