// Reduz a pegada de memória e o tamanho de upload das fotos tiradas em campo.
// Fotos de câmera de celular saem com 3–5 MB (12 MP+); em aparelhos Android com
// pouca RAM, acumular vários desses Blobs em memória aumenta a chance do sistema
// matar a WebView ao abrir a câmera nativa (perdendo o cadastro em andamento).
// Reescalamos para no máx. MAX_DIMENSION e reencodamos em JPEG.

const MAX_DIMENSION = 1600
const QUALITY = 0.7

export async function compressImage(file: Blob): Promise<Blob> {
  // Só processa imagens; qualquer outra coisa volta intacta.
  if (!file.type.startsWith('image/')) return file

  try {
    // imageOrientation: 'from-image' respeita o EXIF (evita foto deitada).
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return file
    }
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', QUALITY),
    )
    // Libera a memória do canvas de imediato.
    canvas.width = 0
    canvas.height = 0

    if (!blob) return file
    // Imagem já pequena pode ficar maior após o reencode — nesse caso mantém a original.
    return blob.size < file.size ? blob : file
  } catch {
    // Qualquer falha de decode/encode: preserva o arquivo original.
    return file
  }
}
