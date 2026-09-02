import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

interface MiniMapProps {
  latitude: number
  longitude: number
}

export function MiniMap({ latitude, longitude }: MiniMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [longitude, latitude],
      zoom: 16,
      interactive: false,
    })

    new maplibregl.Marker().setLngLat([longitude, latitude]).addTo(map)

    const resizeObserver = new ResizeObserver(() => map.resize())
    resizeObserver.observe(containerRef.current)

    return () => {
      resizeObserver.disconnect()
      map.remove()
    }
  }, [latitude, longitude])

  return <div ref={containerRef} role="img" aria-label="Mapa com localização do registro" style={{ width: '100%', height: 200, borderRadius: 8 }} />
}
