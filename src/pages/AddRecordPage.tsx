import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { RecordForm } from '../components/record/RecordForm'
import { PageHeader } from '../components/layout/PageHeader'
import { useGeolocation } from '../hooks/useGeolocation'
import { useAuth } from '../contexts/AuthContext'
import { db } from '../db/db'
import { api } from '../services/api'
import { reverseGeocode } from '../services/geocoding'
import type { PendingRecord } from '../types'
import { supabase } from '../services/supabase'
import { syncPendingRecords } from '../services/sync'

type FormData = Omit<PendingRecord, 'localId' | 'status' | 'authorId' | 'authorName' | 'editHistory'>

export function AddRecordPage() {
  const { role } = useAuth()
  const [searchParams] = useSearchParams()
  const { latitude, longitude, loading, error } = useGeolocation()
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [address, setAddress] = useState('')
  const [addressLoading, setAddressLoading] = useState(false)
  const geocodedRef = useRef(false)

  const paramLat = searchParams.get('lat')
  const paramLng = searchParams.get('lng')
  const adminLat = paramLat ? parseFloat(paramLat) : null
  const adminLng = paramLng ? parseFloat(paramLng) : null

  const coordLat = role === 'admin' ? adminLat : latitude
  const coordLng = role === 'admin' ? adminLng : longitude

  useEffect(() => {
    if (coordLat == null || coordLng == null || geocodedRef.current) return
    geocodedRef.current = true
    setAddressLoading(true)
    reverseGeocode(coordLat, coordLng)
      .then(setAddress)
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
        accessCondition: data.accessCondition,
        openingStatus: data.openingStatus,
        turnsOpen: data.turnsOpen,
      })
      for (let i = 0; i < data.photoBlobs.length; i++) {
        await api.uploadPhoto(created.id, data.photoBlobs[i], i)
      }
      navigate('/')
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Erro ao salvar registro. Verifique a conexão e tente novamente.')
      setSubmitting(false)
    }
  }

  async function handleSubmitTechnician(data: FormData) {
    setSubmitting(true)
    setSubmitError(null)
    try {
      const { data: { user } } = await supabase.auth.getUser()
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
      // Online: aguarda o sync e mostra o erro real se falhar (o registro já
      // está salvo localmente). Offline: dispara em segundo plano e segue.
      if (navigator.onLine) {
        try {
          await syncPendingRecords()
        } catch (syncErr) {
          setSubmitError(`Falha na sincronização: ${syncErr instanceof Error ? `${syncErr.name}: ${syncErr.message}` : String(syncErr)}`)
          setSubmitting(false)
          return
        }
      } else {
        syncPendingRecords().catch(() => {})
      }
      navigate('/')
    } catch (err) {
      setSubmitError(err instanceof Error ? `${err.name}: ${err.message}` : 'Erro ao salvar registro. Tente novamente.')
      setSubmitting(false)
    }
  }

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
      <div className="pb-20">
        <PageHeader
          title="Novo Registro"
          onBack={() => navigate('/')}
          backLabel="Voltar ao mapa"
          subtitle={`Local: ${adminLat.toFixed(6)}, ${adminLng.toFixed(6)}`}
        />
        <div className="p-4">
          {submitError && (
            <p role="alert" className="mb-4 text-sm text-destructive">{submitError}</p>
          )}
          <RecordForm
            latitude={adminLat}
            longitude={adminLng}
            initialAddress={address}
            addressLoading={addressLoading}
            onSubmit={handleSubmitAdmin}
            disabled={submitting}
          />
        </div>
      </div>
    )
  }

  const gpsStatusMsg = loading
    ? 'Buscando localização GPS…'
    : error
    ? `GPS indisponível: ${error}. Localização será registrada como (0, 0).`
    : null

  return (
    <div className="pb-20">
      <PageHeader
        title="Novo Registro"
        onBack={() => navigate('/')}
        backLabel="Voltar ao mapa"
        subtitle={gpsStatusMsg ? <span aria-live="polite">{gpsStatusMsg}</span> : undefined}
      />
      <div className="p-4">
        {submitError && (
          <p role="alert" aria-live="polite" className="mb-4 text-sm text-destructive">{submitError}</p>
        )}
        <RecordForm
          latitude={latitude ?? 0}
          longitude={longitude ?? 0}
          initialAddress={address}
          addressLoading={addressLoading}
          onSubmit={handleSubmitTechnician}
          disabled={submitting}
        />
      </div>
    </div>
  )
}
