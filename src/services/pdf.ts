import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

export interface PdfRow {
  address: string
  bairro: string
  position: string
  type: string
  diameterMm: number
  material: string
  status: string
  createdAt: string
  author: string
}

export interface ExportPdfParams {
  rows: PdfRow[]
  totals: { total: number; synced: number; pending: number; error: number }
  filters: { position: string; material: string; bairro: string }
}

const BRAND: [number, number, number] = [25, 118, 210]

async function loadImageDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const blob = await res.blob()
    return await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

export async function exportRecordsPdf({ rows, totals, filters }: ExportPdfParams): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const marginX = 14

  // Cabeçalho com logo do app
  const logo = await loadImageDataUrl('/pwa-192x192.png')
  const textX = marginX + (logo ? 18 : 0)
  if (logo) doc.addImage(logo, 'PNG', marginX, 11, 14, 14)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(BRAND[0], BRAND[1], BRAND[2])
  doc.text('ReGeo', textX, 18)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.setTextColor(70)
  doc.text('Relatório de Registros', textX, 24)

  doc.setDrawColor(BRAND[0], BRAND[1], BRAND[2])
  doc.setLineWidth(0.4)
  doc.line(marginX, 30, pageWidth - marginX, 30)

  // Metadados
  doc.setFontSize(9)
  doc.setTextColor(90)
  doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, marginX, 37)
  doc.text(`Filtros — Posição: ${filters.position}  |  Material: ${filters.material}  |  Bairro: ${filters.bairro}`, marginX, 42)

  // Totais
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(BRAND[0], BRAND[1], BRAND[2])
  doc.text(
    `Total: ${totals.total}     Sincronizados: ${totals.synced}     Pendentes: ${totals.pending}     Com erro: ${totals.error}`,
    marginX,
    49,
  )

  // Tabela
  autoTable(doc, {
    startY: 54,
    head: [['Endereço', 'Bairro', 'Situação', 'Tipo', 'Diâm. (mm)', 'Material', 'Status', 'Criado em', 'Autor']],
    body: rows.map((r) => [
      r.address,
      r.bairro,
      r.position,
      r.type,
      String(r.diameterMm),
      r.material,
      r.status,
      r.createdAt,
      r.author,
    ]),
    styles: { fontSize: 8, cellPadding: 2, overflow: 'linebreak' },
    headStyles: { fillColor: BRAND, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    columnStyles: { 4: { halign: 'right' } },
    margin: { left: marginX, right: marginX },
  })

  // Rodapé com numeração de página
  const pageCount = doc.getNumberOfPages()
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(150)
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    const pageHeight = doc.internal.pageSize.getHeight()
    doc.text('ReGeo — Registros de rede de água', marginX, pageHeight - 8)
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - marginX, pageHeight - 8, { align: 'right' })
  }

  doc.save(`relatorio-registros-${new Date().toISOString().slice(0, 10)}.pdf`)
}
