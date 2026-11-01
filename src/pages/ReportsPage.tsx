import { PageHeader } from '../components/layout/PageHeader'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Download, FileText, Search, SlidersHorizontal } from 'lucide-react'
import { useRecordCollection } from '../hooks/useRecordCollection'
import { RecordFilters } from '../components/record/RecordFilters'
import { Pager, PAGE_SIZE } from '../components/record/Pager'
import { emptyFilters, matchesFilters, valveStateOf, valveStateConfig, bairroOf, BAIRRO_NAO_INFORMADO, type ValveState } from '../lib/recordFilters'
import { CollectionState } from '../components/record/CollectionState'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { PipeMaterial, RecordStatus } from '../types'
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

const STATUS_CONFIG: Record<RecordStatus, { label: string; bg: string; color: string; icon: string }> = {
  synced:  { label: 'Sincronizado', bg: '#e8f5e9', color: '#1565c0', icon: '✓' },
  pending: { label: 'Pendente',     bg: '#fff3e0', color: '#e65100', icon: '' },
  error:   { label: 'Erro',         bg: '#fce4ec', color: '#c62828', icon: '✕' },
}

const ALL = 'all'

function SummaryCard({ label, value, color, icon }: { label: string; value: number; color: string; icon: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card px-3 py-4 text-left">
      {icon && <div className="mb-0.5 text-lg">{icon}</div>}
      <div className="text-2xl font-bold leading-tight" style={{ color }}>{value}</div>
      <div className="mt-1 text-xs font-medium text-muted-foreground">{label}</div>
    </div>
  )
}

function StateBar({ state, count, total }: { state: ValveState; count: number; total: number }) {
  const pct = total > 0 ? (count / total) * 100 : 0
  const { label, color } = valveStateConfig[state]
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-28 shrink-0 text-sm font-medium text-foreground/80">
        {label}
      </span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="w-6 text-right text-sm font-bold" style={{ color }}>{count}</span>
    </div>
  )
}

function BairroBar({ label, count, total }: { label: string; count: number; total: number }) {
  const pct = total > 0 ? (count / total) * 100 : 0
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-28 shrink-0 truncate text-sm font-medium text-foreground/80" title={label}>
        {label}
      </span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-6 text-right text-sm font-bold text-primary">{count}</span>
    </div>
  )
}

