import type { ChangeEvent } from 'react'
import { Camera, Images } from 'lucide-react'
import { compressImage } from '../../lib/imageCompression'

interface PhotoCaptureProps {
  onCapture: (blob: Blob) => void
  disabled?: boolean
}

const labelClass =
  'relative flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-primary/25 bg-primary/5 px-3 py-3 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 focus-within:ring-2 focus-within:ring-primary has-disabled:opacity-50'

export function PhotoCapture({ onCapture, disabled = false }: PhotoCaptureProps) {
  async function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget
    const files = input.files ? Array.from(input.files) : []
    // Limpa o valor cedo (antes do await) para permitir recapturar o mesmo arquivo.
    input.value = ''
    for (const file of files) {
      // Comprime antes de guardar em memória: reduz o risco da WebView ser morta
      // em aparelhos com pouca RAM. Falha na compressão cai para o arquivo original.
      const blob = await compressImage(file).catch(() => file)
      onCapture(blob)
    }
  }

  return (
    <div className="flex gap-2">
      {/* capture="environment" abre a câmera nativa (traseira) direto no celular.
          Funciona no PWA standalone do iOS, onde getUserMedia é bloqueado. */}
      <label className={labelClass}>
        <Camera className="size-4" /> Câmera
        <input
          type="file"
          accept="image/*"
          capture="environment"
          aria-label="Tirar foto"
          disabled={disabled}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
          onChange={handleFiles}
        />
      </label>
      <label className={labelClass}>
        <Images className="size-4" /> Galeria
        <input
          type="file"
          accept="image/*"
          multiple
          aria-label="Selecionar fotos da galeria"
          disabled={disabled}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
          onChange={handleFiles}
        />
      </label>
    </div>
  )
}
