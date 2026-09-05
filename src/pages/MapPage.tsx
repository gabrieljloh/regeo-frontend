import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { X, Clock, FileText, Navigation } from 'lucide-react'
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
  ferro_fundido: 'Ferro Fundido', pvc: 'PVC Soldável', pvc_defofo: 'PVC DEFOFO', pvc_pba: 'PVC PBA', amianto: 'Amianto', pead: 'PEAD',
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
    <div className="relative h-full">
      {role === 'admin' && (
        <div className="pointer-events-none absolute left-1/2 top-3 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-primary/90 px-3.5 py-1.5 text-xs font-semibold text-white">
          Clique no mapa para adicionar um registro
        </div>
      )}

      {role !== 'admin' && (
        <div className="absolute bottom-20 left-3 z-10 min-w-[170px] rounded-xl bg-white/95 px-3 py-2 shadow-md">
          <div className="mb-1.5 text-xs text-foreground/70">
            Raio de busca: <strong className="text-primary">{radiusKm} km</strong>
          </div>
          <input
            type="range"
            min={1}
            max={20}
            step={1}
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            className="w-full cursor-pointer accent-primary"
          />
          <div className="mt-0.5 flex justify-between text-[0.65rem] text-muted-foreground">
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
            {/* Scrim leve — fecha ao tocar fora, mantendo o mapa visível */}
            <div onClick={() => setSelectedRecord(null)} className="absolute inset-0 z-[19] bg-black/10" />

            {/* Bottom sheet */}
            <div className="absolute inset-x-0 bottom-0 z-20 animate-in fade-in slide-in-from-bottom-8 duration-200">
              <div className="mx-auto max-w-[600px] overflow-hidden rounded-t-2xl bg-white shadow-2xl">
                {selectedRecord.photos[0] ? (
                  /* Banner com a foto */
                  <div className="relative">
                    <img
                      src={selectedRecord.photos[0]}
                      alt="Foto do registro"
                      className="h-44 w-full object-cover"
                    />
                    <div className="absolute inset-x-0 top-2 flex justify-center">
                      <div className="h-1 w-10 rounded-full bg-white/70" />
                    </div>
                    <button
                      onClick={() => setSelectedRecord(null)}
                      aria-label="Fechar"
                      className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-full bg-black/45 text-white transition-colors hover:bg-black/60"
                    >
                      <X className="size-4" />
                    </button>
                    {/* Faixa de cor por tipo na base da imagem */}
                    <div className="absolute inset-x-0 bottom-0 h-1" style={{ background: accentColor }} />
                  </div>
                ) : (
                  /* Alça (sem foto) */
                  <div className="flex justify-center pt-2.5">
                    <div className="h-1 w-10 rounded-full bg-muted-foreground/25" />
                  </div>
                )}

                <div className="px-4 pb-4 pt-3">
                  {/* Cabeçalho */}
                  <div className="flex items-start gap-3">
                    {!selectedRecord.photos[0] && (
                      <div
                        className="flex size-12 shrink-0 items-center justify-center rounded-xl"
                        style={{ background: accentColor + '18' }}
                      >
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <circle cx="12" cy="12" r="10" stroke={accentColor} strokeWidth="2" />
                          <path d="M8 12h8M12 8v8" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
                        </svg>
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-bold text-foreground">
                        {selectedRecord.address || `Válvula ${typeLabel}`}
                      </p>
                      <p className="text-xs font-semibold" style={{ color: accentColor }}>
                        Válvula {typeLabel}
                      </p>
                    </div>
                    {!selectedRecord.photos[0] && (
                      <button
                        onClick={() => setSelectedRecord(null)}
                        aria-label="Fechar"
                        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-muted-foreground/20"
                      >
                        <X className="size-4" />
                      </button>
                    )}
                  </div>

                  {/* Chips de info */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground/80">
                      ⌀ {selectedRecord.diameterMm} mm
                    </span>
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground/80">
                      {materialLabel}
                    </span>
                    {isPending && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                        <Clock className="size-3" /> Pendente
                      </span>
                    )}
                  </div>

                  {/* Botões de ação */}
                  <div className="mt-4 flex gap-2">
                    {isSynced && (
                      <button
                        onClick={() => { setSelectedRecord(null); navigate(`/records/${selectedRecord.id}`) }}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-1 py-2.5 text-sm font-bold text-white"
                        style={{ background: accentColor }}
                      >
                        <FileText className="size-4" /> Ver detalhes
                      </button>
                    )}
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${selectedRecord.latitude},${selectedRecord.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setSelectedRecord(null)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-lime-50 px-1 py-2.5 text-center text-sm font-bold text-lime-800 no-underline"
                    >
                      <Navigation className="size-4" /> Como chegar
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </>
        )
      })()}

      <p className="pointer-events-none absolute bottom-2.5 left-2 z-[1] select-none rounded bg-white/85 px-2 py-0.5 text-xs font-semibold text-black/65">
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
