import { useEffect, useRef, useCallback } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LocateFixed } from 'lucide-react'
import type { FeatureCollection } from 'geojson'
import type { WaterRecord } from '../../types'
import { valveStateOf, type ValveState } from '../../lib/recordFilters'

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

const PINS_LAYER = 'record-pins'
const PINS_SOURCE = 'records'

// Uma imagem de pino por cor. 'pin-orange' = não sincronizado (mantém o sinal
// offline no mapa); as demais espelham o valveStateConfig (posição da válvula).
const PIN_COLORS: Record<string, string> = {
  'pin-blue': '#1565C0',   // aberta (REG)
  'pin-green': '#2e7d32',  // parcialmente aberta (REG)
  'pin-red': '#c62828',    // fechada: descarga (DES) ou manutenção (FEC)
  'pin-gray': '#9e9e9e',   // posição não informada (N/I)
  'pin-orange': '#FF9800', // pendente/erro de sincronização
}
const STATE_PIN: Record<ValveState, string> = {
  open: 'pin-blue', partial: 'pin-green', discharge: 'pin-red', closed: 'pin-red', unknown: 'pin-gray',
}

// Clareia um hex (#RRGGBB) misturando com branco — usado no topo do gradiente.
function lighten(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16)
  const mix = (c: number) => Math.round(c + (255 - c) * amount)
  const r = mix((n >> 16) & 255)
  const g = mix((n >> 8) & 255)
  const b = mix(n & 255)
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
}

// Gota (teardrop) 2x para nitidez em retina. viewBox 30x46: corpo com gradiente
// vertical + brilho no topo + borda branca, e uma sombra elíptica no "chão"
// logo abaixo da ponta. A ponta fica em y≈40; o icon-offset [0,6] compensa o
// espaço da sombra para a ponta cair exatamente sobre o ponto.
function pinSvg(color: string): string {
  const light = lighten(color, 0.38)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="92" viewBox="0 0 30 46">` +
    `<defs>` +
    `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${color}"/>` +
    `</linearGradient>` +
    `<filter id="s" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.1"/></filter>` +
    `</defs>` +
    `<ellipse cx="15" cy="42.4" rx="5.4" ry="1.7" fill="#000000" fill-opacity="0.30" filter="url(#s)"/>` +
    `<path d="M15 1.2C8.4 1.2 3 6.6 3 13.2c0 8.7 12 26.6 12 26.6s12-17.9 12-26.6C27 6.6 21.6 1.2 15 1.2z" fill="url(#g)" stroke="#ffffff" stroke-width="1.6"/>` +
    `<ellipse cx="10.6" cy="8.6" rx="3.6" ry="4.6" fill="#ffffff" fill-opacity="0.32"/>` +
    `<circle cx="15" cy="13.2" r="4.8" fill="#ffffff"/>` +
    `</svg>`
}

// Carrega via HTMLImageElement (decodifica SVG em qualquer navegador — mais
// confiável que map.loadImage, que pode usar createImageBitmap e falhar com SVG).
function loadImageEl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = url
  })
}

async function addPinImage(map: maplibregl.Map, id: string, color: string) {
  if (map.hasImage(id)) return
  const img = await loadImageEl('data:image/svg+xml;base64,' + btoa(pinSvg(color)))
  if (!map.hasImage(id)) map.addImage(id, img, { pixelRatio: 2 })
}

function toFeatureCollection(records: WaterRecord[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: records
      .filter((r) => Number.isFinite(r.longitude) && Number.isFinite(r.latitude))
      .map((r) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [r.longitude, r.latitude] },
        properties: {
          id: r.id,
          // Não sincronizado → laranja; sincronizado → cor da posição da válvula.
          pin: (r.status === 'pending' || r.status === 'error') ? 'pin-orange' : STATE_PIN[valveStateOf(r)],
        },
      })),
  }
}

