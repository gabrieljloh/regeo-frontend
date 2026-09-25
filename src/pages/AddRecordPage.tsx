import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useOnline } from '../hooks/useOnline'
import { MapPin, CheckCircle2, Wifi, WifiOff } from 'lucide-react'
import { RecordForm } from '../components/record/RecordForm'
import { PageHeader } from '../components/layout/PageHeader'
import { useGeolocation } from '../hooks/useGeolocation'
import { useAuth } from '../contexts/AuthContext'
import { db } from '../db/db'
import { api } from '../services/api'
import { reverseGeocode } from '../services/geocoding'
import type { PendingRecord } from '../types'
import { syncPendingRecords } from '../services/sync'
import { clearDraft } from '../lib/recordDraft'

type FormData = Omit<PendingRecord, 'localId' | 'status' | 'authorId' | 'authorName' | 'editHistory'>

export function AddRecordPage() {
  const { role, session } = useAuth()
  const online = useOnline()
  const [saved, setSaved] = useState<string | null>(null)
  const [searchParams] = useSearchParams()
  const { latitude, longitude, loading, error, accuracy } = useGeolocation()
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [address, setAddress] = useState('')
  const [bairro, setBairro] = useState('')
  const [addressLoading, setAddressLoading] = useState(false)
  const geocodedRef = useRef(false)

  const paramLat = searchParams.get('lat')
  const paramLng = searchParams.get('lng')
  const adminLat = paramLat ? parseFloat(paramLat) : null
  const adminLng = paramLng ? parseFloat(paramLng) : null

  const coordLat = role === 'admin' ? adminLat : latitude
  const coordLng = role === 'admin' ? adminLng : longitude

  // Rascunho por usuário (fluxo técnico): sobrevive à WebView ser morta ao abrir
  // a câmera em aparelhos com pouca RAM. Um cadastro em andamento por vez.
  const techDraftKey = `add:${session?.user?.id ?? 'anon'}`

  useEffect(() => {
    if (coordLat == null || coordLng == null || geocodedRef.current) return
    geocodedRef.current = true
    setAddressLoading(true)
    reverseGeocode(coordLat, coordLng)
      .then(({ address, bairro }) => {
        setAddress(address)
        setBairro(bairro)
      })
      .catch(() => {})
      .finally(() => setAddressLoading(false))
  }, [coordLat, coordLng])

  async function handleSubmitAdmin(data: FormData) {
    if (adminLat == null || adminLng == null) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const created = await api.createRecord({
        latitude: adminLat,
        longitude: adminLng,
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
        await api.uploadPhoto(created.id, data.photoBlobs[i], i)
      }
      setSaved('Registro enviado ao servidor.')
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Erro ao salvar registro. Verifique a conexão e tente novamente.')
      setSubmitting(false)
    }
  }

  async function handleSubmitTechnician(data: FormData) {
    setSubmitting(true)
    setSubmitError(null)
    try {
      const user = session?.user
      if (!user) throw new Error('Entre na sua conta para salvar o registro.')
      // Converte os Blobs para ArrayBuffer: Blob guardado no IndexedDB corrompe
      // no iOS (WebKit). O buffer é reconstruído em Blob na hora do sync.
      const photoData = await Promise.all(
        data.photoBlobs.map(async (b) => ({ buffer: await b.arrayBuffer(), type: b.type || 'image/jpeg' })),
      )
      await db.pendingRecords.add({
        ...data,
        photoBlobs: [],
        photoData,
        uuid: crypto.randomUUID(),
        status: 'pending',
        authorId: user?.id ?? '',
        authorName: user?.email ?? '',
        editHistory: [],
      })
      // Registro já está salvo localmente (fonte da verdade); o rascunho pode ir.
      await clearDraft(techDraftKey)
      // Online: aguarda o sync e mostra o erro real se falhar (o registro já
      // está salvo localmente). Offline: dispara em segundo plano e segue.
      if (navigator.onLine) {
        try {
          await syncPendingRecords()
        } catch (syncErr) {
          console.error(syncErr)
          setSaved('Registro salvo no dispositivo. O envio está pendente; acompanhe pela lista.')
          return
        }
      }
      setSaved(navigator.onLine ? 'Registro enviado ao servidor.' : 'Registro salvo no dispositivo. Será enviado quando a conexão voltar.')
    } catch (err) {
      setSubmitError(err instanceof Error ? `${err.name}: ${err.message}` : 'Erro ao salvar registro. Tente novamente.')
      setSubmitting(false)
    }
  }

  if (saved) return (
    <div className="mx-auto flex min-h-[65dvh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center" role="status">
      <div className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary"><CheckCircle2 className="size-8" /></div>
      <h2 className="text-xl font-semibold">Registro salvo</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">{saved}</p>
      <Link to="/list" className="flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-5 font-semibold text-white">Ver registros</Link>
      <Link to="/" className="flex min-h-12 items-center text-sm font-medium text-primary">Voltar ao mapa</Link>
    </div>
  )

  if (role === 'admin') {
    if (adminLat == null || adminLng == null) {
      return (
        <div className="px-4 py-8 text-center text-muted-foreground">
          <MapPin className="mx-auto mb-3 size-8 text-primary" />
          <p className="mb-2 font-semibold text-foreground">Nenhuma localização selecionada</p>
          <p className="mb-6 text-sm">Clique no mapa na posição onde deseja cadastrar o registro.</p>
          <Link
            to="/"
            className="inline-block rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90"
          >
            Ir para o mapa
          </Link>
        </div>
      )
    }

    return (
      <div className="min-h-full bg-muted/30">
        <PageHeader
          title="Novo Registro"
          onBack={() => navigate('/')}
          backLabel="Voltar ao mapa"
          subtitle="Cadastre uma válvula no ponto selecionado."
        />
        <div className="mx-auto max-w-3xl px-4 pt-5">
          {submitError && (
            <p role="alert" className="mb-4 text-sm text-destructive">{submitError}</p>
          )}
          <RecordForm
            latitude={adminLat}
            longitude={adminLng}
            initialAddress={address}
            initialBairro={bairro}
            addressLoading={addressLoading}
            onSubmit={handleSubmitAdmin}
            disabled={submitting}
            saveBlocked={!online}
            saveNote={online ? 'Cadastro online · administrador' : 'Conecte-se à internet para salvar.'}
            locationNote={<><p className="font-medium text-primary">Ponto selecionado no mapa</p><p className="mt-1 font-mono text-xs">{adminLat.toFixed(6)}, {adminLng.toFixed(6)}</p></>}
          />
        </div>
      </div>
    )
  }

  const gpsStatusMsg = loading
    ? 'Buscando localização GPS…'
    : error
    ? 'GPS indisponível. Permita a localização para salvar.'
    : null

  return (
    <div className="min-h-full bg-muted/30">
      <PageHeader
        title="Novo Registro"
        onBack={() => navigate('/')}
        backLabel="Voltar ao mapa"
        subtitle="Registre as condições encontradas em campo."
      />
      <div className="mx-auto max-w-3xl px-4 pt-5">
        {submitError && (
          <p role="alert" aria-live="polite" className="mb-4 text-sm text-destructive">{submitError}</p>
        )}
        <RecordForm
          latitude={latitude ?? 0}
          longitude={longitude ?? 0}
          initialAddress={address}
          initialBairro={bairro}
          addressLoading={addressLoading}
          onSubmit={handleSubmitTechnician}
          disabled={submitting}
          draftKey={techDraftKey}
          saveBlocked={latitude == null || longitude == null}
          saveNote={latitude == null || longitude == null ? 'Aguardando localização para salvar.' : online ? 'Ao salvar, o registro será enviado ao servidor.' : 'Sem conexão · o registro ficará salvo neste dispositivo.'}
          locationNote={<><div className="flex items-center justify-between gap-2"><span className="font-medium text-primary">{gpsStatusMsg || 'Localização GPS obtida'}</span>{online ? <Wifi className="size-4 shrink-0" aria-label="Com conexão" /> : <WifiOff className="size-4 shrink-0" aria-label="Sem conexão" />}</div>{latitude != null && longitude != null && <p className="mt-1 text-xs text-muted-foreground">{latitude.toFixed(6)}, {longitude.toFixed(6)}{accuracy != null && ` · Precisão aproximada: ${Math.round(accuracy)} m`}</p>}</>}
        />
      </div>
    </div>
  )
}
