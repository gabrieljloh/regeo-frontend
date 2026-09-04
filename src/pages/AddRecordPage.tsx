import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { RecordForm } from '../components/record/RecordForm'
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
        <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#757575' }}>
          <p style={{ fontSize: '1.5rem', marginBottom: '0.75rem' }}>📍</p>
          <p style={{ fontWeight: 600, color: '#212121', marginBottom: '0.5rem' }}>
            Nenhuma localização selecionada
          </p>
          <p style={{ fontSize: '0.875rem', marginBottom: '1.5rem' }}>
            Clique no mapa na posição onde deseja cadastrar o registro.
          </p>
          <Link
            to="/"
            style={{
              display: 'inline-block',
              background: '#1565c0',
              color: '#fff',
              padding: '0.625rem 1.25rem',
              borderRadius: 8,
              fontWeight: 600,
              textDecoration: 'none',
              fontSize: '0.9rem',
            }}
          >
            Ir para o mapa
          </Link>
        </div>
      )
    }

    return (
      <div style={{ paddingBottom: '5rem' }}>
        <div style={{ background: '#1976d2', padding: '1rem 1rem 1.5rem', color: '#fff' }}>
          <button
            onClick={() => navigate('/')}
            style={{
              background: 'rgba(255,255,255,0.2)',
              color: '#fff',
              padding: '0.375rem 0.75rem',
              borderRadius: 8,
              fontSize: '0.85rem',
              marginBottom: '0.75rem',
            }}
          >
            ← Voltar ao mapa
          </button>
          <h2 style={{ color: '#fff', fontSize: '1.2rem' }}>Novo Registro</h2>
          <p style={{ opacity: 0.85, fontSize: '0.8rem', marginTop: 2 }}>
            Local: {adminLat.toFixed(6)}, {adminLng.toFixed(6)}
          </p>
        </div>
        <div style={{ padding: '1rem' }}>
          {submitError && (
            <p role="alert" style={{ color: '#c62828', marginBottom: '1rem', fontSize: '0.875rem' }}>
              {submitError}
            </p>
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
    <div style={{ paddingBottom: '5rem' }}>
      <div style={{ background: '#1976d2', padding: '1rem 1rem 1.5rem', color: '#fff' }}>
        <button
          onClick={() => navigate('/')}
          style={{
            background: 'rgba(255,255,255,0.2)',
            color: '#fff',
            padding: '0.375rem 0.75rem',
            borderRadius: 8,
            fontSize: '0.85rem',
            marginBottom: '0.75rem',
          }}
        >
          ← Voltar ao mapa
        </button>
        <h2 style={{ color: '#fff', fontSize: '1.2rem' }}>Novo Registro</h2>
        {gpsStatusMsg && (
          <p aria-live="polite" style={{ opacity: 0.85, fontSize: '0.8rem', marginTop: 4 }}>
            {gpsStatusMsg}
          </p>
        )}
      </div>
      <div style={{ padding: '1rem' }}>
        {submitError && (
          <p role="alert" aria-live="polite" style={{ color: '#c62828', marginBottom: '1rem', fontSize: '0.875rem' }}>
            {submitError}
          </p>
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
