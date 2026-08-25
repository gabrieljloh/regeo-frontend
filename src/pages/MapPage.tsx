import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { MapView } from '../components/map/MapView'
import { useGeolocation } from '../hooks/useGeolocation'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../services/api'
import { db } from '../db/db'
import type { WaterRecord } from '../types'

export function MapPage() {
  const { role } = useAuth()
  const { latitude, longitude } = useGeolocation()
  const [syncedRecords, setSyncedRecords] = useState<WaterRecord[]>([])
  const [pendingRecords, setPendingRecords] = useState<WaterRecord[]>([])
  const navigate = useNavigate()
  const location = useLocation()

  const fetchRecords = useCallback(() => {
    if (role === 'admin') {
      api.getAllRecords()
        .then(setSyncedRecords)
        .catch((err) => console.error('Erro ao buscar registros:', err))
    } else {
      if (latitude == null || longitude == null) return
      api.getNearbyRecords(latitude, longitude)
        .then(setSyncedRecords)
        .catch((err) => console.error('Erro ao buscar registros da API:', err))
    }
  }, [role, latitude, longitude])

  useEffect(() => {
    fetchRecords()
  }, [fetchRecords, location.key])

  useEffect(() => {
    if (role === 'admin') return
    db.pendingRecords.toArray().then((rows) =>
      setPendingRecords(
        rows.map((r) => ({
          id: `local-${r.localId}`,
          latitude: r.latitude,
          longitude: r.longitude,
          type: r.type,
          diameterMm: r.diameterMm,
          material: r.material,
          observations: r.observations ?? '',
          status: r.status,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
          authorId: r.authorId,
          authorName: r.authorName,
          editHistory: r.editHistory,
          photos: [],
        }))
      )
    )
  }, [role, location.key])

  const allRecords = [...syncedRecords, ...pendingRecords]
  const userLocation =
    latitude != null && longitude != null ? { lat: latitude, lng: longitude } : null

  function handleMapClick(lngLat: { lng: number; lat: number }) {
    navigate(`/add?lat=${lngLat.lat.toFixed(7)}&lng=${lngLat.lng.toFixed(7)}`)
  }

  return (
    <div style={{ height: '100%' }}>
      {role === 'admin' && (
        <div style={{
          position: 'absolute',
          top: 12,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 10,
          background: 'rgba(21,101,192,0.92)',
          color: '#fff',
          fontSize: '0.75rem',
          fontWeight: 600,
          padding: '6px 14px',
          borderRadius: 999,
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
        }}>
          Clique no mapa para adicionar um registro
        </div>
      )}
      <MapView
        records={allRecords}
        userLocation={userLocation}
        onRecordClick={(r) => {
          if (r.id.startsWith('local-')) return
          navigate(`/records/${r.id}`)
        }}
        onMapClick={role === 'admin' ? handleMapClick : undefined}
      />
    </div>
  )
}
