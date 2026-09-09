import { useEffect, useRef, useCallback } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LocateFixed } from 'lucide-react'
import type { WaterRecord } from '../../types'

const TYPE_LABELS: Record<string, string> = {
  gate: 'Gaveta', butterfly: 'Borboleta', ball: 'Esfera', check: 'Retenção', other: 'Outro',
}
const MATERIAL_LABELS: Record<string, string> = {
  ferro_fundido: 'Ferro Fundido', pvc: 'PVC Soldável', pvc_defofo: 'PVC DEFOFO', pvc_pba: 'PVC PBA', amianto: 'Amianto', pead: 'PEAD',
}
const ACCESS_CONDITION_LABELS: Record<string, string> = {
  accessible: 'Acessível', obstructed: 'Obstruído / Tapado',
}
const OPENING_STATUS_LABELS: Record<string, string> = {
  fully_open: 'Totalmente aberta', fully_closed: 'Totalmente fechada', partially_open: 'Parcialmente aberta',
}

interface MapViewProps {
  records: WaterRecord[]
  userLocation: { lat: number; lng: number } | null
  onRecordClick: (record: WaterRecord) => void
  onMapClick?: (lngLat: { lng: number; lat: number }) => void
  focusLocation?: { lat: number; lng: number }
}

export function MapView({ records, userLocation, onRecordClick, onMapClick, focusLocation }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<maplibregl.Marker[]>([])
  const popupsRef = useRef<maplibregl.Popup[]>([])
  const userMarkerRef = useRef<maplibregl.Marker | null>(null)
  const centeredRef = useRef(false)
  const onMapClickRef = useRef(onMapClick)

  useEffect(() => { onMapClickRef.current = onMapClick }, [onMapClick])

  useEffect(() => {
    if (!containerRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [-47.9, -15.8],
      zoom: 14,
    })

    map.addControl(new maplibregl.NavigationControl(), 'top-right')

    map.on('click', (e) => {
      if (onMapClickRef.current) {
        onMapClickRef.current({ lng: e.lngLat.lng, lat: e.lngLat.lat })
      }
    })

    mapRef.current = map

    // Garante que o mapa recalcule seu tamanho quando o container é medido/exibido
    // após a inicialização (evita o "quadrado cinza" quando o container inicia com 0px)
    const resizeObserver = new ResizeObserver(() => map.resize())
    resizeObserver.observe(containerRef.current)

    return () => {
      resizeObserver.disconnect()
      centeredRef.current = false
      userMarkerRef.current = null
      map.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    map.getCanvas().style.cursor = onMapClick ? 'crosshair' : ''
  }, [onMapClick])

  // Draws / updates the blue user-location dot from the geolocation hook
  useEffect(() => {
    const map = mapRef.current
    if (!map || !userLocation) return

    const apply = () => {
      if (!centeredRef.current) {
        centeredRef.current = true
        map.easeTo({ center: [userLocation.lng, userLocation.lat], zoom: 15 })
      }

      if (userMarkerRef.current) {
        userMarkerRef.current.setLngLat([userLocation.lng, userLocation.lat])
      } else {
        const el = document.createElement('div')
        el.style.cssText =
          'width:18px;height:18px;background:#4285F4;border:3px solid white;' +
          'border-radius:50%;box-shadow:0 0 0 3px rgba(66,133,244,0.35);'
        userMarkerRef.current = new maplibregl.Marker({ element: el })
          .setLngLat([userLocation.lng, userLocation.lat])
          .addTo(map)
      }
    }

    if (map.loaded()) apply()
    else map.once('load', apply)
  }, [userLocation])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []
    popupsRef.current.forEach((p) => p.remove())
    popupsRef.current = []

    const addMarkers = () => {
      records.forEach((record) => {
        const isPending = record.status === 'pending' || record.status === 'error'
        const typeLabel = TYPE_LABELS[record.type] ?? record.type
        const materialLabel = MATERIAL_LABELS[record.material] ?? record.material

        const popup = new maplibregl.Popup({
          offset: 28,
          closeButton: false,
          closeOnClick: false,
          maxWidth: '260px',
        })
          .setLngLat([record.longitude, record.latitude])
          .setHTML(`
            <div style="min-width:180px;font-family:inherit;line-height:1.4">
              <div style="font-weight:600;font-size:0.88rem;color:#212121;margin-bottom:4px">
                ${record.address || `Válvula ${typeLabel}`}
              </div>
              ${record.address ? `<div style="font-size:0.76rem;color:#757575;margin-bottom:6px">Válvula ${typeLabel}</div>` : ''}
              <div style="font-size:0.8rem;color:#424242;margin-bottom:2px">Diâmetro da rede: <strong>${record.diameterMm} mm</strong></div>
              <div style="font-size:0.8rem;color:#424242;margin-bottom:2px">Material da rede: <strong>${materialLabel}</strong></div>
              ${record.accessCondition ? `<div style="font-size:0.8rem;color:#424242;margin-bottom:2px">Condição: <strong>${ACCESS_CONDITION_LABELS[record.accessCondition] ?? record.accessCondition}</strong></div>` : ''}
              ${record.openingStatus ? `<div style="font-size:0.8rem;color:#424242;margin-bottom:2px">Posição: <strong>${OPENING_STATUS_LABELS[record.openingStatus] ?? record.openingStatus}${record.openingStatus === 'partially_open' && record.turnsOpen != null ? ` (${record.turnsOpen} volta${record.turnsOpen !== 1 ? 's' : ''})` : ''}</strong></div>` : ''}
              ${record.authorName ? `<div style="font-size:0.72rem;color:#9e9e9e;margin-top:6px">${record.authorName}</div>` : ''}
              ${isPending ? `<div style="font-size:0.72rem;color:#FF9800;font-style:italic;margin-top:4px">Pendente de sincronização</div>` : ''}
            </div>
          `)

        const marker = new maplibregl.Marker({ color: isPending ? '#FF9800' : '#1565C0' })
          .setLngLat([record.longitude, record.latitude])
          .addTo(map)

        const markerEl = marker.getElement()
        markerEl.setAttribute('tabindex', '0')
        markerEl.setAttribute('role', 'button')
        markerEl.setAttribute('aria-label', `Válvula ${typeLabel}, diâmetro da rede ${record.diameterMm} mm — ${materialLabel}`)
        markerEl.style.cursor = 'pointer'
        markerEl.addEventListener('mouseenter', () => popup.addTo(map))
        markerEl.addEventListener('mouseleave', () => popup.remove())
        markerEl.addEventListener('click', (e) => { e.stopPropagation(); onRecordClick(record) })
        markerEl.addEventListener('keydown', (e: KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); onRecordClick(record) }
        })
        markersRef.current.push(marker)
        popupsRef.current.push(popup)
      })
    }

    if (map.loaded()) addMarkers()
    else map.once('load', addMarkers)

    return () => { map.off('load', addMarkers) }
  }, [records, onRecordClick])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !focusLocation) return
    const fly = () => map.flyTo({ center: [focusLocation.lng, focusLocation.lat], zoom: 18, duration: 1200 })
    if (map.loaded()) fly()
    else map.once('load', fly)
  }, [focusLocation])

  const handleCenterUser = useCallback(() => {
    if (!mapRef.current || !userLocation) return
    mapRef.current.easeTo({ center: [userLocation.lng, userLocation.lat], zoom: 15 })
  }, [userLocation])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      {userLocation && (
        <button
          onClick={handleCenterUser}
          title="Minha localização"
          style={{
            position: 'absolute',
            bottom: 24,
            right: 12,
            width: 40,
            height: 40,
            borderRadius: 8,
            border: 'none',
            background: '#fff',
            boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#1976d2',
          }}
        >
          <LocateFixed style={{ width: 20, height: 20, flexShrink: 0 }} />
        </button>
      )}
    </div>
  )
}
