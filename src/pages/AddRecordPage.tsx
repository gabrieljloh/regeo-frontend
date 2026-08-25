import { useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { RecordForm } from '../components/record/RecordForm'
import { useGeolocation } from '../hooks/useGeolocation'
import { useAuth } from '../contexts/AuthContext'
import { db } from '../db/db'
import { api } from '../services/api'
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

  const paramLat = searchParams.get('lat')
  const paramLng = searchParams.get('lng')
  const adminLat = paramLat ? parseFloat(paramLat) : null
  const adminLng = paramLng ? parseFloat(paramLng) : null

  async function handleSubmitAdmin(data: FormData) {
    if (adminLat == null || adminLng == null) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      await api.createRecord({
        latitude: adminLat,
        longitude: adminLng,
        type: data.type,
        diameterMm: data.diameterMm,
        material: data.material,
        observations: data.observations,
      })
      navigate('/')
    } catch {
      setSubmitError('Erro ao salvar registro. Verifique a conexão e tente novamente.')
      setSubmitting(false)
    }
  }

  async function handleSubmitTechnician(data: FormData) {
    setSubmitting(true)
    setSubmitError(null)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      await db.pendingRecords.add({
        ...data,
        status: 'pending',
        authorId: user?.id ?? '',
        authorName: user?.email ?? '',
        editHistory: [],
      })
      syncPendingRecords().catch(() => {})
      navigate('/')
    } catch {
      setSubmitError('Erro ao salvar registro. Tente novamente.')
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
      <div style={{ padding: '1rem' }}>
        <h1>Novo Registro</h1>
        <div style={{
          background: '#e3f2fd',
          borderRadius: 8,
          padding: '0.625rem 0.875rem',
          marginBottom: '1rem',
          fontSize: '0.8rem',
          color: '#1565c0',
          fontWeight: 500,
        }}>
          Local: {adminLat.toFixed(6)}, {adminLng.toFixed(6)}
        </div>
        {submitError && (
          <p role="alert" style={{ color: '#c62828', marginBottom: '1rem', fontSize: '0.875rem' }}>
            {submitError}
          </p>
        )}
        <RecordForm
          latitude={adminLat}
          longitude={adminLng}
          onSubmit={handleSubmitAdmin}
          disabled={submitting}
        />
      </div>
    )
  }

  const gpsStatusMsg = loading
    ? 'Buscando localização GPS…'
    : error
    ? `GPS indisponível: ${error}. Localização será registrada como (0, 0).`
    : null

  return (
    <div style={{ padding: '1rem' }}>
      <h1>Novo Registro</h1>
      {gpsStatusMsg && (
        <p aria-live="polite" style={{ color: loading ? '#555' : '#c62828', marginBottom: '1rem', fontSize: '0.875rem' }}>
          {gpsStatusMsg}
        </p>
      )}
      {submitError && (
        <p role="alert" aria-live="polite" style={{ color: '#c62828', marginBottom: '1rem', fontSize: '0.875rem' }}>
          {submitError}
        </p>
      )}
      <RecordForm
        latitude={latitude ?? 0}
        longitude={longitude ?? 0}
        onSubmit={handleSubmitTechnician}
        disabled={submitting}
      />
    </div>
  )
}
