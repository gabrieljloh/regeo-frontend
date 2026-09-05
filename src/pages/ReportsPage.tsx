import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, FileText, Search } from 'lucide-react'
import { api } from '../services/api'
import { useGeolocation } from '../hooks/useGeolocation'
import { useAuth } from '../contexts/AuthContext'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
  pvc: 'PVC Soldável',
  pvc_defofo: 'PVC DEFOFO',
  pvc_pba: 'PVC PBA',
  ferro_fundido: 'Ferro Fundido',
  amianto: 'Amianto',
  pead: 'PEAD',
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

const ALL = 'all'

function SummaryCard({ label, value, color, icon }: { label: string; value: number; color: string; icon: string }) {
  return (
    <div
      className="flex-1 rounded-xl bg-card px-3 py-3.5 text-center shadow-sm"
      style={{ borderTop: `3px solid ${color}` }}
    >
      <div className="mb-0.5 text-lg">{icon}</div>
      <div className="text-2xl font-bold leading-tight" style={{ color }}>{value}</div>
      <div className="mt-1 text-xs font-medium text-muted-foreground">{label}</div>
    </div>
  )
}

function TypeBar({ type, count, total }: { type: string; count: number; total: number }) {
  const pct = total > 0 ? (count / total) * 100 : 0
  const color = TYPE_COLOR[type] ?? '#9e9e9e'
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-20 shrink-0 text-sm font-medium text-foreground/80">
        {TYPE_LABELS[type] ?? type}
      </span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="w-6 text-right text-sm font-bold" style={{ color }}>{count}</span>
    </div>
  )
}

