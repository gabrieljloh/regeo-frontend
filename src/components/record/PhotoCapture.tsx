import type { ChangeEvent } from 'react'
import { Camera, Images } from 'lucide-react'
import { toast } from 'sonner'
import { compressImage } from '../../lib/imageCompression'

// Teto para a compressão: em alguns WebViews de Android fracos o
// createImageBitmap da compressão TRAVA (nunca resolve nem rejeita) na foto
// recém-tirada, e como a captura espera por ele a foto "sumia" (não entrava na
// grade — contador parado em 0). Com o timeout a captura sempre conclui: se a
// compressão não terminar a tempo, segue com o arquivo original (sem perder a
// foto; a imagem maior apenas pesa mais na memória/upload).
const COMPRESS_TIMEOUT_MS = 6000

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

    // DIAGNÓSTICO (caso B2): alguns WebViews de Android voltam da câmera sem
    // anexar o arquivo. O onChange dispara com files vazio, então nada é
    // capturado (contador fica em 0). Avisa o usuário em vez de falhar calado.
    if (files.length === 0) {
      toast.error('A câmera voltou sem foto. Toque em Câmera e tente de novo.')
      return
    }

    for (const file of files) {
      // Comprime antes de guardar em memória: reduz o risco da WebView ser morta
      // em aparelhos com pouca RAM. A compressão corre contra um timeout com
      // fallback para o arquivo original — assim a foto NUNCA é perdida, mesmo se
      // o createImageBitmap travar ou falhar no WebView do Android.
      const TIMED_OUT = Symbol('timeout')
      let result: Blob | typeof TIMED_OUT
      try {
        result = await Promise.race([
          compressImage(file),
          new Promise<typeof TIMED_OUT>((resolve) => setTimeout(() => resolve(TIMED_OUT), COMPRESS_TIMEOUT_MS)),
        ])
      } catch {
        result = file
      }
      if (result === TIMED_OUT) {
        // DIAGNÓSTICO (caso B1): a compressão travou (createImageBitmap não
        // concluiu no tempo). Segue com o original para não perder a foto.
        toast.warning('A foto demorou para processar; salvamos a original.')
        onCapture(file)
      } else {
        onCapture(result)
      }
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
