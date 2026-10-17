import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const PAGE_SIZE = 10

interface PagerProps {
  page: number
  pageCount: number
  onChange: (page: number) => void
  className?: string
}

// Paginação simples (Anterior / Página X de Y / Próxima), com alvos de toque
// grandes para uso em campo no celular. Some sozinha quando há só uma página.
export function Pager({ page, pageCount, onChange, className }: PagerProps) {
  if (pageCount <= 1) return null
  return (
    <div className={cn('flex items-center justify-between gap-2', className)}>
      <Button
        type="button"
        variant="outline"
        className="h-10 px-3"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft className="size-4" /> Anterior
      </Button>
      <span className="text-sm font-medium text-muted-foreground" aria-live="polite">
        Página {page} de {pageCount}
      </span>
      <Button
        type="button"
        variant="outline"
        className="h-10 px-3"
        disabled={page >= pageCount}
        onClick={() => onChange(page + 1)}
      >
        Próxima <ChevronRight className="size-4" />
      </Button>
    </div>
  )
}
