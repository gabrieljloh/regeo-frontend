import type { WaterRecord } from '../types'
import { supabase } from './supabase'

const BASE_URL = import.meta.env.VITE_API_URL ?? ''

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession()
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
      ...init?.headers,
    },
  })
  if (!res.ok) throw new Error(`API error: ${res.status}`)
  return res.json()
}

function parseWKT(wkt: string): { latitude: number; longitude: number } {
  const match = wkt?.match(/POINT\(([^ ]+) ([^)]+)\)/)
  if (!match) return { latitude: 0, longitude: 0 }
  return { longitude: parseFloat(match[1]), latitude: parseFloat(match[2]) }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toNearbyRecord(raw: any): WaterRecord {
  const { latitude, longitude } = parseWKT(raw.location_wkt ?? raw.location ?? '')
  return {
    id: raw.id,
    latitude,
    longitude,
    type: raw.type,
    diameterMm: parseFloat(raw.diameter_mm),
    material: raw.material,
    observations: raw.observations ?? '',
    status: 'synced',
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    authorId: raw.author_id,
    authorName: raw.author_name ?? '',
    photos: [],
    editHistory: [],
    distance_meters: raw.distance_meters,
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toDetailRecord(raw: any): WaterRecord {
  const coords: [number, number] = raw.location?.coordinates ?? [0, 0]
  return {
    id: raw.id,
    latitude: coords[1],
    longitude: coords[0],
    type: raw.type,
    diameterMm: raw.diameterMm ?? raw.diameter_mm,
    material: raw.material,
    observations: raw.observations ?? '',
    status: 'synced',
    createdAt: raw.createdAt ?? raw.created_at,
    updatedAt: raw.updatedAt ?? raw.updated_at,
    authorId: raw.authorId ?? raw.author_id,
    authorName: raw.author?.name ?? '',
    photos: (raw.photos ?? []).map((p: any) => p.publicUrl ?? p.public_url ?? '').filter(Boolean),
    editHistory: (raw.history ?? []).map((h: any) => ({
      authorId: h.authorId ?? h.author_id,
      authorName: h.author?.name ?? '',
      editedAt: h.createdAt ?? h.created_at,
    })),
  }
}

export const api = {
  getNearbyRecords: (lat: number, lng: number, radiusMeters = 5000) =>
    apiFetch<any[]>(`/records/nearby?lat=${lat}&lng=${lng}&radiusMeters=${radiusMeters}`)
      .then(rows => rows.map(toNearbyRecord)),

  getAllRecords: () =>
    apiFetch<any[]>('/records/all')
      .then(rows => rows.map(toNearbyRecord)),

  getRecord: (id: string) =>
    apiFetch<any>(`/records/${id}`).then(toDetailRecord),

  createRecord: (body: {
    latitude: number
    longitude: number
    type: string
    diameterMm: number
    material: string
    observations?: string
  }) =>
    apiFetch<{ id: string; createdAt: string }>(
      '/records',
      { method: 'POST', body: JSON.stringify(body) },
    ),

  syncBatch: (body: { records: object[] }) =>
    apiFetch<{ created: string[]; skipped: string[]; failed: { localId: string; reason: string }[] }>(
      '/sync/batch',
      { method: 'POST', body: JSON.stringify(body) },
    ),

  listUsers: () =>
    apiFetch<{ id: string; email: string; role: string; createdAt: string }[]>('/admin/users'),

  createUser: (body: { email: string; password: string; role: 'admin' | 'technician' }) =>
    apiFetch<{ id: string }>('/admin/users', { method: 'POST', body: JSON.stringify(body) }),
}
