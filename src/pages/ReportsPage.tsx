import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../services/api'
import { useGeolocation } from '../hooks/useGeolocation'
import { useAuth } from '../contexts/AuthContext'
import type { WaterRecord, ValveType, PipeMaterial, RecordStatus } from '../types'

const CITY_RADIUS = 50000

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

const STATUS_CONFIG: Record<RecordStatus, { label: string; bg: string; color: string; icon: string }> = {
  synced:  { label: 'Sincronizado', bg: '#e8f5e9', color: '#2e7d32', icon: '✓' },
  pending: { label: 'Pendente',     bg: '#fff3e0', color: '#e65100', icon: '⏳' },
  error:   { label: 'Erro',         bg: '#fce4ec', color: '#c62828', icon: '✕' },
}

function SummaryCard({ label, value, color, icon }: { label: string; value: number; color: string; icon: string }) {
  return (
    <div style={{
      flex: '1 1 0',
      background: '#fff',
      borderRadius: 12,
      padding: '0.875rem 0.75rem',
      textAlign: 'center',
      boxShadow: '0 1px 3px rgba(0,0,0,0.07)',
      borderTop: `3px solid ${color}`,
    }}>
      <div style={{ fontSize: '1.1rem', marginBottom: 2 }}>{icon}</div>
      <div style={{ fontSize: '1.6rem', fontWeight: 700, color, lineHeight: 1.1 }}>{value}</div>
      <div style={{ fontSize: '0.7rem', color: '#9e9e9e', marginTop: 4, fontWeight: 500 }}>{label}</div>
    </div>
  )
}

function TypeBar({ type, count, total }: { type: string; count: number; total: number }) {
  const pct = total > 0 ? (count / total) * 100 : 0
  const color = TYPE_COLOR[type] ?? '#9e9e9e'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
      <span style={{ fontSize: '0.8rem', color: '#424242', fontWeight: 500, width: 80, flexShrink: 0 }}>
        {TYPE_LABELS[type] ?? type}
      </span>
      <div style={{ flex: 1, background: '#f0f0f0', borderRadius: 999, height: 8, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, background: color, height: '100%', borderRadius: 999, transition: 'width 0.4s ease' }} />
      </div>
      <span style={{ fontSize: '0.8rem', fontWeight: 700, color, width: 24, textAlign: 'right' }}>{count}</span>
    </div>
  )
}

