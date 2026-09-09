export const valveLabels: Record<string, string> = { gate: 'Gaveta', butterfly: 'Borboleta', ball: 'Esfera', check: 'Retenção', other: 'Outro' }
export interface Filters { search: string; type: string; status: string }
export const emptyFilters: Filters = { search: '', type: '', status: '' }

export function matchesFilters(record: { address?: string; authorName: string; type: string; status: string }, filters: Filters) {
  const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  return (!filters.type || record.type === filters.type) && (!filters.status || record.status === filters.status)
    && normalize(`${record.address ?? ''} ${record.authorName} ${valveLabels[record.type] ?? ''}`).includes(normalize(filters.search))
}
