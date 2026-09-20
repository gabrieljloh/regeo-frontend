export const valveLabels: Record<string, string> = { gate: 'Gaveta', butterfly: 'Borboleta', ball: 'Esfera', check: 'Retenção', other: 'Outro' }

// Estado derivado da válvula — fonte única para cor, selo e filtro (Lista + Mapa).
// Depende da POSIÇÃO (openingStatus) e, quando fechada, de acts_as_discharge.
export type ValveState = 'open' | 'partial' | 'discharge' | 'closed' | 'unknown'

export function valveStateOf(r: { openingStatus?: string | null; actsAsDischarge?: boolean | null }): ValveState {
  switch (r.openingStatus) {
    case 'fully_open': return 'open'
    case 'partially_open': return 'partial'
    case 'fully_closed': return r.actsAsDischarge ? 'discharge' : 'closed'
    default: return 'unknown'
  }
}

export const valveStateConfig: Record<ValveState, { label: string; badge: string; color: string }> = {
  open: { label: 'Aberta', badge: 'REG', color: '#1565C0' }, // azul
  partial: { label: 'Parcialmente aberta', badge: 'REG', color: '#2e7d32' }, // verde
  discharge: { label: 'Descarga', badge: 'DES', color: '#c62828' }, // vermelho
  closed: { label: 'Fechada / manutenção', badge: 'FEC', color: '#c62828' }, // vermelho
  unknown: { label: 'Não informado', badge: 'N/I', color: '#9e9e9e' }, // cinza
}

// Ordem de exibição no filtro de posição.
export const valveStateOrder: ValveState[] = ['open', 'partial', 'discharge', 'closed', 'unknown']

// Rótulo do grupo "sem bairro" na Lista.
export const BAIRRO_NAO_INFORMADO = 'Bairro não informado'

// Bairro de um registro para agrupamento. Usa o campo dedicado; como rede de
// segurança para registros antigos ainda sem backfill, deriva do trecho após a
// primeira vírgula do address (formato legado "logradouro, bairro").
export function bairroOf(r: { bairro?: string | null; address?: string | null }): string {
  const b = r.bairro?.trim()
  if (b) return b
  const addr = r.address ?? ''
  const idx = addr.indexOf(',')
  if (idx >= 0) {
    const rest = addr.slice(idx + 1).trim()
    if (rest) return rest
  }
  return ''
}

// Agrupa registros por bairro, ordenando os grupos alfabeticamente (pt-BR) e
// deixando o grupo "sem bairro" por último.
export function groupByBairro<T extends { bairro?: string | null; address?: string | null }>(
  records: T[],
): { bairro: string; records: T[] }[] {
  const groups = new Map<string, T[]>()
  for (const r of records) {
    const key = bairroOf(r) || BAIRRO_NAO_INFORMADO
    const list = groups.get(key)
    if (list) list.push(r)
    else groups.set(key, [r])
  }
  return [...groups.entries()]
    .map(([bairro, records]) => ({ bairro, records }))
    .sort((a, b) => {
      if (a.bairro === BAIRRO_NAO_INFORMADO) return 1
      if (b.bairro === BAIRRO_NAO_INFORMADO) return -1
      return a.bairro.localeCompare(b.bairro, 'pt-BR')
    })
}

export interface Filters { search: string; type: string; valveState: string; status: string }
export const emptyFilters: Filters = { search: '', type: '', valveState: '', status: '' }

export function matchesFilters(
  record: { address?: string; bairro?: string; authorName: string; type: string; status: string; openingStatus?: string | null; actsAsDischarge?: boolean | null },
  filters: Filters,
) {
  const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  return (!filters.type || record.type === filters.type)
    && (!filters.valveState || valveStateOf(record) === filters.valveState)
    && (!filters.status || record.status === filters.status)
    && normalize(`${record.address ?? ''} ${record.bairro ?? ''} ${record.authorName} ${valveLabels[record.type] ?? ''}`).includes(normalize(filters.search))
}
