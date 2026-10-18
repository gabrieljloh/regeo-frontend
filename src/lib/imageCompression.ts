// Reduz a pegada de memória e o tamanho de upload das fotos tiradas em campo.
// Fotos de câmera de celular saem com 3–5 MB (12 MP+); em aparelhos Android com
// pouca RAM, acumular vários desses Blobs em memória aumenta a chance do sistema
// matar a WebView ao abrir a câmera nativa (perdendo o cadastro em andamento).
// Reescalamos para no máx. MAX_DIMENSION e reencodamos em JPEG.

const MAX_DIMENSION = 1600
const QUALITY = 0.7

// Orientação EXIF: deixamos o PRÓPRIO browser aplicar via `from-image`.
//
// Já tentamos ler o EXIF e rotacionar no canvas à mão (com `imageOrientation:
// 'none'`), mas o Safari/WebKit do iOS IGNORA a opção 'none' e já devolve o
// bitmap auto-rotacionado — então aplicar a rotação de novo deixava a foto
// deitada no iPhone (rotação dupla). Com 'from-image', tanto o Chrome do Android
// quanto o Safari do iOS entregam o bitmap já na orientação certa e nós só
// reescalamos; o JPEG reencodado sai com a orientação "assada" nos pixels
// (sem tag EXIF), idêntico em qualquer navegador.
export async function compressImage(file: Blob): Promise<Blob> {
  // Só processa imagens; qualquer outra coisa volta intacta.
  if (!file.type.startsWith('image/')) return file

  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height))
    const w = Math.round(bitmap.width * scale)
    const h = Math.round(bitmap.height * scale)

    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return file
    }
    ctx.drawImage(bitmap, 0, 0, w, h)
    bitmap.close()

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', QUALITY),
    )
    // Libera a memória do canvas de imediato.
    canvas.width = 0
    canvas.height = 0

    if (!blob) return file
    // Imagem já pequena pode ficar maior após o reencode — nesse caso mantém a
    // original (que, por conservar o EXIF, também é exibida na orientação certa
    // por <img>, cujo padrão é image-orientation: from-image).
    return blob.size < file.size ? blob : file
  } catch {
    // Qualquer falha de decode/encode: preserva o arquivo original.
    return file
  }
}
