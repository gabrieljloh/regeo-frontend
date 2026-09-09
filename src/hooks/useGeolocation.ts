import { useState, useEffect } from 'react'

interface GeolocationState {
  latitude: number | null
  longitude: number | null
  error: string | null
  loading: boolean
  accuracy: number | null
}

export function useGeolocation() {
  const [state, setState] = useState<GeolocationState>({
    latitude: null,
    longitude: null,
    error: null,
    loading: true,
    accuracy: null,
  })

  useEffect(() => {
    if (!navigator.geolocation) {
      setState((s) => ({ ...s, error: 'Geolocalização não suportada', loading: false }))
      return
    }

    // Fase 1: posição cacheada pelo browser (retorna instantaneamente se disponível)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        setState({
          accuracy: coords.accuracy,
          latitude: coords.latitude,
          longitude: coords.longitude,
          error: null,
          loading: false,
        }),
      () => {}, // silencia erro — fase 2 vai tentar com mais tempo
      { maximumAge: Infinity, timeout: 100 },
    )

    // Fase 2: posição precisa contínua (substitui quando chegar)
    const id = navigator.geolocation.watchPosition(
      ({ coords }) =>
        setState({
          accuracy: coords.accuracy,
          latitude: coords.latitude,
          longitude: coords.longitude,
          error: null,
          loading: false,
        }),
      (err) => setState((s) => ({ ...s, error: err.message, loading: false })),
      { enableHighAccuracy: true },
    )

    return () => navigator.geolocation.clearWatch(id)
  }, [])

  return state
}
