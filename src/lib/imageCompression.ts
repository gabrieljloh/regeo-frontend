// Reduz a pegada de memória e o tamanho de upload das fotos tiradas em campo.
// Fotos de câmera de celular saem com 3–5 MB (12 MP+); em aparelhos Android com
// pouca RAM, acumular vários desses Blobs em memória aumenta a chance do sistema
// matar a WebView ao abrir a câmera nativa (perdendo o cadastro em andamento).
// Reescalamos para no máx. MAX_DIMENSION e reencodamos em JPEG.

const MAX_DIMENSION = 1600
const QUALITY = 0.7

// Lê a orientação EXIF (1..8) de um JPEG, ou 1 (normal) se ausente/inaplicável.
// Fazemos isso manualmente porque nem todo browser honra a opção
// `imageOrientation` do createImageBitmap; sem aplicar a rotação nós mesmos, o
// reencode em JPEG descartaria o EXIF e a foto ficaria deitada.
async function readExifOrientation(file: Blob): Promise<number> {
  try {
    // A orientação vive no APP1 logo no início do arquivo; 64 KB é folgado.
    const view = new DataView(await file.slice(0, 65536).arrayBuffer())
    if (view.getUint16(0, false) !== 0xffd8) return 1 // não é JPEG
    const length = view.byteLength
    let offset = 2
    while (offset < length) {
      const marker = view.getUint16(offset, false)
      offset += 2
      if (marker === 0xffe1) {
        // APP1: confere "Exif\0\0"
        if (view.getUint32(offset + 2, false) !== 0x45786966) return 1
        const little = view.getUint16(offset + 8, false) === 0x4949
        const tiff = offset + 8
        const dirStart = tiff + view.getUint32(offset + 12, little)
        const entries = view.getUint16(dirStart, little)
        for (let i = 0; i < entries; i++) {
          const entry = dirStart + 2 + i * 12
          if (view.getUint16(entry, little) === 0x0112) {
            return view.getUint16(entry + 8, little) || 1
          }
        }
        return 1
      } else if ((marker & 0xff00) !== 0xff00) {
        break // fora da faixa de marcadores
      } else {
        offset += view.getUint16(offset, false) // pula o segmento
      }
    }
  } catch {
    /* qualquer falha de parse: assume orientação normal */
  }
  return 1
}

// Aplica a transformação EXIF ao contexto. w/h são as dimensões (já escaladas)
// da imagem NÃO rotacionada; para 5..8 o canvas troca largura/altura.
function applyOrientation(ctx: CanvasRenderingContext2D, orientation: number, w: number, h: number) {
  switch (orientation) {
    case 2: ctx.transform(-1, 0, 0, 1, w, 0); break
    case 3: ctx.transform(-1, 0, 0, -1, w, h); break
    case 4: ctx.transform(1, 0, 0, -1, 0, h); break
    case 5: ctx.transform(0, 1, 1, 0, 0, 0); break
    case 6: ctx.transform(0, 1, -1, 0, h, 0); break
    case 7: ctx.transform(0, -1, -1, 0, h, w); break
    case 8: ctx.transform(0, -1, 1, 0, 0, w); break
    default: break // 1 (ou desconhecido): sem transformação
  }
}

export async function compressImage(file: Blob): Promise<Blob> {
  // Só processa imagens; qualquer outra coisa volta intacta.
  if (!file.type.startsWith('image/')) return file

  try {
    const orientation = await readExifOrientation(file)
    // 'none' força pixels crus (sem auto-rotação do browser); aplicamos o EXIF
    // manualmente para o resultado ser idêntico em qualquer navegador.
    const bitmap = await createImageBitmap(file, { imageOrientation: 'none' })
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height))
    const w = Math.round(bitmap.width * scale)
    const h = Math.round(bitmap.height * scale)
    const swap = orientation >= 5 && orientation <= 8

    const canvas = document.createElement('canvas')
    canvas.width = swap ? h : w
    canvas.height = swap ? w : h
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return file
    }
    applyOrientation(ctx, orientation, w, h)
    ctx.drawImage(bitmap, 0, 0, w, h)
    bitmap.close()

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', QUALITY),
    )
    // Libera a memória do canvas de imediato.
    canvas.width = 0
    canvas.height = 0

    if (!blob) return file
    // Imagem já pequena e sem rotação pode ficar maior após o reencode — nesse
    // caso mantém a original. Se houve rotação, o reencode é necessário mesmo
    // que maior, senão a foto sairia deitada.
    return orientation !== 1 || blob.size < file.size ? blob : file
  } catch {
    // Qualquer falha de decode/encode: preserva o arquivo original.
    return file
  }
}
