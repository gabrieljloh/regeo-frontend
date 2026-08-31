import { useState, useEffect } from 'react'
import type { ValveType, PipeMaterial, AccessCondition, OpeningStatus, PendingRecord } from '../../types'
import { PhotoCapture } from './PhotoCapture'

type FormData = Omit<PendingRecord, 'localId' | 'status' | 'authorId' | 'authorName' | 'editHistory'>

interface RecordFormProps {
  latitude: number
  longitude: number
  initialAddress?: string
  addressLoading?: boolean
  initialType?: ValveType
  initialDiameterMm?: number
  initialMaterial?: PipeMaterial
  initialObservations?: string
  initialAccessCondition?: AccessCondition
  initialOpeningStatus?: OpeningStatus
  initialTurnsOpen?: number
  submitLabel?: string
  onSubmit: (data: FormData) => void
  disabled?: boolean
}

export function RecordForm({
  latitude,
  longitude,
  initialAddress,
  addressLoading = false,
  initialType = 'gate',
  initialDiameterMm = 50,
  initialMaterial = 'ferro_fundido',
  initialObservations = '',
  initialAccessCondition,
  initialOpeningStatus,
  initialTurnsOpen,
  submitLabel = 'Salvar registro',
  onSubmit,
  disabled = false,
}: RecordFormProps) {
  const [address, setAddress] = useState(initialAddress ?? '')
  const [type, setType] = useState<ValveType>(initialType ?? 'gate')
  const [diameterMm, setDiameterMm] = useState(initialDiameterMm ?? 50)
  const [diameterError, setDiameterError] = useState('')
  const [material, setMaterial] = useState<PipeMaterial>(initialMaterial ?? 'ferro_fundido')
  const [observations, setObservations] = useState(initialObservations ?? '')
  const [accessCondition, setAccessCondition] = useState<AccessCondition | ''>(initialAccessCondition ?? '')
  const [openingStatus, setOpeningStatus] = useState<OpeningStatus | ''>(initialOpeningStatus ?? '')
  const [turnsOpen, setTurnsOpen] = useState<number | ''>(initialTurnsOpen ?? '')
  const [photoBlobs, setPhotoBlobs] = useState<Blob[]>([])

  useEffect(() => {
    if (initialAddress) setAddress(initialAddress)
  }, [initialAddress])

  function handleCapture(blob: Blob) {
    setPhotoBlobs((prev) => [...prev, blob])
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (diameterMm < 0 || diameterMm > 2000) {
      setDiameterError('O diâmetro deve estar entre 0 e 2000 mm')
      return
    }
    onSubmit({
      latitude,
      longitude,
      address,
      type,
      diameterMm: Number(diameterMm),
      material,
      observations,
      accessCondition: accessCondition || undefined,
      openingStatus: openingStatus || undefined,
      turnsOpen: openingStatus === 'partially_open' && turnsOpen !== '' ? Number(turnsOpen) : undefined,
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
        Endereço
        <div style={{ position: 'relative' }}>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={addressLoading ? 'Buscando endereço…' : 'Nome da rua'}
            style={{ width: '100%', boxSizing: 'border-box', paddingRight: addressLoading ? '2rem' : undefined }}
          />
          {addressLoading && (
            <span style={{
              position: 'absolute',
              right: 8,
              top: '50%',
              transform: 'translateY(-50%)',
              fontSize: '0.75rem',
              color: '#888',
            }}>⏳</span>
          )}
        </div>
      </label>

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
        Diâmetro da rede (mm)
        <input
          type="number"
          inputMode="numeric"
          value={diameterMm}
          onChange={(e) => {
            const val = Number(e.target.value)
            setDiameterMm(val)
            setDiameterError(val < 0 || val > 2000 ? 'O diâmetro deve estar entre 0 e 2000 mm' : '')
          }}
          required
        />
        {diameterError && (
          <span style={{ color: '#d32f2f', fontSize: '0.8rem' }}>{diameterError}</span>
        )}
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        Material da rede
        <select value={material} onChange={(e) => setMaterial(e.target.value as PipeMaterial)}>
          <option value="ferro_fundido">Ferro Fundido</option>
          <option value="pvc">PVC</option>
          <option value="amianto">Amianto</option>
          <option value="pead">PEAD</option>
          <option value="other">Outro</option>
        </select>
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        Condição de acesso
        <select value={accessCondition} onChange={(e) => setAccessCondition(e.target.value as AccessCondition | '')}>
          <option value="">— Não informado —</option>
          <option value="accessible">Acessível</option>
          <option value="obstructed">Obstruído / Tapado</option>
        </select>
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        Posição da válvula
        <select
          value={openingStatus}
          onChange={(e) => {
            setOpeningStatus(e.target.value as OpeningStatus | '')
            if (e.target.value !== 'partially_open') setTurnsOpen('')
          }}
        >
          <option value="">— Não informado —</option>
          <option value="fully_open">Totalmente aberta</option>
          <option value="fully_closed">Totalmente fechada</option>
          <option value="partially_open">Parcialmente aberta</option>
        </select>
      </label>

      {openingStatus === 'partially_open' && (
        <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          Voltas abertas
          <input
            type="number"
            inputMode="decimal"
            step="0.5"
            min="0"
            value={turnsOpen}
            onChange={(e) => setTurnsOpen(e.target.value === '' ? '' : Number(e.target.value))}
            placeholder="Ex: 2.5"
          />
        </label>
      )}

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
        {disabled ? 'Salvando…' : submitLabel}
      </button>
    </form>
  )
}
