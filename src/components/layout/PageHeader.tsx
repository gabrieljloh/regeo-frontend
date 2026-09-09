import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'

interface PageHeaderProps {
  title: string
  subtitle?: ReactNode
  onBack?: () => void
  backLabel?: string
  /** Cor de fundo do cabeçalho (padrão: azul da marca) */
  className?: string
  /** Ações extras (ex.: botões) renderizadas abaixo do título */
  children?: ReactNode
}

export function PageHeader({ title, subtitle, onBack, backLabel = 'Voltar', className, children }: PageHeaderProps) {
  return (
    <div className={className ?? 'bg-primary px-4 pb-6 pt-4 text-primary-foreground'}>
      <div className="mx-auto max-w-3xl">
      {onBack && (
        <button
          onClick={onBack}
          className="mb-3 inline-flex items-center gap-1 rounded-lg bg-white/20 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-white/30"
        >
          <ArrowLeft className="size-4" /> {backLabel}
        </button>
      )}
      <h2 className="text-xl font-semibold text-primary-foreground">{title}</h2>
      {subtitle && <div className="mt-1 text-sm text-primary-foreground/85">{subtitle}</div>}
      {children}
      </div>
    </div>
  )
}
