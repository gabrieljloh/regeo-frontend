import { useEffect, useState, useCallback, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { X, Clock, FileText, Navigation, Search, MapPin, SlidersHorizontal, WifiOff, Check } from 'lucide-react'
import { MapView } from '../components/map/MapView'
import { MiniMap } from '../components/map/MiniMap'
import { useRecordCollection } from '../hooks/useRecordCollection'
import { useAuth } from '../contexts/AuthContext'
import { useOnline } from '../hooks/useOnline'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../components/ui/dialog'
import { Button } from '../components/ui/button'
import type { WaterRecord } from '../types'

const TYPE_LABELS: Record<string, string> = {
  gate: 'Gaveta', butterfly: 'Borboleta', ball: 'Esfera', check: 'Retenção', other: 'Outro',
}
const MATERIAL_LABELS: Record<string, string> = {
  ferro_fundido: 'Ferro Fundido', pvc: 'PVC Soldável', pvc_defofo: 'PVC DEFOFO', pvc_pba: 'PVC PBA', amianto: 'Amianto', pead: 'PEAD',
}
const RECORDS_CACHE_KEY = 'regeo_synced_records'

export function MapPage() {
  const { role } = useAuth()
  const [radiusKm, setRadiusKm] = useState(5)
  const [debouncedRadiusKm, setDebouncedRadiusKm] = useState(5)
  const [selectedRecord, setSelectedRecord] = useState<WaterRecord | null>(null)
  const online = useOnline()
  const [query, setQuery] = useState('')
  const [showRadius, setShowRadius] = useState(false)
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null)
  const [searchFocus, setSearchFocus] = useState<{ lat: number; lng: number } | undefined>()
  const navigate = useNavigate()
  const location = useLocation()

  // Admin ignora o raio (busca tudo); técnico usa o raio do slider (com debounce).
  const { records: allRecords, retry, userLocation } = useRecordCollection(debouncedRadiusKm * 1000, { cacheKey: RECORDS_CACHE_KEY })

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedRadiusKm(radiusKm), 600)
    return () => clearTimeout(timer)
  }, [radiusKm])

  // Rebusca registros do servidor ao voltar para o mapa (ex.: após cadastrar).
  const mounted = useRef(false)
  useEffect(() => {
    if (mounted.current) retry()
    else mounted.current = true
  }, [location.key, retry])

  const navState = location.state as { focusLat?: number; focusLng?: number } | null
  const focusLocation =
    navState?.focusLat != null && navState?.focusLng != null
      ? { lat: navState.focusLat, lng: navState.focusLng }
      : undefined

  const handleRecordClick = useCallback((r: WaterRecord) => {
    setSelectedRecord(r)
    setQuery('')
  }, [])

  function handleMapClick(lngLat: { lng: number; lat: number }) {
    setSelectedRecord(null)
    setPoint(lngLat)
  }

  const searchResults = query.trim() ? allRecords.filter((r) => `${r.address ?? ''} ${TYPE_LABELS[r.type] ?? ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(query.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())).slice(0, 6) : []

  return (
    <div className="relative h-full">
      <div className="absolute left-3 right-16 top-3 z-10 max-w-md rounded-2xl border border-border bg-white shadow-sm">
        <div className="flex items-center gap-2 px-3"><Search className="size-5 shrink-0 text-primary" /><input aria-label="Buscar registro por endereço" placeholder="Buscar registro por endereço" value={query} onChange={(e) => setQuery(e.target.value)} className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary" />{query && <button onClick={() => setQuery('')} aria-label="Limpar busca" className="flex size-11 shrink-0 items-center justify-center"><X className="size-4" /></button>}</div>
        {query.trim() && <div className="max-h-64 overflow-y-auto border-t border-border p-2"><p className="px-2 py-1 text-xs text-muted-foreground">Nos registros carregados</p>{searchResults.length ? searchResults.map((r) => <button key={r.id} onClick={() => { setSearchFocus({ lat: r.latitude, lng: r.longitude }); handleRecordClick(r) }} className="flex min-h-12 w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-primary/5"><MapPin className="size-4 shrink-0 text-primary" /><span className="truncate">{r.address || `Válvula ${TYPE_LABELS[r.type] ?? 'Outro'}`}</span></button>) : <p role="status" className="p-2 text-sm text-muted-foreground">Nenhum registro corresponde à busca.</p>}</div>}
      </div>
      {!online && <div className="absolute left-3 top-[76px] z-10 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900"><WifiOff className="size-4" /> Sem conexão · mapa pode estar incompleto</div>}
      {role === 'admin' && <div className={`pointer-events-none absolute left-3 z-10 rounded-lg bg-white/95 px-3 py-2 text-xs text-muted-foreground ${online ? 'top-[76px]' : 'top-[116px]'}`}>Selecione um ponto no mapa para cadastrar.</div>}
      {role !== 'admin' && !selectedRecord && <div className="absolute bottom-14 left-3 z-10 rounded-xl border border-border bg-white p-2 shadow-sm"><button onClick={() => setShowRadius(!showRadius)} aria-expanded={showRadius} className="flex min-h-11 items-center gap-2 px-2 text-sm font-medium text-primary"><SlidersHorizontal className="size-4" /> Raio: {radiusKm} km</button>{showRadius && <div className="w-48 px-2 pb-2"><input aria-label="Raio de busca em quilômetros" type="range" min={1} max={20} step={1} value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))} className="h-11 w-full accent-primary" /><div className="flex justify-between text-xs text-muted-foreground"><span>1 km</span><span>20 km</span></div></div>}</div>}

      {selectedRecord && <section aria-label="Prévia do registro" className="absolute inset-x-3 bottom-3 z-20 mx-auto max-w-xl rounded-2xl border border-border bg-white p-4 shadow-lg">
        <div className="flex items-start gap-3">
          {selectedRecord.photos[0] ? <img src={selectedRecord.photos[0]} alt="Foto do registro" className="size-20 shrink-0 rounded-xl object-cover" /> : <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary/5 text-primary"><MapPin className="size-6" /></div>}
          <div className="min-w-0 flex-1"><p className="text-xs font-medium text-primary">Válvula {TYPE_LABELS[selectedRecord.type] ?? 'Outro'}</p><h2 className="mt-1 line-clamp-2 text-base font-semibold">{selectedRecord.address || 'Endereço não informado'}</h2><p className="mt-1 text-xs text-muted-foreground">{selectedRecord.diameterMm} mm · {MATERIAL_LABELS[selectedRecord.material] ?? selectedRecord.material}</p></div>
          <button onClick={() => setSelectedRecord(null)} aria-label="Fechar prévia" className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"><X className="size-5" /></button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs"><span className={`inline-flex items-center gap-1 ${selectedRecord.status === 'synced' ? 'text-muted-foreground' : 'text-amber-700'}`}>{selectedRecord.status === 'synced' ? <Check className="size-3.5" /> : <Clock className="size-3.5" />}{selectedRecord.status === 'synced' ? 'Sincronizado' : selectedRecord.status === 'error' ? 'Falha no envio' : 'Salvo no dispositivo'}</span>{selectedRecord.distance_meters != null && <span className="text-muted-foreground">{selectedRecord.distance_meters < 1000 ? `${Math.round(selectedRecord.distance_meters)} m` : `${(selectedRecord.distance_meters / 1000).toFixed(1)} km`} de você</span>}</div>
        <div className="mt-4 grid grid-cols-2 gap-2"><Button className="h-12" onClick={() => navigate(selectedRecord.id.startsWith('local-') ? '/list' : `/records/${selectedRecord.id}`)}><FileText className="size-4" />{selectedRecord.id.startsWith('local-') ? 'Ver na lista' : 'Ver detalhes'}</Button><a href={`https://www.google.com/maps/dir/?api=1&destination=${selectedRecord.latitude},${selectedRecord.longitude}`} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-lg border border-border text-sm font-medium text-primary"><Navigation className="size-4" /> Como chegar</a></div>
      </section>}
      <Dialog open={point !== null} onOpenChange={(open) => { if (!open) setPoint(null) }}><DialogContent><DialogHeader><DialogTitle>Cadastrar neste ponto?</DialogTitle><DialogDescription>Confira a posição selecionada antes de preencher o registro.</DialogDescription></DialogHeader>{point && <div className="overflow-hidden rounded-xl"><MiniMap latitude={point.lat} longitude={point.lng} /></div>}{point && <div className="flex items-center gap-3 rounded-xl bg-primary/5 p-4"><MapPin className="size-5 text-primary" /><p className="font-mono text-sm">{point.lat.toFixed(6)}, {point.lng.toFixed(6)}</p></div>}{!online && <p role="status" className="text-sm text-amber-800">Sem conexão · o registro ficará salvo neste dispositivo e será enviado quando a conexão voltar.</p>}<DialogFooter><Button variant="outline" onClick={() => setPoint(null)}>Escolher outro ponto</Button><Button onClick={() => { if (point) { navigate(`/add?lat=${point.lat.toFixed(7)}&lng=${point.lng.toFixed(7)}`); setPoint(null) } }}>Confirmar localização</Button></DialogFooter></DialogContent></Dialog>
      <MapView records={allRecords} userLocation={userLocation} onRecordClick={handleRecordClick} onMapClick={role === 'admin' ? handleMapClick : undefined} focusLocation={point ?? searchFocus ?? focusLocation} />
    </div>
  )
}
