import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { Link } from 'react-router-dom'
import { useGeolocation } from '../hooks/useGeolocation'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../services/api'
import { db } from '../db/db'
import type { PendingRecord, WaterRecord } from '../types'

const TYPE_LABELS: Record<string, string> = {
  gate: 'Gaveta',
  butterfly: 'Borboleta',
  ball: 'Esfera',
  check: 'Retenção',
  other: 'Outro',
}

const MATERIAL_LABELS: Record<string, string> = {
  pvc: 'PVC',
  ferro_fundido: 'Ferro Fundido',
  amianto: 'Amianto',
  pead: 'PEAD',
  other: 'Outro',
}

const TYPE_COLOR: Record<string, string> = {
  gate: '#1565c0',
  butterfly: '#6a1b9a',
  ball: '#00695c',
  check: '#2e7d32',
  other: '#4e342e',
}

const MATERIAL_COLOR: Record<string, { bg: string; text: string }> = {
  pvc:          { bg: '#e3f2fd', text: '#1565c0' },
  ferro_fundido:{ bg: '#eceff1', text: '#37474f' },
  amianto:      { bg: '#ffebee', text: '#b71c1c' },
  pead:         { bg: '#e8f5e9', text: '#1b5e20' },
  other:        { bg: '#f5f5f5', text: '#616161' },
}

