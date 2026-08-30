import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { MapView } from '../components/map/MapView'
import { useGeolocation } from '../hooks/useGeolocation'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../services/api'
import { db } from '../db/db'
import type { WaterRecord } from '../types'

const RECORDS_CACHE_KEY = 'regeo_synced_records'

function loadCachedRecords(): WaterRecord[] {
  try {
    const raw = localStorage.getItem(RECORDS_CACHE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function cacheRecords(records: WaterRecord[]) {
  try { localStorage.setItem(RECORDS_CACHE_KEY, JSON.stringify(records)) } catch {}
}

export function MapPage() {
  const { role } = useAuth()
  const { latitude, longitude } = useGeolocation()
  const [syncedRecords, setSyncedRecords] = useState<WaterRecord[]>(loadCachedRecords)
  const [pendingRecords, setPendingRecords] = useState<WaterRecord[]>([])
  const [radiusKm, setRadiusKm] = useState(5)
  const [debouncedRadiusKm, setDebouncedRadiusKm] = useState(5)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedRadiusKm(radiusKm), 600)
    return () => clearTimeout(timer)
  }, [radiusKm])

  const fetchRecords = useCallback(() => {
    if (role === 'admin') {
      api.getAllRecords()
        .then((records) => { setSyncedRecords(records); cacheRecords(records) })
        .catch((err) => console.error('Erro ao buscar registros:', err))
    } else {
      if (latitude == null || longitude == null) return
      api.getNearbyRecords(latitude, longitude, debouncedRadiusKm * 1000)
        .then((records) => { setSyncedRecords(records); cacheRecords(records) })
        .catch((err) => console.error('Erro ao buscar registros da API:', err))
    }
  }, [role, latitude, longitude, debouncedRadiusKm])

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

  const navState = location.state as { focusLat?: number; focusLng?: number } | null
  const focusLocation =
    navState?.focusLat != null && navState?.focusLng != null
      ? { lat: navState.focusLat, lng: navState.focusLng }
      : undefined

  const handleRecordClick = useCallback((r: WaterRecord) => {
    if (r.id.startsWith('local-')) return
    navigate(`/records/${r.id}`)
  }, [navigate])

  function handleMapClick(lngLat: { lng: number; lat: number }) {
    navigate(`/add?lat=${lngLat.lat.toFixed(7)}&lng=${lngLat.lng.toFixed(7)}`)
  }

  return (
    <div style={{ height: '100%', position: 'relative' }}>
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

      {role !== 'admin' && (
        <div style={{
          position: 'absolute',
          bottom: 80,
          left: 12,
          zIndex: 10,
          background: 'rgba(255,255,255,0.95)',
          borderRadius: 10,
          padding: '8px 12px',
          boxShadow: '0 1px 4px rgba(0,0,0,0.25)',
          minWidth: 170,
        }}>
          <div style={{ fontSize: '0.72rem', color: '#555', marginBottom: 6 }}>
            Raio de busca:{' '}
            <strong style={{ color: '#1565c0' }}>{radiusKm} km</strong>
          </div>
          <input
            type="range"
            min={1}
            max={20}
            step={1}
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            style={{ width: '100%', accentColor: '#1565c0', cursor: 'pointer' }}
          />
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '0.65rem',
            color: '#999',
            marginTop: 2,
          }}>
            <span>1 km</span>
            <span>20 km</span>
          </div>
        </div>
      )}

      <MapView
        records={allRecords}
        userLocation={userLocation}
        onRecordClick={handleRecordClick}
        onMapClick={role === 'admin' ? handleMapClick : undefined}
        focusLocation={focusLocation}
      />
    </div>
  )
}
