import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { WaterRecord } from '../../types'

interface MapViewProps {
  records: WaterRecord[]
  userLocation: { lat: number; lng: number } | null
  onRecordClick: (record: WaterRecord) => void
  onMapClick?: (lngLat: { lng: number; lat: number }) => void
}

export function MapView({ records, userLocation, onRecordClick, onMapClick }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<maplibregl.Marker[]>([])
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
    map.addControl(
      new maplibregl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: true,
        showAccuracyCircle: true,
      }),
      'top-right'
    )

    map.on('click', (e) => {
      if (onMapClickRef.current) {
        onMapClickRef.current({ lng: e.lngLat.lng, lat: e.lngLat.lat })
      }
    })

    mapRef.current = map

    return () => {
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

    const addMarkers = () => {
      records.forEach((record) => {
        const isPending = record.status === 'pending' || record.status === 'error'
        const marker = new maplibregl.Marker({ color: isPending ? '#FF9800' : '#1565C0' })
          .setLngLat([record.longitude, record.latitude])
          .setPopup(
            new maplibregl.Popup({ offset: 25 }).setHTML(
              `<strong>${record.type}</strong><br/>${record.diameterMm}mm — ${record.material}` +
              (isPending ? '<br/><em style="color:#FF9800">Pendente de sincronização</em>' : '')
            )
          )
          .addTo(map)

        const markerEl = marker.getElement()
        markerEl.setAttribute('tabindex', '0')
        markerEl.setAttribute('role', 'button')
        markerEl.setAttribute('aria-label', `Válvula ${record.type}, ${record.diameterMm} mm — ${record.material}`)
        markerEl.addEventListener('click', () => onRecordClick(record))
        markerEl.addEventListener('keydown', (e: KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') onRecordClick(record)
        })
        markersRef.current.push(marker)
      })
    }

    if (map.loaded()) addMarkers()
    else map.once('load', addMarkers)
  }, [records, onRecordClick])

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
}