export function ReportsPage() {
  const { role } = useAuth()
  const { latitude, longitude, loading: geoLoading } = useGeolocation()
  const [records, setRecords] = useState<WaterRecord[]>([])
  const [filterType, setFilterType] = useState<ValveType | ''>('')
  const [filterMaterial, setFilterMaterial] = useState<PipeMaterial | ''>('')

  useEffect(() => {
    if (role === 'admin') {
      api.getAllRecords().then(setRecords).catch(() => {})
      return
    }
    if (latitude == null || longitude == null) return
    api.getNearbyRecords(latitude, longitude, CITY_RADIUS).then(setRecords).catch(() => {})
  }, [role, latitude, longitude])

  const filtered = useMemo(
    () => records.filter((r) => {
      if (filterType && r.type !== filterType) return false
      if (filterMaterial && r.material !== filterMaterial) return false
      return true
    }),
    [records, filterType, filterMaterial],
  )

  const totals = useMemo(() => ({
    total: records.length,
    synced: records.filter((r) => r.status === 'synced').length,
    pending: records.filter((r) => r.status === 'pending').length,
    error: records.filter((r) => r.status === 'error').length,
  }), [records])

  const byType = useMemo(
    () => records.reduce<Record<string, number>>((acc, r) => {
      acc[r.type] = (acc[r.type] ?? 0) + 1
      return acc
    }, {}),
    [records],
  )

  function exportCSV() {
    const header = ['id', 'endereço', 'tipo', 'diâmetro_mm', 'material', 'status', 'criado_em', 'autor'].join(',')
    const rows = filtered.map((r) =>
      [r.id, `"${r.address ?? ''}"`, r.type, r.diameterMm, r.material, r.status, r.createdAt, r.authorName].join(','),
    )
    const csv = [header, ...rows].join('\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'registros.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (role !== 'admin' && geoLoading && records.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: '0.75rem', color: '#9e9e9e' }}>
        <div style={{ fontSize: '2rem' }}>📡</div>
        <p style={{ fontWeight: 500 }}>Aguardando localização…</p>
        <p style={{ fontSize: '0.8rem' }}>Os registros próximos serão carregados em instantes.</p>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa', paddingBottom: '5rem' }}>
      {/* Cabeçalho azul */}
      <div style={{ background: '#1976d2', padding: '1rem 1rem 1.5rem', color: '#fff' }}>
        <h2 style={{ color: '#fff', fontSize: '1.2rem', margin: 0 }}>Relatórios</h2>
        {records.length > 0 && (
          <p style={{ opacity: 0.85, fontSize: '0.8rem', marginTop: 4 }}>{records.length} registros</p>
        )}
      </div>

      <div style={{ padding: '1rem', maxWidth: 600, margin: '0 auto' }}>

      {/* Cards de resumo */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
        <SummaryCard label="Total" value={totals.total} color="#1976d2" icon="📋" />
        <SummaryCard label="Sincronizados" value={totals.synced} color="#2e7d32" icon="✅" />
        <SummaryCard label="Pendentes" value={totals.pending} color="#e65100" icon="⏳" />
        {totals.error > 0 && (
          <SummaryCard label="Com erro" value={totals.error} color="#c62828" icon="⚠️" />
        )}
      </div>

      {/* Distribuição por tipo */}
      {Object.keys(byType).length > 0 && (
        <div style={{
          background: '#fff',
          borderRadius: 12,
          padding: '0.875rem 1rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
          marginBottom: '1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.625rem',
        }}>
          <p style={{ fontSize: '0.75rem', fontWeight: 600, color: '#9e9e9e', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>
            Por tipo de válvula
          </p>
          {Object.entries(byType)
            .sort(([, a], [, b]) => b - a)
            .map(([type, count]) => (
              <TypeBar key={type} type={type} count={count} total={totals.total} />
            ))}
        </div>
      )}

      {/* Filtros + exportar */}
      <div style={{
        background: '#fff',
        borderRadius: 12,
        padding: '0.875rem 1rem',
        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
        marginBottom: '1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.625rem',
      }}>
        <p style={{ fontSize: '0.75rem', fontWeight: 600, color: '#9e9e9e', textTransform: 'uppercase', letterSpacing: 0.5 }}>
          Filtrar
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <select
            aria-label="Filtrar por tipo"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as ValveType | '')}
            style={{ flex: 1, minWidth: 120, fontSize: '0.85rem', borderRadius: 8 }}
          >
            <option value="">Todos os tipos</option>
            <option value="gate">Gaveta</option>
            <option value="butterfly">Borboleta</option>
            <option value="ball">Esfera</option>
            <option value="check">Retenção</option>
            <option value="other">Outro</option>
          </select>
          <select
            aria-label="Filtrar por material da rede"
            value={filterMaterial}
            onChange={(e) => setFilterMaterial(e.target.value as PipeMaterial | '')}
            style={{ flex: 1, minWidth: 120, fontSize: '0.85rem', borderRadius: 8 }}
          >
            <option value="">Todos os materiais</option>
            <option value="pvc">PVC</option>
            <option value="ferro_fundido">Ferro Fundido</option>
            <option value="amianto">Amianto</option>
            <option value="pead">PEAD</option>
            <option value="other">Outro</option>
          </select>
        </div>
        <button
          onClick={exportCSV}
          style={{ borderRadius: 8, fontSize: '0.875rem', padding: '0.6rem', background: '#1976d2' }}
        >
          Exportar CSV ({filtered.length})
        </button>
      </div>

      {/* Lista */}
      {filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '2rem 1rem', color: '#9e9e9e' }}>
          <div style={{ fontSize: '2rem', marginBottom: 8 }}>🔍</div>
          <p style={{ fontWeight: 500 }}>Nenhum registro encontrado</p>
        </div>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {filtered.map((r) => {
            const status = STATUS_CONFIG[r.status]
            return (
              <li
                key={r.id}
                style={{
                  background: '#fff',
                  borderRadius: 12,
                  boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                  borderLeft: `4px solid ${TYPE_COLOR[r.type] ?? '#bdbdbd'}`,
                }}
              >
                <Link
                  to={`/records/${r.id}`}
                  style={{
                    display: 'flex',
                    padding: '0.875rem',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    textDecoration: 'none',
                    color: 'inherit',
                    cursor: 'pointer',
                  }}
                >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {r.address || `Válvula ${TYPE_LABELS[r.type] ?? r.type}`}
                  </span>
                  {r.address && (
                    <span style={{ fontSize: '0.78rem', color: '#757575' }}>
                      Válvula {TYPE_LABELS[r.type] ?? r.type}
                    </span>
                  )}
                  <span style={{ fontSize: '0.8rem', color: '#616161' }}>
                    Diâmetro da rede: {r.diameterMm} mm · {MATERIAL_LABELS[r.material] ?? r.material}
                  </span>
                  <span style={{ fontSize: '0.75rem', color: '#9e9e9e' }}>
                    {new Date(r.createdAt).toLocaleDateString('pt-BR')} · {r.authorName || '—'}
                  </span>
                </div>
                <span style={{
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '3px 10px',
                  borderRadius: 999,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  background: status.bg,
                  color: status.color,
                }}>
                  {status.icon} {status.label}
                </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      </div>
    </div>
  )
}