export function ReportsPage() {
  // Relatório = registros existentes no servidor. Cadastros locais ainda não
  // sincronizados não entram nos totais nem na exportação (evita IDs local-N).
  const { records, loading, error, retry } = useRecordCollection(CITY_RADIUS, { includeLocal: false, cacheKey: 'regeo:reports-records' })
  const [filters, setFilters] = useState(emptyFilters)
  const filterState = filters.valveState
  const [from, setFrom] = useState('')
  const [until, setUntil] = useState('')
  const [filterMaterial, setFilterMaterial] = useState<PipeMaterial | ''>('')
  const [filterBairro, setFilterBairro] = useState('')
  const [exportError, setExportError] = useState('')
  const [generatingPdf, setGeneratingPdf] = useState(false)
  // Painel de filtros recolhido por padrão para não ocupar a tela; o botão
  // "Filtros" (ao lado do título) abre/fecha e mostra quantos estão ativos.
  const [showFilters, setShowFilters] = useState(false)
  // Gráficos de distribuição também começam recolhidos; o usuário expande sob demanda.
  const [showByState, setShowByState] = useState(false)
  const [showByBairro, setShowByBairro] = useState(false)
  const activeFilterCount =
    (filters.search ? 1 : 0) + (filters.type ? 1 : 0) + (filters.valveState ? 1 : 0) +
    (filters.status ? 1 : 0) + (from ? 1 : 0) + (until ? 1 : 0) +
    (filterMaterial ? 1 : 0) + (filterBairro ? 1 : 0)

  // Bairros presentes nos registros (rótulo de grupo), ordenados; "não
  // informado" por último. Base do Select de filtro por bairro.
  const bairroOptions = useMemo(() => {
    const set = new Set<string>()
    for (const r of records) set.add(bairroOf(r) || BAIRRO_NAO_INFORMADO)
    return [...set].sort((a, b) => {
      if (a === BAIRRO_NAO_INFORMADO) return 1
      if (b === BAIRRO_NAO_INFORMADO) return -1
      return a.localeCompare(b, 'pt-BR')
    })
  }, [records])

  const filtered = useMemo(
    () => records.filter((r) => {
      if (!matchesFilters(r, filters)) return false
      if (from && r.createdAt < new Date(`${from}T00:00:00`).toISOString()) return false
      if (until && r.createdAt > new Date(`${until}T23:59:59.999`).toISOString()) return false
      if (filterMaterial && r.material !== filterMaterial) return false
      if (filterBairro && (bairroOf(r) || BAIRRO_NAO_INFORMADO) !== filterBairro) return false
      return true
    }),
    [records, filters, filterMaterial, filterBairro, from, until],
  )

  const totals = useMemo(() => ({
    total: filtered.length,
    synced: filtered.filter((r) => r.status === 'synced').length,
    pending: filtered.filter((r) => r.status === 'pending').length,
    error: filtered.filter((r) => r.status === 'error').length,
  }), [filtered])

  // Paginação apenas da LISTA exibida; resumos, gráficos e exportação (CSV/PDF)
  // seguem usando `filtered` por inteiro. Volta para a 1ª página quando o
  // resultado muda de filtro, e o safePage evita página fora do intervalo.
  const [page, setPage] = useState(1)
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const pageItems = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  )
  useEffect(() => {
    setPage(1)
  }, [filters, from, until, filterMaterial, filterBairro])

  const byState = useMemo(
    () => filtered.reduce<Record<string, number>>((acc, r) => {
      const s = valveStateOf(r)
      acc[s] = (acc[s] ?? 0) + 1
      return acc
    }, {}),
    [filtered],
  )

  const byBairro = useMemo(
    () => Object.entries(
      filtered.reduce<Record<string, number>>((acc, r) => {
        const b = bairroOf(r) || BAIRRO_NAO_INFORMADO
        acc[b] = (acc[b] ?? 0) + 1
        return acc
      }, {}),
    ).sort(([, a], [, b]) => b - a),
    [filtered],
  )

  function exportCSV() {
    const header = ['id', 'endereço', 'bairro', 'situação', 'tipo', 'diâmetro_mm', 'material', 'status', 'criado_em', 'autor'].join(',')
    const rows = filtered.map((r) =>
      [r.id, r.address ?? '', bairroOf(r), valveStateConfig[valveStateOf(r)].label, r.type, r.diameterMm, r.material, r.status, r.createdAt, r.authorName].map((value) => { const text = String(value ?? ''); return `"${(/^[=+@\-\t\r]/.test(text) ? "'" + text : text).replace(/"/g, '""')}"` }).join(','),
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
    setExportError('')
    setGeneratingPdf(true)
    try {
      // Carrega o jspdf sob demanda para não pesar o bundle principal
      const { exportRecordsPdf } = await import('../services/pdf')
      await exportRecordsPdf({
        rows: filtered.map((r) => ({
          address: r.address || `Válvula ${TYPE_LABELS[r.type] ?? r.type}`,
          bairro: bairroOf(r) || '—',
          position: valveStateConfig[valveStateOf(r)].label,
          type: TYPE_LABELS[r.type] ?? r.type,
          diameterMm: r.diameterMm,
          material: MATERIAL_LABELS[r.material] ?? r.material,
          status: STATUS_CONFIG[r.status]?.label ?? r.status,
          createdAt: new Date(r.createdAt).toLocaleDateString('pt-BR'),
          author: r.authorName || '—',
        })),
        totals,
        filters: {
          position: filterState ? valveStateConfig[filterState as ValveState].label : 'Todas',
          material: filterMaterial ? (MATERIAL_LABELS[filterMaterial] ?? filterMaterial) : 'Todos',
          bairro: filterBairro || 'Todos',
        },
      })
    } catch {
      setExportError('Não foi possível gerar o PDF. Tente novamente.')
    } finally {
      setGeneratingPdf(false)
    }
  }

  return (
    <div className="min-h-full bg-muted/30 pb-8">
      <PageHeader title="Relatórios" subtitle="Filtre, confira os totais e exporte os registros." />

      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <CollectionState loading={loading} error={error} empty={false} retry={retry} />
        {/* Filtros + exportar */}
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Refinar relatório</h3>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              className="flex min-h-9 items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <SlidersHorizontal className="size-4" />
              {showFilters ? 'Ocultar filtros' : 'Filtros'}
              {activeFilterCount > 0 && (
                <span className="flex size-5 items-center justify-center rounded-full bg-primary text-xs font-bold leading-none text-primary-foreground">{activeFilterCount}</span>
              )}
            </button>
          </div>
          {showFilters && (
          <>
          <RecordFilters value={filters} onChange={setFilters} categoryField="valveState" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex min-w-0 flex-col text-xs font-medium text-muted-foreground">De<input aria-label="Data inicial" type="date" value={from} max={until || undefined} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-12 w-full min-w-0 appearance-none rounded-xl border border-border bg-white px-3 text-sm text-foreground" /></label>
            <label className="flex min-w-0 flex-col text-xs font-medium text-muted-foreground">Até<input aria-label="Data final" type="date" value={until} min={from || undefined} onChange={(e) => setUntil(e.target.value)} className="mt-1 h-12 w-full min-w-0 appearance-none rounded-xl border border-border bg-white px-3 text-sm text-foreground" /></label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select value={filterMaterial || ALL} onValueChange={(v) => setFilterMaterial(v === ALL ? '' : (v as PipeMaterial))}>
              <SelectTrigger aria-label="Filtrar por material da rede" className="h-12 w-full"><SelectValue /></SelectTrigger>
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
            <Select value={filterBairro || ALL} onValueChange={(v) => setFilterBairro(v === ALL ? '' : v)}>
              <SelectTrigger aria-label="Filtrar por bairro" className="h-12 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Todos os bairros</SelectItem>
                {bairroOptions.map((b) => (
                  <SelectItem key={b} value={b}>{b}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {(from || until || filterMaterial || filterBairro) && <button type="button" onClick={() => { setFilters(emptyFilters); setFrom(''); setUntil(''); setFilterMaterial(''); setFilterBairro('') }} className="flex min-h-11 items-center gap-2 self-start text-sm font-medium text-primary"><SlidersHorizontal className="size-4" /> Limpar todos os filtros</button>}
          </>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Button onClick={exportCSV} disabled={!filtered.length} variant="outline" className="h-12 w-full">
              <Download className="size-4" /> CSV ({filtered.length})
            </Button>
            <Button onClick={exportPDF} disabled={generatingPdf || !filtered.length} className="h-12 w-full">
              <FileText className="size-4" /> {generatingPdf ? 'Gerando…' : `PDF (${filtered.length})`}
            </Button>
          </div>
        </div>

        {exportError && <p role="alert" className="mb-4 text-sm text-destructive">{exportError}</p>}
        {/* Cards de resumo */}
        <div className={`mb-5 grid grid-cols-2 gap-3 ${totals.error > 0 ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
          <SummaryCard label="No relatório" value={totals.total} color="#1976d2" icon="" />
          <SummaryCard label="Sincronizados" value={totals.synced} color="#2e7d32" icon="" />
          <SummaryCard label="Pendentes" value={totals.pending} color="#e65100" icon="" />
          {totals.error > 0 && (
            <SummaryCard label="Com erro" value={totals.error} color="#c62828" icon="" />
          )}
        </div>

        {/* Distribuição por situação (posição da válvula) */}
        {Object.keys(byState).length > 0 && (
          <div className="mb-4 flex flex-col gap-2.5 rounded-xl border border-border bg-card px-4 py-4">
            <button
              type="button"
              onClick={() => setShowByState((v) => !v)}
              aria-expanded={showByState}
              className="flex items-center justify-between gap-2 text-left"
            >
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Por situação da válvula
              </span>
              <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${showByState ? 'rotate-180' : ''}`} />
            </button>
            {showByState && Object.entries(byState)
              .sort(([, a], [, b]) => b - a)
              .map(([state, count]) => (
                <StateBar key={state} state={state as ValveState} count={count} total={totals.total} />
              ))}
          </div>
        )}

        {/* Distribuição por bairro */}
        {byBairro.length > 0 && (
          <div className="mb-4 flex flex-col gap-2.5 rounded-xl border border-border bg-card px-4 py-4">
            <button
              type="button"
              onClick={() => setShowByBairro((v) => !v)}
              aria-expanded={showByBairro}
              className="flex items-center justify-between gap-2 text-left"
            >
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Por bairro
              </span>
              <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${showByBairro ? 'rotate-180' : ''}`} />
            </button>
            {showByBairro && byBairro.map(([bairro, count]) => (
              <BairroBar key={bairro} label={bairro} count={count} total={totals.total} />
            ))}
          </div>
        )}

        {/* Lista */}
        {filtered.length === 0 && !loading && !error ? (
          <div className="px-4 py-8 text-center text-muted-foreground">
            <Search className="mx-auto mb-2 size-8" />
            <p className="font-medium">Nenhum registro encontrado</p>
          </div>
        ) : (
          <>
          {filtered.length > 0 && (
            <p className="mb-2 text-xs text-muted-foreground">
              Mostrando {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} de {filtered.length}
            </p>
          )}
          <ul className="flex list-none flex-col gap-2 p-0">
            {pageItems.map((r) => {
              const status = STATUS_CONFIG[r.status]
              return (
                <li
                  key={r.id}
                  className="rounded-xl border border-border bg-card"
                  style={{ borderLeft: `4px solid ${valveStateConfig[valveStateOf(r)].color}` }}
                >
                  <Link
                    to={r.id.startsWith('local-') ? '/list' : `/records/${r.id}`}
                    className="flex items-center justify-between gap-3 p-3.5 text-inherit no-underline"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="truncate text-sm font-semibold">
                        {r.address || valveStateConfig[valveStateOf(r)].label}
                      </span>
                      {r.address && (
                        <span className="text-xs text-muted-foreground">
                          {valveStateConfig[valveStateOf(r)].label}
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
          <Pager page={safePage} pageCount={pageCount} onChange={setPage} className="mt-4" />
          </>
        )}
      </div>
    </div>
  )
}
