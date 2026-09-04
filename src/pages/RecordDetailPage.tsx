import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MiniMap } from '../components/map/MiniMap'
import { api } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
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

const ACCESS_CONDITION_LABELS: Record<string, string> = {
  accessible: 'Acessível',
  obstructed: 'Obstruído / Tapado',
}

const OPENING_STATUS_LABELS: Record<string, string> = {
  fully_open: 'Totalmente aberta',
  fully_closed: 'Totalmente fechada',
  partially_open: 'Parcialmente aberta',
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
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [openPhoto, setOpenPhoto] = useState<string | null>(null)
  const navigate = useNavigate()
  const { session, role } = useAuth()

  useEffect(() => {
    if (!openPhoto) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenPhoto(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openPhoto])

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
  const canModify = role === 'admin' || session?.user?.id === record.authorId

  async function handleDelete() {
    if (!id) return
    setDeleting(true)
    try {
      await api.deleteRecord(id)
      navigate('/', { replace: true })
    } catch {
      setDeleting(false)
      setConfirmDelete(false)
      alert('Erro ao excluir o registro. Tente novamente.')
    }
  }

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
          {record.address || `Válvula ${TYPE_LABELS[record.type] ?? record.type}`}
        </h2>
        {record.address && (
          <p style={{ opacity: 0.8, fontSize: '0.8rem', marginTop: 2 }}>
            Válvula {TYPE_LABELS[record.type] ?? record.type}
          </p>
        )}
        <p style={{ opacity: 0.85, fontSize: '0.8rem', marginTop: 4 }}>
          Cadastrado em {new Date(record.createdAt).toLocaleDateString('pt-BR')} por {record.authorName || '—'}
        </p>

        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => navigate('/', { state: { focusLat: record.latitude, focusLng: record.longitude } })}
            style={{
              background: 'rgba(255,255,255,0.2)',
              color: '#fff',
              padding: '0.375rem 0.875rem',
              borderRadius: 8,
              fontSize: '0.85rem',
              fontWeight: 600,
            }}
          >
            📍 Ver no mapa
          </button>

          {canModify && !confirmDelete && (
            <>
              <button
                onClick={() => navigate(`/records/${id}/edit`)}
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  color: '#fff',
                  padding: '0.375rem 0.875rem',
                  borderRadius: 8,
                  fontSize: '0.85rem',
                  fontWeight: 600,
                }}
              >
                ✏️ Editar
              </button>
              <button
                onClick={() => setConfirmDelete(true)}
                style={{
                  background: 'rgba(255,255,255,0.15)',
                  color: '#fff',
                  padding: '0.375rem 0.875rem',
                  borderRadius: 8,
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  border: '1px solid rgba(255,255,255,0.4)',
                }}
              >
                🗑️ Excluir
              </button>
            </>
          )}

          {canModify && confirmDelete && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.8rem', opacity: 0.9 }}>Tem certeza?</span>
              <button
                onClick={handleDelete}
                disabled={deleting}
                style={{
                  background: '#d32f2f',
                  color: '#fff',
                  padding: '0.375rem 0.75rem',
                  borderRadius: 8,
                  fontSize: '0.82rem',
                  fontWeight: 700,
                }}
              >
                {deleting ? 'Excluindo…' : 'Confirmar'}
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  color: '#fff',
                  padding: '0.375rem 0.75rem',
                  borderRadius: 8,
                  fontSize: '0.82rem',
                }}
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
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
                  onClick={() => setOpenPhoto(url)}
                  role="button"
                  tabIndex={0}
                  aria-label={`Ampliar foto ${i + 1}`}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpenPhoto(url) } }}
                  style={{ height: 140, width: 140, objectFit: 'cover', borderRadius: 10, flexShrink: 0, cursor: 'pointer' }}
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
          {record.address && (
            <InfoRow label="Endereço" value={record.address} />
          )}
          <InfoRow label="Tipo" value={TYPE_LABELS[record.type] ?? record.type} />
          <InfoRow label="Diâmetro da rede" value={`${parseFloat(String(record.diameterMm))} mm`} />
          <InfoRow label="Material da rede" value={MATERIAL_LABELS[record.material] ?? record.material} />
          {record.accessCondition && (
            <InfoRow label="Condição de acesso" value={ACCESS_CONDITION_LABELS[record.accessCondition] ?? record.accessCondition} />
          )}
          {record.openingStatus && (
            <InfoRow
              label="Posição da válvula"
              value={
                record.openingStatus === 'partially_open' && record.turnsOpen != null
                  ? `${OPENING_STATUS_LABELS[record.openingStatus]} (${record.turnsOpen} volta${record.turnsOpen !== 1 ? 's' : ''})`
                  : OPENING_STATUS_LABELS[record.openingStatus] ?? record.openingStatus
              }
            />
          )}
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
            {record.editHistory.map((entry, i) => {
              const ACTION_LABELS: Record<string, { label: string; color: string }> = {
                created:       { label: 'Criado',           color: '#2e7d32' },
                updated:       { label: 'Editado',          color: '#1565c0' },
                photo_added:   { label: 'Foto adicionada',  color: '#6a1b9a' },
                photo_removed: { label: 'Foto removida',    color: '#c62828' },
              }
              const { label, color } = ACTION_LABELS[entry.action] ?? { label: 'Alterado', color: '#616161' }
              return (
                <div key={i} style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  padding: '0.75rem 0',
                  borderBottom: i < record.editHistory.length - 1 ? '1px solid #f0f0f0' : 'none',
                }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: 0.4 }}>
                      {label}
                    </span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>{entry.authorName || 'Técnico'}</span>
                  </div>
                  <span style={{ fontSize: '0.78rem', color: '#9e9e9e', marginTop: 2 }}>
                    {new Date(entry.editedAt).toLocaleString('pt-BR')}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Lightbox: foto ampliada em tela cheia */}
      {openPhoto && (
        <div
          onClick={() => setOpenPhoto(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Foto ampliada"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.92)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 3000,
            padding: '1rem',
          }}
        >
          <button
            onClick={() => setOpenPhoto(null)}
            aria-label="Fechar"
            style={{
              position: 'absolute',
              top: 'calc(env(safe-area-inset-top, 0px) + 12px)',
              right: 16,
              background: 'rgba(255,255,255,0.18)',
              color: '#fff',
              border: 'none',
              borderRadius: '50%',
              width: 40,
              height: 40,
              fontSize: '1.5rem',
              lineHeight: 1,
              cursor: 'pointer',
            }}
          >
            ×
          </button>
          <img
            src={openPhoto}
            alt="Foto ampliada"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 8 }}
          />
        </div>
      )}
    </div>
  )
}