function popupHTML(record: WaterRecord): string {
  const isPending = record.status === 'pending' || record.status === 'error'
  const typeLabel = TYPE_LABELS[record.type] ?? record.type
  const materialLabel = MATERIAL_LABELS[record.material] ?? record.material
  return `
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
  `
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
  const userMarkerRef = useRef<maplibregl.Marker | null>(null)
  const centeredRef = useRef(false)
  const onMapClickRef = useRef(onMapClick)
  // Refs para os handlers da camada (registrados uma vez) sempre lerem o valor atual.
  const recordsRef = useRef(records)
  const onRecordClickRef = useRef(onRecordClick)
  const pinsReadyRef = useRef(false)

  useEffect(() => { onMapClickRef.current = onMapClick }, [onMapClick])
  useEffect(() => { onRecordClickRef.current = onRecordClick }, [onRecordClick])
  useEffect(() => { recordsRef.current = records }, [records])

  useEffect(() => {
    if (!containerRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [-47.9, -15.8],
      zoom: 14,
    })

    map.addControl(new maplibregl.NavigationControl(), 'top-right')

    // Clique no mapa vazio = cadastrar ponto (admin). Se caiu sobre um pino, o
    // handler da camada trata; aqui ignoramos para não abrir o "cadastrar aqui".
    map.on('click', (e) => {
      if (!onMapClickRef.current) return
      if (map.getLayer(PINS_LAYER)) {
        const hits = map.queryRenderedFeatures(e.point, { layers: [PINS_LAYER] })
        if (hits.length) return
      }
      onMapClickRef.current({ lng: e.lngLat.lng, lat: e.lngLat.lat })
    })

    mapRef.current = map

    const hoverPopup = new maplibregl.Popup({ offset: 36, closeButton: false, closeOnClick: false, maxWidth: '260px' })

    // Monta fonte GeoJSON + camada de pinos (GPU) uma única vez, após o estilo carregar.
    const setupPins = async () => {
      await Promise.all(
        Object.entries(PIN_COLORS).map(([id, color]) => addPinImage(map, id, color)),
      )
      if (!mapRef.current) return // desmontou durante o await

      if (!map.getSource(PINS_SOURCE)) {
        map.addSource(PINS_SOURCE, { type: 'geojson', data: toFeatureCollection(recordsRef.current) })
      }
      if (!map.getLayer(PINS_LAYER)) {
        map.addLayer({
          id: PINS_LAYER,
          type: 'symbol',
          source: PINS_SOURCE,
          layout: {
            'icon-image': ['get', 'pin'],
            'icon-anchor': 'bottom',
            // Compensa o espaço da sombra abaixo da ponta (viewBox 30x46, ponta
            // em y≈40) para a ponta cair exatamente sobre a coordenada.
            'icon-offset': [0, 6],
            'icon-size': 1,
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
          },
        })
      }

      const findRecord = (id: unknown) => recordsRef.current.find((r) => r.id === id)

      map.on('click', PINS_LAYER, (e) => {
        const rec = findRecord(e.features?.[0]?.properties?.id)
        if (rec) onRecordClickRef.current(rec)
      })
      map.on('mouseenter', PINS_LAYER, (e) => {
        map.getCanvas().style.cursor = 'pointer'
        const rec = findRecord(e.features?.[0]?.properties?.id)
        if (rec) hoverPopup.setLngLat([rec.longitude, rec.latitude]).setHTML(popupHTML(rec)).addTo(map)
      })
      map.on('mouseleave', PINS_LAYER, () => {
        map.getCanvas().style.cursor = onMapClickRef.current ? 'crosshair' : ''
        hoverPopup.remove()
      })

      pinsReadyRef.current = true
    }

    map.on('load', () => { void setupPins() })

    // Garante que o mapa recalcule seu tamanho quando o container é medido/exibido
    // após a inicialização (evita o "quadrado cinza" quando o container inicia com 0px)
    const resizeObserver = new ResizeObserver(() => map.resize())
    resizeObserver.observe(containerRef.current)

    return () => {
      resizeObserver.disconnect()
      centeredRef.current = false
      userMarkerRef.current = null
      pinsReadyRef.current = false
      mapRef.current = null
      hoverPopup.remove()
      map.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    // Sem pino sob o cursor, reflete o modo de cadastro (admin) no cursor do mapa.
    map.getCanvas().style.cursor = onMapClick ? 'crosshair' : ''
  }, [onMapClick])

  // Atualiza os pinos SEM recriar nada: apenas troca os dados da fonte (barato,
  // renderizado na GPU). É o que elimina o congelamento a cada refetch.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !pinsReadyRef.current) return
    const src = map.getSource(PINS_SOURCE) as maplibregl.GeoJSONSource | undefined
    src?.setData(toFeatureCollection(records))
  }, [records])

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

    // `idle` em vez de `load`: `load` dispara só uma vez na vida do mapa; se ele já
    // carregou, `once('load')` nunca chamaria `apply` (mesmo motivo do efeito de foco).
    if (map.loaded()) apply()
    else map.once('idle', apply)
  }, [userLocation])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !focusLocation) return
    const fly = () => {
      // O container do mapa fica com display:none (classe `hidden`) enquanto não
      // estamos na rota do mapa; ao voltar a ele, este efeito roda antes de o
      // mapa recalcular o tamanho, então um flyTo sairia com viewport 0 e erraria
      // o alvo. resize() garante as dimensões atuais antes de voar.
      map.resize()
      map.flyTo({ center: [focusLocation.lng, focusLocation.lat], zoom: 18, duration: 1200 })
    }
    // `idle` (e não `load`) porque `load` só dispara UMA vez na vida do mapa: se
    // ele já carregou no início do app, o `once('load')` nunca mais chamaria o voo.
    if (map.loaded()) fly()
    else map.once('idle', fly)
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
