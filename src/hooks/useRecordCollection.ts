import { useCallback, useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { api } from '../services/api'
import { db } from '../db/db'
import { useAuth } from '../contexts/AuthContext'
import { useGeolocation } from './useGeolocation'
import type { WaterRecord } from '../types'

interface Options {
  // Persiste os registros do servidor em localStorage para exibição offline (mapa).
  cacheKey?: string
  // Inclui registros locais (IndexedDB) do próprio usuário. Padrão: true.
  // O relatório desliga isto: só considera registros existentes no servidor.
  includeLocal?: boolean
}

function loadCache(key: string): WaterRecord[] {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function useRecordCollection(radius = 5000, options: Options = {}) {
  const { cacheKey, includeLocal = true } = options
  const { role, session } = useAuth()
  const userId = session?.user.id
  const geo = useGeolocation()
  const [remote, setRemote] = useState<WaterRecord[]>(() => (cacheKey ? loadCache(cacheKey) : []))
  const [local, setLocal] = useState<WaterRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    if (!role || (role !== 'admin' && (geo.latitude == null || geo.longitude == null))) return
    setLoading(true)
    setError('')
    const request = role === 'admin' ? api.getAllRecords() : api.getNearbyRecords(geo.latitude!, geo.longitude!, radius)
    request.then((rows) => {
      if (!active) return
      setRemote(rows)
      // Mantém a última resposta em cache para o mapa funcionar offline.
      if (cacheKey) { try { localStorage.setItem(cacheKey, JSON.stringify(rows)) } catch { /* cota cheia: segue sem cache */ } }
    })
      .catch(() => { if (active) setError('Não foi possível carregar os registros. Verifique sua conexão e tente novamente.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [role, geo.latitude, geo.longitude, radius, revision, cacheKey])
  useEffect(() => {
    setLocal([])
    if (!includeLocal || !userId) return
    const subscription = liveQuery(() => db.pendingRecords.filter((r) => r.authorId === userId).toArray())
      .subscribe({ next: (rows) => setLocal(rows.map((r) => ({ ...r, id: `local-${r.localId}` }))), error: () => setError('Não foi possível ler os registros deste dispositivo.') })
    return () => subscription.unsubscribe()
  }, [userId, includeLocal])
  const retry = useCallback(() => setRevision((v) => v + 1), [])
  // Stale-while-revalidate: havendo dados para exibir (cache do servidor ou
  // registros locais), a troca de página é instantânea — o refetch roda em
  // segundo plano SEM o spinner bloqueante. O erro NÃO é suprimido: se a
  // atualização falhar, o aviso aparece acima dos dados em cache (o usuário
  // continua vendo a última versão e sabe que ela pode estar desatualizada).
  const hasContent = remote.length > 0 || local.length > 0
  return {
    records: [...local, ...remote],
    loading: !hasContent && (loading || (role !== 'admin' && geo.loading)),
    error: error || (role !== 'admin' && geo.error ? 'Permita o acesso à localização para consultar os registros próximos.' : ''),
    retry,
    userLocation: geo.latitude != null && geo.longitude != null ? { lat: geo.latitude, lng: geo.longitude } : null,
  }
}