function formatDistance(meters?: number): string {
  if (meters == null) return ''
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(1)} km`
}

function TypeBadge({ type }: { type: string }) {
  const color = TYPE_COLOR[type] ?? '#757575'
  const label = TYPE_LABELS[type] ?? type ?? '?'
  return (
    <div style={{
      width: 46,
      height: 46,
      borderRadius: 12,
      background: color + '18',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2" />
        <path d="M8 12h8M12 8v8" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span style={{ color, fontSize: '0.55rem', fontWeight: 700, marginTop: 2, letterSpacing: 0.2 }}>
        {label.slice(0, 3).toUpperCase()}
      </span>
    </div>
  )
}

function MaterialTag({ material }: { material: string }) {
  const { bg, text } = MATERIAL_COLOR[material] ?? { bg: '#f5f5f5', text: '#616161' }
  return (
    <span style={{
      background: bg,
      color: text,
      fontSize: '0.7rem',
      fontWeight: 600,
      padding: '2px 8px',
      borderRadius: 999,
      whiteSpace: 'nowrap',
    }}>
      {MATERIAL_LABELS[material] ?? material}
    </span>
  )
}

function SyncStatusBadge({ status }: { status: PendingRecord['status'] }) {
  const isError = status === 'error'
  return (
    <span style={{
      fontSize: '0.7rem',
      fontWeight: 600,
      padding: '2px 8px',
      borderRadius: 999,
      background: isError ? '#ffebee' : '#fff3e0',
      color: isError ? '#c62828' : '#e65100',
      whiteSpace: 'nowrap',
    }}>
      {isError ? 'Erro de sinc.' : 'Pendente'}
    </span>
  )
}

export function RecordListPage() {
  const { role } = useAuth()
  const { latitude, longitude } = useGeolocation()
  const [records, setRecords] = useState<WaterRecord[]>([])
  const [localRecords, setLocalRecords] = useState<PendingRecord[]>([])

  useEffect(() => {
    if (role === 'admin') {
      api.getAllRecords().then(setRecords).catch(() => {})
    } else {
      if (latitude == null || longitude == null) return
      api.getNearbyRecords(latitude, longitude).then(setRecords).catch(() => {})
    }
  }, [role, latitude, longitude])

  useEffect(() => {
    if (role === 'admin') return
    const subscription = liveQuery(() =>
      db.pendingRecords.where('status').anyOf(['pending', 'error']).toArray()
    ).subscribe({
      next: setLocalRecords,
      error: () => {},
    })
    return () => subscription.unsubscribe()
  }, [role])

  async function handleDelete(localId: number) {
    await db.pendingRecords.delete(localId)
  }

  const hasContent = records.length > 0 || localRecords.length > 0

  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa', paddingBottom: '5rem' }}>
      {/* Cabeçalho azul */}
      <div style={{ background: '#1976d2', padding: '1rem 1rem 1.5rem', color: '#fff' }}>
        <h2 style={{ color: '#fff', fontSize: '1.2rem', margin: 0 }}>
          {role === 'admin' ? 'Todos os registros' : 'Registros'}
        </h2>
        {hasContent && (
          <p style={{ opacity: 0.85, fontSize: '0.8rem', marginTop: 4 }}>
            {records.length + localRecords.length} encontrados
          </p>
        )}
      </div>

      <div style={{ padding: '1rem', maxWidth: 600, margin: '0 auto' }}>

      {localRecords.length > 0 && (
        <section style={{ marginBottom: '1.5rem' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginBottom: '0.625rem',
          }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ff9800', flexShrink: 0 }} />
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#757575', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Pendentes de sincronização ({localRecords.length})
            </span>
          </div>
          <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
            {localRecords.map((r) => (
              <li
                key={r.localId}
                style={{
                  background: '#fff',
                  borderRadius: 12,
                  boxShadow: '0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)',
                  borderLeft: `4px solid ${r.status === 'error' ? '#f44336' : '#ff9800'}`,
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0.875rem',
                  gap: '0.875rem',
                }}
              >
                <TypeBadge type={r.type} />

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontWeight: 600, fontSize: '0.95rem', color: '#212121', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.address || `Válvula ${TYPE_LABELS[r.type] ?? r.type}`}
                    </span>
                    <SyncStatusBadge status={r.status} />
                  </div>
                  {r.address && (
                    <span style={{ fontSize: '0.78rem', color: '#757575' }}>
                      Válvula {TYPE_LABELS[r.type] ?? r.type}
                    </span>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 500, color: '#424242' }}>
                      Diâmetro da rede: {r.diameterMm} mm
                    </span>
                    <MaterialTag material={r.material} />
                  </div>

                  <div style={{
                    marginTop: 6,
                    fontSize: '0.75rem',
                    color: '#9e9e9e',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}>
                    <span>{new Date(r.createdAt).toLocaleDateString('pt-BR')}</span>
                    <span>·</span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.authorName}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handleDelete(r.localId!)}
                  aria-label="Excluir registro pendente"
                  style={{
                    flexShrink: 0,
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    padding: 8,
                    borderRadius: 8,
                    color: '#bdbdbd',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'color 0.15s, background 0.15s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = '#f44336'
                    e.currentTarget.style.background = '#ffebee'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = '#bdbdbd'
                    e.currentTarget.style.background = 'none'
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {records.length === 0 && localRecords.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '3rem 1rem',
          color: '#9e9e9e',
        }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📍</div>
          <p style={{ fontWeight: 500 }}>Nenhum registro encontrado</p>
          <p style={{ fontSize: '0.85rem', marginTop: 4 }}>nas proximidades</p>
        </div>
      ) : records.length > 0 && (
        <>
          {localRecords.length > 0 && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: '0.625rem',
            }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#1565c0', flexShrink: 0 }} />
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#757575', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Sincronizados ({records.length})
              </span>
            </div>
          )}
          <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
            {records.map((r) => (
              <li
                key={r.id}
                style={{
                  background: '#fff',
                  borderRadius: 12,
                  boxShadow: '0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)',
                  borderLeft: `4px solid ${TYPE_COLOR[r.type] ?? '#bdbdbd'}`,
                }}
              >
                <Link
                  to={`/records/${r.id}`}
                  style={{
                    display: 'flex',
                    padding: '0.875rem',
                    gap: '0.875rem',
                    alignItems: 'center',
                    textDecoration: 'none',
                    color: 'inherit',
                    cursor: 'pointer',
                    transition: 'box-shadow 0.15s',
                  }}
                >
                  <TypeBadge type={r.type} />

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ fontWeight: 600, fontSize: '0.95rem', color: '#212121', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.address || `Válvula ${TYPE_LABELS[r.type] ?? r.type}`}
                      </span>
                      {r.distance_meters != null && (
                        <span style={{
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          color: '#1976d2',
                          background: '#e3f2fd',
                          padding: '2px 8px',
                          borderRadius: 999,
                          whiteSpace: 'nowrap',
                        }}>
                          {formatDistance(r.distance_meters)}
                        </span>
                      )}
                    </div>

                    {r.address && (
                      <span style={{ fontSize: '0.78rem', color: '#757575' }}>
                        Válvula {TYPE_LABELS[r.type] ?? r.type}
                      </span>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 500, color: '#424242' }}>
                        Diâmetro da rede: {r.diameterMm} mm
                      </span>
                      <MaterialTag material={r.material} />
                    </div>

                    <div style={{
                      marginTop: 6,
                      fontSize: '0.75rem',
                      color: '#9e9e9e',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}>
                      <span>{new Date(r.createdAt).toLocaleDateString('pt-BR')}</span>
                      <span>·</span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.authorName}
                      </span>
                    </div>
                  </div>

                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0, color: '#bdbdbd' }}>
                    <path d="M9 18l6-6-6-6" stroke="#bdbdbd" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      </div>
    </div>
  )
}
