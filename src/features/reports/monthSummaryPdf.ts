/**
 * PDF del resumen del mes. Igual que el estado de cuenta, carga jsPDF solo
 * cuando alguien lo pide.
 */

import { buildMonthSummary } from './monthSummary'
import type { MonthSummaryInput } from './monthSummary'

const MARGIN = 14
const COLORS = {
  primary: [106, 47, 224] as [number, number, number],
  text: [42, 27, 34] as [number, number, number],
  muted: [134, 112, 124] as [number, number, number],
  panel: [236, 228, 255] as [number, number, number],
}

export async function generateMonthSummaryPdf(
  input: MonthSummaryInput,
  onProgress?: (message: string) => void,
): Promise<{ fileName: string }> {
  const model = buildMonthSummary(input)

  onProgress?.('Preparando el documento...')
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])

  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const pageWidth = doc.internal.pageSize.getWidth()
  const contentWidth = pageWidth - MARGIN * 2
  let y = MARGIN

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.setTextColor(...COLORS.primary)
  doc.text(model.title.charAt(0).toUpperCase() + model.title.slice(1), MARGIN, y + 6)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...COLORS.muted)
  doc.text(model.generatedLabel, pageWidth - MARGIN, y + 6, { align: 'right' })
  y += 12

  if (model.issuerLines.length > 0) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(...COLORS.text)
    doc.text(model.issuerLines[0] ?? '', MARGIN, y)
    y += 4.5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...COLORS.muted)
    for (const line of model.issuerLines.slice(1)) {
      doc.text(line, MARGIN, y)
      y += 4
    }
  }
  y += 4

  const boxHeight = 22
  doc.setFillColor(...COLORS.panel)
  doc.roundedRect(MARGIN, y, contentWidth, boxHeight, 2, 2, 'F')
  const cells = [
    { label: 'Objetivo del mes', value: model.totals.objetivo },
    { label: 'Recibido', value: model.totals.recibido },
    { label: 'Falta', value: model.totals.falta },
    { label: 'Avance', value: model.totals.avance },
  ]
  const cellWidth = contentWidth / cells.length
  cells.forEach((cell, index) => {
    const x = MARGIN + cellWidth * index + 4
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...COLORS.muted)
    doc.text(cell.label, x, y + 8)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(...COLORS.text)
    doc.text(cell.value, x, y + 15)
  })
  y += boxHeight + 6

  onProgress?.('Armando la tabla...')
  autoTable(doc, {
    startY: y,
    head: [model.headers],
    body: model.rows,
    margin: { left: MARGIN, right: MARGIN },
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 2.4, textColor: COLORS.text },
    headStyles: { fillColor: COLORS.primary, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [252, 247, 243] },
    columnStyles: {
      2: { cellWidth: 26, halign: 'right' },
      3: { cellWidth: 26, halign: 'right' },
      4: { cellWidth: 26, halign: 'right' },
      5: { cellWidth: 24 },
    },
  })

  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    const pageHeight = doc.internal.pageSize.getHeight()
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...COLORS.muted)
    doc.text('Documento informativo generado por Seguimiento de Pagos.', MARGIN, pageHeight - 9)
    doc.text(`Pagina ${page} de ${pageCount}`, pageWidth - MARGIN, pageHeight - 9, { align: 'right' })
  }

  doc.save(model.fileName)
  return { fileName: model.fileName }
}
