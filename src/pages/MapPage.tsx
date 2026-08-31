import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { MapView } from '../components/map/MapView'
import { useGeolocation } from '../hooks/useGeolocation'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../services/api'
import { db } from '../db/db'
import type { WaterRecord } from '../types'

const TYPE_LABELS: Record<string, string> = {
  gate: 'Gaveta', butterfly: 'Borboleta', ball: 'Esfera', check: 'Retenção', other: 'Outro',
}
const MATERIAL_LABELS: Record<string, string> = {
  ferro_fundido: 'Ferro Fundido', pvc: 'PVC', amianto: 'Amianto', pead: 'PEAD', other: 'Outro',
}
const TYPE_COLOR: Record<string, string> = {
  gate: '#1565c0', butterfly: '#6a1b9a', ball: '#00695c', check: '#2e7d32', other: '#4e342e',
}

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
  const [selectedRecord, setSelectedRecord] = useState<WaterRecord | null>(null)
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
    setSelectedRecord(r)
  }, [])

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

      {selectedRecord && (() => {
        const accentColor = TYPE_COLOR[selectedRecord.type] ?? '#1565c0'
        const typeLabel = TYPE_LABELS[selectedRecord.type] ?? selectedRecord.type
        const materialLabel = MATERIAL_LABELS[selectedRecord.material] ?? selectedRecord.material
        const isPending = selectedRecord.status === 'pending' || selectedRecord.status === 'error'
        const isSynced = !selectedRecord.id.startsWith('local-')
        return (
          <>
            <div
              onClick={() => setSelectedRecord(null)}
              style={{ position: 'absolute', inset: 0, zIndex: 19 }}
            />
            <div style={{
              position: 'absolute',
              bottom: 80,
              left: 12,
              right: 12,
              zIndex: 20,
              background: '#fff',
              borderRadius: 20,
              boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
              overflow: 'hidden',
            }}>
              {/* Faixa de cor por tipo */}
              <div style={{ height: 4, background: accentColor }} />

              <div style={{ padding: '0.625rem 0.75rem 0.75rem' }}>
                {/* Cabeçalho */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.375rem' }}>
                  <div style={{ flex: 1, minWidth: 0, paddingRight: '0.5rem' }}>
                    <p style={{ fontWeight: 700, fontSize: '0.9rem', color: '#212121', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {selectedRecord.address || `Válvula ${typeLabel}`}
                    </p>
                    <p style={{ fontSize: '0.72rem', color: accentColor, fontWeight: 600, marginTop: 1 }}>
                      Válvula {typeLabel}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedRecord(null)}
                    style={{
                      background: '#f5f5f5',
                      border: 'none',
                      borderRadius: '50%',
                      width: 24,
                      height: 24,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      color: '#757575',
                      fontSize: '0.7rem',
                      flexShrink: 0,
                    }}
                  >
                    ✕
                  </button>
                </div>

                {/* Info técnica */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  marginBottom: isPending ? '0.25rem' : '0.5rem',
                  fontSize: '0.75rem',
                  color: '#616161',
                }}>
                  <span>⌀ {selectedRecord.diameterMm} mm</span>
                  <span style={{ color: '#bdbdbd' }}>·</span>
                  <span>{materialLabel}</span>
                </div>

                {isPending && (
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    background: '#fff8e1',
                    color: '#e65100',
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    padding: '2px 7px',
                    borderRadius: 999,
                    marginBottom: '0.5rem',
                  }}>
                    ⏳ Pendente de sincronização
                  </div>
                )}

                {/* Divisor */}
                <div style={{ height: 1, background: '#f0f0f0', marginBottom: '0.5rem' }} />

                {/* Botões de ação */}
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {isSynced && (
                    <button
                      onClick={() => { setSelectedRecord(null); navigate(`/records/${selectedRecord.id}`) }}
                      style={{
                        flex: 1,
                        background: accentColor,
                        color: '#fff',
                        borderRadius: 10,
                        padding: '0.5rem 0.25rem',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                      }}
                    >
                      📋 Ver detalhes
                    </button>
                  )}
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${selectedRecord.latitude},${selectedRecord.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setSelectedRecord(null)}
                    style={{
                      flex: 1,
                      background: '#f1f8e9',
                      color: '#33691e',
                      borderRadius: 10,
                      padding: '0.5rem 0.25rem',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      textAlign: 'center',
                      textDecoration: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                    }}
                  >
                    🗺️ Como chegar
                  </a>
                </div>
              </div>
            </div>
          </>
        )
      })()}

      <p style={{
        position: 'absolute',
        bottom: 10,
        left: 8,
        margin: 0,
        fontSize: '0.72rem',
        fontWeight: 600,
        color: 'rgba(0,0,0,0.65)',
        letterSpacing: '0.01em',
        pointerEvents: 'none',
        userSelect: 'none',
        zIndex: 1,
        background: 'rgba(255,255,255,0.85)',
        padding: '3px 8px',
        borderRadius: 4,
      }}>
        Desenvolvido por: Gabriel Jorge Lóh - 2026
      </p>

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
