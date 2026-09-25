import { useState, useEffect, useRef } from 'react'
import type { ValveType, PipeMaterial, AccessCondition, OpeningStatus, PendingRecord } from '../../types'
import { MapPin, Camera, Wrench, LoaderCircle, Save, RotateCcw } from 'lucide-react'
import { loadDraft, saveDraft, clearDraft } from '../../lib/recordDraft'
import type { ReactNode } from 'react'
import { PhotoPreview } from './PhotoPreview'
import { MiniMap } from '../map/MiniMap'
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
  initialBairro?: string
  addressLoading?: boolean
  initialType?: ValveType
  initialDiameterMm?: number
  initialMaterial?: PipeMaterial
  initialObservations?: string
  initialAccessCondition?: AccessCondition
  initialOpeningStatus?: OpeningStatus
  initialTurnsOpen?: number
  initialActsAsDischarge?: boolean
  submitLabel?: string
  onSubmit: (data: FormData) => void
  disabled?: boolean
  locationNote?: ReactNode
  saveNote?: string
  saveBlocked?: boolean
  // Quando informado, o formulário salva um rascunho (campos + fotos) no
  // IndexedDB e o restaura ao reabrir — protege contra a WebView ser morta pelo
  // sistema ao abrir a câmera nativa (comum em Android com pouca RAM).
  draftKey?: string
}

// Radix Select não aceita value="" — sentinela para "não informado"
const NONE = 'none'

