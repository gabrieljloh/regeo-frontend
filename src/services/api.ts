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
  if (!res.ok) {
    // Propaga a mensagem do backend (Nest: { message }) quando houver.
    const data = await res.clone().json().catch(() => null)
    const msg = data && (Array.isArray(data.message) ? data.message[0] : data.message)
    throw new Error(msg || `API error: ${res.status}`)
  }
  if (res.status === 204) return undefined as T
  return res.json()
}

// Envio de arquivos: NÃO define Content-Type — o browser precisa setar o
// boundary do multipart automaticamente a partir do FormData.
async function apiFetchMultipart<T>(path: string, body: FormData): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession()
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    body,
    headers: session ? { Authorization: `Bearer ${session.access_token}` } : {},
  })
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Upload ${res.status}: ${detail.slice(0, 300)}`)
  }
  return res.json()
}

function photoFilename(blob: Blob): string {
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'
  return `photo.${ext}`
}

function parseWKT(wkt: string): { latitude: number; longitude: number } {
  const match = wkt?.match(/POINT\(([^ ]+) ([^)]+)\)/)
  if (!match) return { latitude: 0, longitude: 0 }
  return { longitude: parseFloat(match[1]), latitude: parseFloat(match[2]) }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toNearbyRecord(raw: any): WaterRecord {
  let latitude = 0
  let longitude = 0
  if (raw.location_wkt || typeof raw.location === 'string') {
    const parsed = parseWKT(raw.location_wkt ?? raw.location)
    latitude = parsed.latitude
    longitude = parsed.longitude
  } else if (Array.isArray(raw.location?.coordinates)) {
    longitude = raw.location.coordinates[0]
    latitude = raw.location.coordinates[1]
  }
  return {
    id: raw.id,
    latitude,
    longitude,
    type: raw.type,
    diameterMm: parseFloat(raw.diameter_mm),
    material: raw.material,
    observations: raw.observations ?? '',
    address: raw.address ?? '',
    bairro: raw.bairro ?? '',
    accessCondition: raw.access_condition ?? raw.accessCondition,
    openingStatus: raw.opening_status ?? raw.openingStatus,
    turnsOpen: raw.turns_open != null ? parseFloat(raw.turns_open) : raw.turnsOpen,
    actsAsDischarge: raw.acts_as_discharge ?? raw.actsAsDischarge ?? undefined,
    status: 'synced',
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    authorId: raw.author_id,
    authorName: raw.author_name ?? '',
    authorMatricula: raw.author_matricula ?? null,
    photos: raw.photo_url ? [raw.photo_url] : [],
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
    diameterMm: parseFloat(raw.diameterMm ?? raw.diameter_mm ?? 0),
    material: raw.material,
    observations: raw.observations ?? '',
    address: raw.address ?? '',
    bairro: raw.bairro ?? '',
    accessCondition: raw.accessCondition ?? raw.access_condition,
    openingStatus: raw.openingStatus ?? raw.opening_status,
    turnsOpen: raw.turnsOpen != null ? parseFloat(raw.turnsOpen) : (raw.turns_open != null ? parseFloat(raw.turns_open) : undefined),
    actsAsDischarge: raw.actsAsDischarge ?? raw.acts_as_discharge ?? undefined,
    status: 'synced',
    createdAt: raw.createdAt ?? raw.created_at,
    updatedAt: raw.updatedAt ?? raw.updated_at,
    authorId: raw.authorId ?? raw.author_id,
    authorName: raw.author?.name ?? '',
    authorMatricula: raw.author?.matricula ?? null,
    photos: (raw.photos ?? []).map((p: any) => p.publicUrl ?? p.public_url ?? '').filter(Boolean),
    editHistory: (raw.history ?? [])
      .map((h: any) => ({
        authorId: h.authorId ?? h.author_id,
        authorName: h.author?.name ?? '',
        authorMatricula: h.author?.matricula ?? null,
        editedAt: h.createdAt ?? h.created_at,
        action: h.action ?? 'updated',
      }))
      // Mais recente primeiro (o backend não garante ordem). Datas inválidas
      // (NaN) caem para o fim de forma estável.
      .sort((a: { editedAt: string }, b: { editedAt: string }) => {
        const ta = new Date(a.editedAt).getTime()
        const tb = new Date(b.editedAt).getTime()
        return (isNaN(tb) ? -Infinity : tb) - (isNaN(ta) ? -Infinity : ta)
      }),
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
    address?: string
    bairro?: string
    accessCondition?: string
    openingStatus?: string
    turnsOpen?: number
    actsAsDischarge?: boolean
  }) =>
    apiFetch<{ id: string; createdAt: string }>(
      '/records',
      { method: 'POST', body: JSON.stringify(body) },
    ),

  updateRecord: (id: string, body: {
    type?: string
    diameterMm?: number
    material?: string
    observations?: string
    address?: string
    bairro?: string
    accessCondition?: string
    openingStatus?: string
    turnsOpen?: number
    actsAsDischarge?: boolean
  }) =>
    apiFetch<any>(`/records/${id}`, { method: 'PUT', body: JSON.stringify(body) }),

  deleteRecord: (id: string) =>
    apiFetch<void>(`/records/${id}`, { method: 'DELETE' }),

  syncBatch: (body: { records: object[] }) =>
    apiFetch<{
      created: { localId: string; id: string }[]
      skipped: { localId: string; id: string }[]
      failed: { localId: string; reason: string }[]
    }>(
      '/sync/batch',
      { method: 'POST', body: JSON.stringify(body) },
    ),

  uploadPhoto: (recordId: string, blob: Blob, order = 0) => {
    const form = new FormData()
    form.append('file', blob, photoFilename(blob))
    return apiFetchMultipart<{ id: string; publicUrl: string }>(
      `/records/${recordId}/photos?order=${order}`,
      form,
    )
  },

  listPhotos: (recordId: string) =>
    apiFetch<any[]>(`/records/${recordId}/photos`)
      .then((rows) => rows.map((p) => ({
        id: p.id as string,
        publicUrl: (p.publicUrl ?? p.public_url ?? '') as string,
      }))),

  deletePhoto: (recordId: string, photoId: string) =>
    apiFetch<void>(`/records/${recordId}/photos/${photoId}`, { method: 'DELETE' }),

  // Auto-cadastro público (sem sessão). Extrai a mensagem do backend (Nest)
  // para exibir o motivo real (e-mail/matrícula já em uso, etc.).
  signup: async (body: { name: string; email: string; password: string; matricula: string }) => {
    const res = await fetch(`${BASE_URL}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => null)
      const msg = data && (Array.isArray(data.message) ? data.message[0] : data.message)
      throw new Error(msg || 'Não foi possível criar a conta. Tente novamente.')
    }
    return res.json() as Promise<{ id: string }>
  },

  listUsers: () =>
    apiFetch<{ id: string; name: string; email: string; matricula: string | null; role: string; active: boolean; createdAt: string }[]>('/admin/users'),

  createUser: (body: { name: string; email: string; password: string; matricula: string; role: 'admin' | 'technician' }) =>
    apiFetch<{ id: string }>('/admin/users', { method: 'POST', body: JSON.stringify(body) }),

  updateUser: (id: string, body: { name?: string; matricula?: string; role?: 'admin' | 'technician' }) =>
    apiFetch<{ id: string }>(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),

  deleteUser: (id: string) =>
    apiFetch<void>(`/admin/users/${id}`, { method: 'DELETE' }),

  reactivateUser: (id: string) =>
    apiFetch<{ id: string }>(`/admin/users/${id}/reactivate`, { method: 'PATCH' }),

  updateMyProfile: (name: string) =>
    apiFetch<{ id: string; name: string }>('/auth/me', { method: 'PATCH', body: JSON.stringify({ name }) }),
}
