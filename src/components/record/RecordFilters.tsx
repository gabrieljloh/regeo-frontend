import { Search, SlidersHorizontal } from 'lucide-react'
import { valveLabels, valveStateConfig, valveStateOrder, emptyFilters, type Filters } from '../../lib/recordFilters'

// categoryField controla o primeiro dropdown: 'type' (Relatórios) mostra o tipo
// de válvula; 'valveState' (Lista) mostra a posição/estado (REG/DES/FEC/N-I).
export function RecordFilters({ value, onChange, categoryField = 'type' }: { value: Filters; onChange: (value: Filters) => void; categoryField?: 'type' | 'valveState' }) {
  const field = 'h-12 min-w-0 w-full rounded-xl border border-border bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary'
  return <div className="flex flex-col gap-3">
    <div className="relative"><Search aria-hidden="true" className="absolute left-3 top-4 size-4 text-muted-foreground" /><input aria-label="Buscar registros" placeholder="Buscar por endereço ou autor" value={value.search} onChange={(e) => onChange({ ...value, search: e.target.value })} className={`${field} pl-10`} /></div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {categoryField === 'valveState'
        ? <select aria-label="Posição da válvula" value={value.valveState} onChange={(e) => onChange({ ...value, valveState: e.target.value })} className={field}><option value="">Todas as posições</option>{valveStateOrder.map((key) => <option key={key} value={key}>{valveStateConfig[key].label}</option>)}</select>
        : <select aria-label="Tipo de registro" value={value.type} onChange={(e) => onChange({ ...value, type: e.target.value })} className={field}><option value="">Todos os tipos</option>{Object.entries(valveLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>}
      <select aria-label="Situação de sincronização" value={value.status} onChange={(e) => onChange({ ...value, status: e.target.value })} className={field}><option value="">Todas as situações</option><option value="synced">Sincronizados</option><option value="pending">Pendentes</option><option value="error">Com erro</option></select>
    </div>
    {(value.search || value.type || value.valveState || value.status) && <button type="button" onClick={() => onChange(emptyFilters)} className="flex min-h-11 items-center gap-2 self-start text-sm font-medium text-primary"><SlidersHorizontal className="size-4" /> Limpar filtros</button>}
  </div>
}