export function RecordForm({
  latitude,
  longitude,
  initialAddress,
  initialBairro,
  addressLoading = false,
  initialType = 'gate',
  initialDiameterMm = 50,
  initialMaterial = 'ferro_fundido',
  initialObservations = '',
  initialAccessCondition,
  initialOpeningStatus,
  initialTurnsOpen,
  initialActsAsDischarge,
  submitLabel = 'Salvar registro',
  onSubmit,
  disabled = false,
  locationNote,
  saveNote = 'Confira os dados antes de salvar.',
  saveBlocked = false,
  draftKey,
}: RecordFormProps) {
  const [address, setAddress] = useState(initialAddress ?? '')
  const [bairro, setBairro] = useState(initialBairro ?? '')
  const [type, setType] = useState<ValveType>(initialType ?? 'gate')
  const [diameterMm, setDiameterMm] = useState(String(initialDiameterMm ?? 50))
  const [diameterError, setDiameterError] = useState('')
  const [material, setMaterial] = useState<PipeMaterial>(initialMaterial ?? 'ferro_fundido')
  const [observations, setObservations] = useState(initialObservations ?? '')
  const [accessCondition, setAccessCondition] = useState<AccessCondition | ''>(initialAccessCondition ?? '')
  const [openingStatus, setOpeningStatus] = useState<OpeningStatus | ''>(initialOpeningStatus ?? '')
  const [turnsOpen, setTurnsOpen] = useState<number | ''>(initialTurnsOpen ?? '')
  const [actsAsDischarge, setActsAsDischarge] = useState<boolean>(initialActsAsDischarge ?? false)
  const [photoBlobs, setPhotoBlobs] = useState<Blob[]>([])
  const [draftRestored, setDraftRestored] = useState(false)
  // Trava o autosave até a restauração terminar, senão o estado inicial vazio
  // sobrescreveria o rascunho salvo antes de conseguirmos lê-lo.
  const hydratedRef = useRef(!draftKey)

  useEffect(() => {
    if (initialAddress) setAddress((current) => current || initialAddress)
  }, [initialAddress])

  useEffect(() => {
    if (initialBairro) setBairro((current) => current || initialBairro)
  }, [initialBairro])

  // Restaura o rascunho (uma vez) ao montar.
  useEffect(() => {
    if (!draftKey) return
    let active = true
    loadDraft(draftKey).then((draft) => {
      if (!active) return
      if (draft) {
        setType(draft.type)
        setDiameterMm(draft.diameterMm)
        setMaterial(draft.material)
        setObservations(draft.observations)
        setAddress(draft.address)
        setBairro(draft.bairro)
        setAccessCondition(draft.accessCondition)
        setOpeningStatus(draft.openingStatus)
        setTurnsOpen(draft.turnsOpen)
        setActsAsDischarge(draft.actsAsDischarge)
        setPhotoBlobs(draft.photoData.map((p) => new Blob([p.buffer], { type: p.type })))
        setDraftRestored(true)
      }
      hydratedRef.current = true
    })
    return () => {
      active = false
    }
  }, [draftKey])

  // Autosave do rascunho (debounced) sempre que algum campo/foto muda.
  useEffect(() => {
    // Ao submeter (disabled=true), cancela qualquer autosave pendente: o cleanup
    // limpa o timer e o early-return impede recriar o rascunho depois do clearDraft
    // (senão um sync online > 800ms deixava o timer disparar e ressuscitar o rascunho).
    if (!draftKey || !hydratedRef.current || disabled) return
    // Não persiste um formulário "pristine" (só os valores iniciais/geocodificados,
    // sem trabalho do usuário) — evita criar rascunho em telas abandonadas e evita
    // que o "Descartar" recrie um rascunho vazio logo em seguida.
    const isPristine =
      photoBlobs.length === 0 &&
      address === (initialAddress ?? '') &&
      bairro === (initialBairro ?? '') &&
      observations === (initialObservations ?? '') &&
      type === (initialType ?? 'gate') &&
      diameterMm === String(initialDiameterMm ?? 50) &&
      material === (initialMaterial ?? 'ferro_fundido') &&
      accessCondition === (initialAccessCondition ?? '') &&
      openingStatus === (initialOpeningStatus ?? '') &&
      turnsOpen === (initialTurnsOpen ?? '') &&
      actsAsDischarge === (initialActsAsDischarge ?? false)
    if (isPristine) return
    const timer = setTimeout(async () => {
      const photoData = await Promise.all(
        photoBlobs.map(async (b) => ({ buffer: await b.arrayBuffer(), type: b.type || 'image/jpeg' })),
      )
      saveDraft({
        key: draftKey,
        type,
        diameterMm,
        material,
        observations,
        address,
        bairro,
        accessCondition,
        openingStatus,
        turnsOpen,
        actsAsDischarge,
        photoData,
        updatedAt: Date.now(),
      })
    }, 800)
    return () => clearTimeout(timer)
  }, [draftKey, disabled, type, diameterMm, material, observations, address, bairro, accessCondition, openingStatus, turnsOpen, actsAsDischarge, photoBlobs,
    initialType, initialDiameterMm, initialMaterial, initialObservations, initialAddress, initialBairro, initialAccessCondition, initialOpeningStatus, initialTurnsOpen, initialActsAsDischarge])

  function handleCapture(blob: Blob) {
    setPhotoBlobs((prev) => [...prev, blob])
  }

  function handleDiscardDraft() {
    setType(initialType ?? 'gate')
    setDiameterMm(String(initialDiameterMm ?? 50))
    setDiameterError('')
    setMaterial(initialMaterial ?? 'ferro_fundido')
    setObservations(initialObservations ?? '')
    setAddress(initialAddress ?? '')
    setBairro(initialBairro ?? '')
    setAccessCondition(initialAccessCondition ?? '')
    setOpeningStatus(initialOpeningStatus ?? '')
    setTurnsOpen(initialTurnsOpen ?? '')
    setActsAsDischarge(initialActsAsDischarge ?? false)
    setPhotoBlobs([])
    setDraftRestored(false)
    if (draftKey) clearDraft(draftKey)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (disabled || saveBlocked) return
    const diameterNum = Number(diameterMm)
    if (diameterMm === '' || Number.isNaN(diameterNum) || diameterNum < 0 || diameterNum > 2000) {
      setDiameterError('O diâmetro deve estar entre 0 e 2000 mm')
      return
    }
    onSubmit({
      latitude,
      longitude,
      address,
      bairro,
      type,
      diameterMm: Number(diameterMm),
      material,
      observations,
      accessCondition: accessCondition || undefined,
      openingStatus: openingStatus || undefined,
      turnsOpen: openingStatus === 'partially_open' && turnsOpen !== '' ? Number(turnsOpen) : undefined,
      // Só faz sentido quando totalmente fechada; caso contrário envia false
      // para limpar um valor antigo ao reabrir/editar.
      actsAsDischarge: openingStatus === 'fully_closed' ? actsAsDischarge : false,
      photoBlobs,
      photos: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="record-form mx-auto flex max-w-3xl flex-col gap-5">
      {draftRestored && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
          <RotateCcw className="size-5 shrink-0" />
          <span className="flex-1">Recuperamos um cadastro em andamento. Continue de onde parou ou comece um novo.</span>
          <button type="button" onClick={handleDiscardDraft} className="shrink-0 font-semibold text-amber-900 underline underline-offset-2">
            Descartar
          </button>
        </div>
      )}
      <fieldset disabled={disabled} className="min-w-0 rounded-2xl border border-border bg-white p-4 sm:p-6">
        <legend className="sr-only">Localização</legend>
        <div className="mb-4 flex items-center gap-3"><MapPin className="size-5 text-primary" /><h3 className="text-base font-semibold">Localização</h3></div>
        {locationNote && <div className="mb-4 rounded-xl bg-primary/5 p-3 text-sm" aria-live="polite">{locationNote}</div>}
        {Number.isFinite(latitude) && Number.isFinite(longitude) && (latitude !== 0 || longitude !== 0) && <div className="mb-4 overflow-hidden rounded-xl"><MiniMap latitude={latitude} longitude={longitude} /></div>}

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
            <LoaderCircle aria-label="Buscando endereço" className="absolute right-3 top-1/2 size-4 -translate-y-1/2 motion-safe:animate-spin text-muted-foreground" />
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-1.5">
        <Label htmlFor="bairro">Bairro</Label>
        <Input
          id="bairro"
          type="text"
          value={bairro}
          onChange={(e) => setBairro(e.target.value)}
          placeholder={addressLoading ? 'Buscando bairro…' : 'Nome do bairro'}
        />
      </div>

      </fieldset>

      <fieldset disabled={disabled} className="min-w-0 rounded-2xl border border-border bg-white p-4 sm:p-6">
        <legend className="sr-only">Fotos do registro</legend>
        <div className="mb-1 flex items-center gap-3"><Camera className="size-5 text-primary" /><h3 className="text-base font-semibold">Fotos do registro</h3><span className="ml-auto text-xs text-muted-foreground">{photoBlobs.length} selecionadas</span></div>
        <p className="mb-4 text-sm text-muted-foreground">Mostre a válvula e uma referência do local.</p>
        <PhotoCapture onCapture={handleCapture} disabled={disabled} />
        {photoBlobs.length > 0 && <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photoBlobs.map((blob, index) => <PhotoPreview key={index} blob={blob} index={index} disabled={disabled} onRemove={() => setPhotoBlobs((photos) => photos.filter((_, i) => i !== index))} />)}
        </div>}
      </fieldset>

      <fieldset disabled={disabled} className="min-w-0 rounded-2xl border border-border bg-white p-4 sm:p-6">
        <legend className="sr-only">Dados técnicos</legend>
        <div className="mb-1 flex items-center gap-3"><Wrench className="size-5 text-primary" /><h3 className="text-base font-semibold">Dados técnicos</h3></div>
        <p className="mb-5 text-sm text-muted-foreground">Identifique a rede e a condição da válvula.</p>
        <div className="grid gap-5 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="valve-type">Tipo de registro</Label>
        <Select value={type} onValueChange={(v) => setType(v as ValveType)}>
          <SelectTrigger id="valve-type" className="min-h-12 w-full"><SelectValue /></SelectTrigger>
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
        <Label htmlFor="diameter">Diâmetro nominal da rede (mm)</Label>
        <Input
          id="diameter"
          type="text"
          inputMode="numeric"
          pattern="\d*"
          value={diameterMm}
          onChange={(e) => {
            const val = e.target.value
            // Aceita apenas dígitos; vazio limpa o campo (sem virar 0)
            if (val !== '' && !/^\d+$/.test(val)) return
            setDiameterMm(val)
            setDiameterError(val !== '' && Number(val) > 2000 ? 'O diâmetro deve estar entre 0 e 2000 mm' : '')
          }}
          required
        />
        {diameterError && <span className="text-sm text-destructive">{diameterError}</span>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="pipe-material">Material da rede</Label>
        <Select value={material} onValueChange={(v) => setMaterial(v as PipeMaterial)}>
          <SelectTrigger id="pipe-material" className="min-h-12 w-full"><SelectValue /></SelectTrigger>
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
        <Label htmlFor="access-condition">Condição de acesso</Label>
        <Select
          value={accessCondition || NONE}
          onValueChange={(v) => setAccessCondition(v === NONE ? '' : (v as AccessCondition))}
        >
          <SelectTrigger id="access-condition" className="min-h-12 w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>— Não informado —</SelectItem>
            <SelectItem value="accessible">Acessível</SelectItem>
            <SelectItem value="obstructed">Obstruído / Tapado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="opening-status">Posição da válvula</Label>
        <Select
          value={openingStatus || NONE}
          onValueChange={(v) => {
            setOpeningStatus(v === NONE ? '' : (v as OpeningStatus))
            if (v !== 'partially_open') setTurnsOpen('')
          }}
        >
          <SelectTrigger id="opening-status" className="min-h-12 w-full"><SelectValue /></SelectTrigger>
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

      {openingStatus === 'fully_closed' && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="acts-as-discharge">Este registro atua como descarga?</Label>
          <Select
            value={actsAsDischarge ? 'yes' : 'no'}
            onValueChange={(v) => setActsAsDischarge(v === 'yes')}
          >
            <SelectTrigger id="acts-as-discharge" className="min-h-12 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="no">Não — fechada por manutenção</SelectItem>
              <SelectItem value="yes">Sim — descarga da rede</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor="observations">Observações</Label>
        <Textarea
          id="observations"
          value={observations}
          onChange={(e) => setObservations(e.target.value)}
          rows={3}
          placeholder="Informações adicionais…"
        />
      </div>

        </div>
      </fieldset>
      <div className="sticky bottom-0 z-10 -mx-4 border-t border-border bg-white/95 px-4 py-3 backdrop-blur-sm sm:mx-0 sm:rounded-t-xl">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-muted-foreground">{saveNote}</p>
          <Button type="submit" disabled={disabled || saveBlocked} className="h-12 w-full px-6 sm:w-auto">
            {disabled ? <LoaderCircle className="size-4 motion-safe:animate-spin" /> : <Save className="size-4" />}
            {disabled ? 'Salvando…' : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  )
}
