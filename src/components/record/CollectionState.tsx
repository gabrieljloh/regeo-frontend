import { LoaderCircle, Search, TriangleAlert } from 'lucide-react'
import { Button } from '../ui/button'

export function CollectionState({ loading, error, empty, retry }: { loading: boolean; error: string; empty: boolean; retry: () => void }) {
  if (error) return <div role="alert" className="my-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><TriangleAlert className="mb-2 size-5" /><p>{error}</p><Button variant="outline" onClick={retry} className="mt-3 min-h-11">Tentar novamente</Button></div>
  if (loading) return <div role="status" className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground"><LoaderCircle className="size-4 motion-safe:animate-spin" /> Carregando registros…</div>
  if (empty) return <div className="py-10 text-center text-muted-foreground"><Search className="mx-auto mb-3 size-7" /><p className="font-medium text-foreground">Nenhum registro encontrado</p><p className="mt-1 text-sm">Ajuste os filtros ou tente outra busca.</p></div>
  return null
}