export function ReportsPage() {
  const { role } = useAuth()
  const { latitude, longitude, loading: geoLoading } = useGeolocation()
  const [records, setRecords] = useState<WaterRecord[]>([])
  const [filterType, setFilterType] = useState<ValveType | ''>('')
  const [filterMaterial, setFilterMaterial] = useState<PipeMaterial | ''>('')
  const [generatingPdf, setGeneratingPdf] = useState(false)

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

  async function exportPDF() {
    setGeneratingPdf(true)
    try {
      // Carrega o jspdf sob demanda para não pesar o bundle principal
      const { exportRecordsPdf } = await import('../services/pdf')
      await exportRecordsPdf({
        rows: filtered.map((r) => ({
          address: r.address || `Válvula ${TYPE_LABELS[r.type] ?? r.type}`,
          type: TYPE_LABELS[r.type] ?? r.type,
          diameterMm: r.diameterMm,
          material: MATERIAL_LABELS[r.material] ?? r.material,
          status: STATUS_CONFIG[r.status]?.label ?? r.status,
          createdAt: new Date(r.createdAt).toLocaleDateString('pt-BR'),
          author: r.authorName || '—',
        })),
        totals,
        filters: {
          type: filterType ? (TYPE_LABELS[filterType] ?? filterType) : 'Todos',
          material: filterMaterial ? (MATERIAL_LABELS[filterMaterial] ?? filterMaterial) : 'Todos',
        },
      })
    } finally {
      setGeneratingPdf(false)
    }
  }

  if (role !== 'admin' && geoLoading && records.length === 0) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-muted-foreground">
        <div className="text-3xl">📡</div>
        <p className="font-medium">Aguardando localização…</p>
        <p className="text-sm">Os registros próximos serão carregados em instantes.</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/40 pb-20">
      {/* Cabeçalho azul */}
      <div className="bg-primary px-4 pb-6 pt-4 text-primary-foreground">
        <h2 className="text-xl font-semibold text-primary-foreground">Relatórios</h2>
        {records.length > 0 && (
          <p className="mt-1 text-sm text-primary-foreground/85">{records.length} registros</p>
        )}
      </div>

      <div className="mx-auto max-w-[600px] p-4">
        {/* Cards de resumo */}
        <div className="mb-4 flex gap-2">
          <SummaryCard label="Total" value={totals.total} color="#1976d2" icon="📋" />
          <SummaryCard label="Sincronizados" value={totals.synced} color="#2e7d32" icon="✅" />
          <SummaryCard label="Pendentes" value={totals.pending} color="#e65100" icon="⏳" />
          {totals.error > 0 && (
            <SummaryCard label="Com erro" value={totals.error} color="#c62828" icon="⚠️" />
          )}
        </div>

        {/* Distribuição por tipo */}
        {Object.keys(byType).length > 0 && (
          <div className="mb-4 flex flex-col gap-2.5 rounded-xl bg-card px-4 py-3.5 shadow-sm">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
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
        <div className="mb-4 flex flex-col gap-2.5 rounded-xl bg-card px-4 py-3.5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Filtrar</p>
          <div className="flex flex-wrap gap-2">
            <Select value={filterType || ALL} onValueChange={(v) => setFilterType(v === ALL ? '' : (v as ValveType))}>
              <SelectTrigger aria-label="Filtrar por tipo" className="min-w-[120px] flex-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Todos os tipos</SelectItem>
                <SelectItem value="gate">Gaveta</SelectItem>
                <SelectItem value="butterfly">Borboleta</SelectItem>
                <SelectItem value="ball">Esfera</SelectItem>
                <SelectItem value="check">Retenção</SelectItem>
                <SelectItem value="other">Outro</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterMaterial || ALL} onValueChange={(v) => setFilterMaterial(v === ALL ? '' : (v as PipeMaterial))}>
              <SelectTrigger aria-label="Filtrar por material da rede" className="min-w-[120px] flex-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Todos os materiais</SelectItem>
                <SelectItem value="pvc">PVC Soldável</SelectItem>
                <SelectItem value="pvc_defofo">PVC DEFOFO</SelectItem>
                <SelectItem value="pvc_pba">PVC PBA</SelectItem>
                <SelectItem value="ferro_fundido">Ferro Fundido</SelectItem>
                <SelectItem value="amianto">Amianto</SelectItem>
                <SelectItem value="pead">PEAD</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2">
            <Button onClick={exportCSV} variant="outline" className="flex-1">
              <Download className="size-4" /> CSV ({filtered.length})
            </Button>
            <Button onClick={exportPDF} disabled={generatingPdf} className="flex-1">
              <FileText className="size-4" /> {generatingPdf ? 'Gerando…' : `PDF (${filtered.length})`}
            </Button>
          </div>
        </div>

        {/* Lista */}
        {filtered.length === 0 ? (
          <div className="px-4 py-8 text-center text-muted-foreground">
            <Search className="mx-auto mb-2 size-8" />
            <p className="font-medium">Nenhum registro encontrado</p>
          </div>
        ) : (
          <ul className="flex list-none flex-col gap-2 p-0">
            {filtered.map((r) => {
              const status = STATUS_CONFIG[r.status]
              return (
                <li
                  key={r.id}
                  className="rounded-xl bg-card shadow-sm"
                  style={{ borderLeft: `4px solid ${TYPE_COLOR[r.type] ?? '#bdbdbd'}` }}
                >
                  <Link
                    to={`/records/${r.id}`}
                    className="flex items-center justify-between gap-3 p-3.5 text-inherit no-underline"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="truncate text-sm font-semibold">
                        {r.address || `Válvula ${TYPE_LABELS[r.type] ?? r.type}`}
                      </span>
                      {r.address && (
                        <span className="text-xs text-muted-foreground">
                          Válvula {TYPE_LABELS[r.type] ?? r.type}
                        </span>
                      )}
                      <span className="text-sm text-foreground/70">
                        Diâmetro da rede: {r.diameterMm} mm · {MATERIAL_LABELS[r.material] ?? r.material}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(r.createdAt).toLocaleDateString('pt-BR')} · {r.authorName || '—'}
                      </span>
                    </div>
                    <span
                      className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold"
                      style={{ background: status.bg, color: status.color }}
                    >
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
