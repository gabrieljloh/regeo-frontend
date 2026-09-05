import { useState, useEffect } from 'react'
import type { ValveType, PipeMaterial, AccessCondition, OpeningStatus, PendingRecord } from '../../types'
import { PhotoCapture } from './PhotoCapture'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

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

// Radix Select não aceita value="" — sentinela para "não informado"
const NONE = 'none'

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
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <PhotoCapture onCapture={handleCapture} />
      {photoBlobs.length > 0 && (
        <p className="text-sm text-muted-foreground">{photoBlobs.length} foto(s) capturada(s)</p>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="address">Endereço</Label>
        <div className="relative">
          <Input
            id="address"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={addressLoading ? 'Buscando endereço…' : 'Nome da rua'}
            className={addressLoading ? 'pr-8' : undefined}
          />
          {addressLoading && (
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">⏳</span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Tipo de registro</Label>
        <Select value={type} onValueChange={(v) => setType(v as ValveType)}>
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="gate">Gaveta</SelectItem>
            <SelectItem value="butterfly">Borboleta</SelectItem>
            <SelectItem value="ball">Esfera</SelectItem>
            <SelectItem value="check">Retenção</SelectItem>
            <SelectItem value="other">Outro</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="diameter">Diâmetro da rede (mm)</Label>
        <Input
          id="diameter"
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
        {diameterError && <span className="text-sm text-destructive">{diameterError}</span>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Material da rede</Label>
        <Select value={material} onValueChange={(v) => setMaterial(v as PipeMaterial)}>
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ferro_fundido">Ferro Fundido</SelectItem>
            <SelectItem value="pvc">PVC Soldável</SelectItem>
            <SelectItem value="pvc_defofo">PVC DEFOFO</SelectItem>
            <SelectItem value="pvc_pba">PVC PBA</SelectItem>
            <SelectItem value="amianto">Amianto</SelectItem>
            <SelectItem value="pead">PEAD</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Condição de acesso</Label>
        <Select
          value={accessCondition || NONE}
          onValueChange={(v) => setAccessCondition(v === NONE ? '' : (v as AccessCondition))}
        >
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>— Não informado —</SelectItem>
            <SelectItem value="accessible">Acessível</SelectItem>
            <SelectItem value="obstructed">Obstruído / Tapado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Posição da válvula</Label>
        <Select
          value={openingStatus || NONE}
          onValueChange={(v) => {
            setOpeningStatus(v === NONE ? '' : (v as OpeningStatus))
            if (v !== 'partially_open') setTurnsOpen('')
          }}
        >
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>— Não informado —</SelectItem>
            <SelectItem value="fully_open">Totalmente aberta</SelectItem>
            <SelectItem value="fully_closed">Totalmente fechada</SelectItem>
            <SelectItem value="partially_open">Parcialmente aberta</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {openingStatus === 'partially_open' && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="turns">Voltas abertas</Label>
          <Input
            id="turns"
            type="number"
            inputMode="decimal"
            step="0.5"
            min="0"
            value={turnsOpen}
            onChange={(e) => setTurnsOpen(e.target.value === '' ? '' : Number(e.target.value))}
            placeholder="Ex: 2.5"
          />
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="observations">Observações</Label>
        <Textarea
          id="observations"
          value={observations}
          onChange={(e) => setObservations(e.target.value)}
          rows={3}
          placeholder="Informações adicionais…"
        />
      </div>

      <Button type="submit" disabled={disabled} className="w-full">
        {disabled ? 'Salvando…' : submitLabel}
      </Button>
    </form>
  )
}
