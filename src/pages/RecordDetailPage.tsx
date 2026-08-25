import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MiniMap } from '../components/map/MiniMap'
import { api } from '../services/api'
import type { WaterRecord } from '../types'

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

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '0.75rem 0',
      borderBottom: '1px solid #f0f0f0',
    }}>
      <span style={{ fontSize: '0.85rem', color: '#757575', fontWeight: 500 }}>{label}</span>
      <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#212121' }}>{value}</span>
    </div>
  )
}

export function RecordDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [record, setRecord] = useState<WaterRecord | null>(null)
  const [error, setError] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (!id) return
    api.getRecord(id).then(setRecord).catch(() => setError(true))
  }, [id])

  if (error) return (
    <div style={{ padding: '1rem', textAlign: 'center', color: '#9e9e9e', marginTop: '3rem' }}>
      <div style={{ fontSize: '2rem' }}>⚠️</div>
      <p style={{ marginTop: 8 }}>Registro não encontrado.</p>
    </div>
  )

  if (!record) return (
    <div style={{ padding: '1rem', textAlign: 'center', color: '#9e9e9e', marginTop: '3rem' }}>
      <p>Carregando…</p>
    </div>
  )

  const accentColor = TYPE_COLOR[record.type] ?? '#1976d2'

  return (
    <div style={{ paddingBottom: '5rem' }}>
      {/* Header */}
      <div style={{
        background: accentColor,
        padding: '1rem 1rem 1.5rem',
        color: '#fff',
        position: 'relative',
      }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            background: 'rgba(255,255,255,0.2)',
            color: '#fff',
            padding: '0.375rem 0.75rem',
            borderRadius: 8,
            fontSize: '0.85rem',
            marginBottom: '0.75rem',
          }}
        >
          ← Voltar
        </button>
        <h2 style={{ color: '#fff', fontSize: '1.25rem' }}>
          Válvula {TYPE_LABELS[record.type] ?? record.type}
        </h2>
        <p style={{ opacity: 0.85, fontSize: '0.8rem', marginTop: 4 }}>
          Cadastrado em {new Date(record.createdAt).toLocaleDateString('pt-BR')} por {record.authorName || '—'}
        </p>
      </div>

      <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* Fotos */}
        {record.photos.length > 0 && (
          <div>
            <p style={{ fontSize: '0.75rem', fontWeight: 600, color: '#9e9e9e', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>
              Fotos
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: 4 }}>
              {record.photos.map((url, i) => (
                <img
                  key={i}
                  src={url}
                  alt={`Foto ${i + 1}`}
                  width={140}
                  height={140}
                  style={{ height: 140, width: 140, objectFit: 'cover', borderRadius: 10, flexShrink: 0 }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Mapa */}
        {record.latitude !== 0 && record.longitude !== 0 && (
          <div>
            <p style={{ fontSize: '0.75rem', fontWeight: 600, color: '#9e9e9e', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>
              Localização
            </p>
            <div style={{ borderRadius: 12, overflow: 'hidden' }}>
              <MiniMap latitude={record.latitude} longitude={record.longitude} />
            </div>
          </div>
        )}

        {/* Dados técnicos */}
        <div style={{ background: '#fff', borderRadius: 12, padding: '0 1rem', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
          <p style={{ fontSize: '0.75rem', fontWeight: 600, color: '#9e9e9e', textTransform: 'uppercase', letterSpacing: 0.5, paddingTop: '0.875rem' }}>
            Dados técnicos
          </p>
          <InfoRow label="Tipo" value={TYPE_LABELS[record.type] ?? record.type} />
          <InfoRow label="Diâmetro" value={`${record.diameterMm} mm`} />
          <InfoRow label="Material" value={MATERIAL_LABELS[record.material] ?? record.material} />
          {record.observations && (
            <div style={{ padding: '0.75rem 0' }}>
              <span style={{ fontSize: '0.85rem', color: '#757575', fontWeight: 500 }}>Observações</span>
              <p style={{ marginTop: 4, fontSize: '0.9rem', color: '#212121' }}>{record.observations}</p>
            </div>
          )}
        </div>

        {/* Histórico */}
        {record.editHistory.length > 0 && (
          <div style={{ background: '#fff', borderRadius: 12, padding: '0 1rem', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
            <p style={{ fontSize: '0.75rem', fontWeight: 600, color: '#9e9e9e', textTransform: 'uppercase', letterSpacing: 0.5, paddingTop: '0.875rem' }}>
              Histórico
            </p>
            {record.editHistory.map((entry, i) => (
              <div key={i} style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0.75rem 0',
                borderBottom: i < record.editHistory.length - 1 ? '1px solid #f0f0f0' : 'none',
              }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>{entry.authorName || 'Técnico'}</span>
                <span style={{ fontSize: '0.78rem', color: '#9e9e9e' }}>
                  {new Date(entry.editedAt).toLocaleString('pt-BR')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
