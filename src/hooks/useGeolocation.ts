import { useState, useEffect, useRef } from 'react'

interface GeolocationState {
  latitude: number | null
  longitude: number | null
  error: string | null
  loading: boolean
  accuracy: number | null
}

// Distância mínima (m) para considerar que o usuário se moveu de fato. Abaixo
// disso o jitter do GPS é ignorado, evitando re-render/refetch contínuos (o que
// fazia a localização "piscar" no cadastro e o "Carregando" da Lista não sumir).
const MIN_MOVE_METERS = 10

function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function useGeolocation() {
  const [state, setState] = useState<GeolocationState>({
    latitude: null,
    longitude: null,
    error: null,
    loading: true,
    accuracy: null,
  })
  const last = useRef<{ lat: number; lng: number } | null>(null)

  useEffect(() => {
    if (!navigator.geolocation) {
      setState((s) => ({ ...s, error: 'Geolocalização não suportada', loading: false }))
      return
    }

    const report = ({ coords }: GeolocationPosition) => {
      const moved =
        !last.current ||
        distanceMeters(last.current.lat, last.current.lng, coords.latitude, coords.longitude) > MIN_MOVE_METERS
      if (!moved) {
        // Parado: não muda a posição, mas garante que o loading encerre no 1º fix.
        setState((s) => (s.loading ? { ...s, loading: false } : s))
        return
      }
      last.current = { lat: coords.latitude, lng: coords.longitude }
      setState({
        accuracy: coords.accuracy,
        latitude: coords.latitude,
        longitude: coords.longitude,
        error: null,
        loading: false,
      })
    }

    // Fase 1: posição cacheada pelo browser (retorna instantaneamente se disponível)
    navigator.geolocation.getCurrentPosition(report, () => {}, { maximumAge: Infinity, timeout: 100 })

    // Fase 2: posição precisa contínua (substitui quando o usuário se move)
    const id = navigator.geolocation.watchPosition(
      report,
      (err) => setState((s) => ({ ...s, error: err.message, loading: false })),
      { enableHighAccuracy: true },
    )

    return () => navigator.geolocation.clearWatch(id)
  }, [])

  return state
}
