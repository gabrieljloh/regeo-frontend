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

export interface Filters { search: string; type: string; valveState: string; status: string }
export const emptyFilters: Filters = { search: '', type: '', valveState: '', status: '' }

export function matchesFilters(
  record: { address?: string; authorName: string; type: string; status: string; openingStatus?: string | null; actsAsDischarge?: boolean | null },
  filters: Filters,
) {
  const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  return (!filters.type || record.type === filters.type)
    && (!filters.valveState || valveStateOf(record) === filters.valveState)
    && (!filters.status || record.status === filters.status)
    && normalize(`${record.address ?? ''} ${record.authorName} ${valveLabels[record.type] ?? ''}`).includes(normalize(filters.search))
}
