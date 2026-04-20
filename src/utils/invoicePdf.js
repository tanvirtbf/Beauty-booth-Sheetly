import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

export const DEFAULT_COMPANY = {
  name: 'Baycos Inc.',
  lines: [
    '501 Silverside Rd',
    'Wilmington, DE 19809 US',
    '+1 9293939688',
    'CONTACT@BAYCOS.COM',
  ],
}

export const DEFAULT_BILL_TO = {
  name: 'RAMNODE AND BEAUTY BOOTH TRADING W.L.L',
  lines: [
    'B1-135 DRAGON MART BARWA COMMERCIAL',
    'AVENUE DOHA Qatar 13625',
  ],
}

const normalize = (s) =>
  String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '')

const AMOUNT_KEYWORDS = ['amount', 'total', 'subtotal', 'linetotal', 'grandtotal']

export function detectNumericColumns(rows, columns) {
  const numeric = new Set()
  columns.forEach((col) => {
    let numCount = 0
    let nonEmpty = 0
    for (const row of rows) {
      const v = row[col]
      if (v !== '' && v !== null && v !== undefined) {
        nonEmpty++
        if (Number.isFinite(toNumber(v))) numCount++
      }
    }
    if (nonEmpty > 0 && numCount / nonEmpty >= 0.6) numeric.add(col)
  })
  return numeric
}

export function detectAmountColumn(rows) {
  if (!rows || rows.length === 0) return null
  const columns = Object.keys(rows[0])
  const numeric = detectNumericColumns(rows, columns)
  for (const keyword of AMOUNT_KEYWORDS) {
    const found = columns.find(
      (c) => numeric.has(c) && normalize(c).includes(keyword)
    )
    if (found) return found
  }
  for (let i = columns.length - 1; i >= 0; i--) {
    if (numeric.has(columns[i])) return columns[i]
  }
  return null
}

const toNumber = (v) => {
  const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''))
  return Number.isFinite(n) ? n : NaN
}

export function computeInvoiceTotal(rows) {
  if (!rows || rows.length === 0) return 0
  const amountCol = detectAmountColumn(rows)
  if (!amountCol) return 0
  return rows.reduce((sum, r) => {
    const n = toNumber(r[amountCol])
    return sum + (Number.isFinite(n) ? n : 0)
  }, 0)
}

function formatMoney(n, currency = 'USD') {
  if (!Number.isFinite(n)) return ''
  const code = (currency || 'USD').toString().trim().toUpperCase()
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n)
  } catch {
    return `${code} ${n.toFixed(2)}`
  }
}

function drawPageNumber(doc, pageW, pageH) {
  const page = doc.internal.getCurrentPageInfo().pageNumber
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(120)
  doc.text(`Page: ${page} / {totalPages}`, pageW / 2, pageH - 20, {
    align: 'center',
  })
  doc.setTextColor(0)
}

function drawHeader(doc, pageW, margin, company) {
  let y = margin
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(30, 30, 60)
  doc.text(company.name, margin, y + 12)
  doc.setTextColor(0)
  y += 24

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(70)
  company.lines.forEach((line) => {
    if (!line) return
    doc.text(String(line), margin, y)
    y += 12
  })
  doc.setTextColor(0)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(30)
  doc.setTextColor(40, 40, 70)
  doc.text('INVOICE', pageW - margin, margin + 24, { align: 'right' })
  doc.setTextColor(0)
}

function drawBillToAndMeta(doc, pageW, margin, billTo, meta) {
  const billY = 140

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(130)
  doc.text('BILL TO', margin, billY)
  doc.setTextColor(0)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  const billName = doc.splitTextToSize(billTo.name || '', 260)
  billName.forEach((line, i) => doc.text(line, margin, billY + 16 + i * 13))

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(60)
  let by = billY + 16 + billName.length * 13 + 2
  ;(billTo.lines || []).forEach((line) => {
    if (!line) return
    const wrapped = doc.splitTextToSize(String(line), 260)
    wrapped.forEach((w) => {
      doc.text(w, margin, by)
      by += 12
    })
  })
  doc.setTextColor(0)

  const metaX = pageW - margin - 210
  const metaPairs = [
    ['Invoice #', meta.invoiceNumber || ''],
    ['Date', meta.date || ''],
    ['Terms', meta.terms || ''],
    ['Currency', meta.currency || ''],
  ]
  doc.setFontSize(9)
  metaPairs.forEach((pair, i) => {
    const yy = billY + i * 16
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(130)
    doc.text(pair[0], metaX, yy)
    doc.setTextColor(0)
    doc.setFont('helvetica', 'normal')
    doc.text(String(pair[1]), pageW - margin, yy, { align: 'right' })
  })

  return Math.max(by, billY + 4 * 16) + 20
}

function drawFooter(doc, pageW, pageH, margin, startY, meta, balanceDue) {
  const bottomMargin = 40
  const footerHeight = 180
  let y = startY

  if (y + footerHeight > pageH - bottomMargin) {
    doc.addPage()
    drawPageNumber(doc, pageW, pageH)
    y = margin + 10
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(130)
  doc.text('BALANCE DUE', pageW - margin, y, { align: 'right' })
  doc.setTextColor(0)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text(formatMoney(balanceDue, meta.currency), pageW - margin, y + 22, {
    align: 'right',
  })

  const colY = y + 50
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(130)
  doc.text('DESCRIPTION OF PACKAGES', margin, colY)
  doc.setTextColor(0)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  const pkgLines = doc.splitTextToSize(String(meta.packages || ''), 300)
  pkgLines.forEach((line, i) => doc.text(line, margin, colY + 16 + i * 13))

  const gwY = colY + 16 + pkgLines.length * 13 + 14
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(130)
  doc.text('GROSS WEIGHT', margin, gwY)
  doc.setTextColor(0)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.text(String(meta.grossWeight || ''), margin, gwY + 14)

  const sigRight = pageW - margin
  const sigLeft = sigRight - 190
  const sigY = colY + 70
  doc.setDrawColor(150)
  doc.line(sigLeft, sigY, sigRight, sigY)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(130)
  doc.text('Authorized Signature & Stamp', sigRight, sigY + 14, {
    align: 'right',
  })
  doc.setTextColor(0)
}

export function generateInvoicePDF({ rows, meta, outputFileName }) {
  const doc = new jsPDF({ unit: 'pt', format: 'letter', compress: true })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 40

  const dataRows = rows || []
  const columns = dataRows.length > 0 ? Object.keys(dataRows[0]) : []
  const numericCols = detectNumericColumns(dataRows, columns)
  const computedTotal = computeInvoiceTotal(dataRows)

  const company = {
    name: meta.company?.name || DEFAULT_COMPANY.name,
    lines: meta.company?.lines?.length
      ? meta.company.lines
      : DEFAULT_COMPANY.lines,
  }
  const billTo = {
    name: meta.billTo?.name || DEFAULT_BILL_TO.name,
    lines: meta.billTo?.lines?.length
      ? meta.billTo.lines
      : DEFAULT_BILL_TO.lines,
  }

  const balanceDueNum = toNumber(meta.balanceDue)
  const balanceDue = Number.isFinite(balanceDueNum)
    ? balanceDueNum
    : computedTotal

  drawHeader(doc, pageW, margin, company)
  const tableStartY = drawBillToAndMeta(doc, pageW, margin, billTo, {
    ...meta,
    currency: meta.currency || 'USD',
  })

  const tableBody = dataRows.map((row) =>
    columns.map((col) => String(row[col] ?? ''))
  )

  autoTable(doc, {
    startY: tableStartY,
    head: [columns],
    body: tableBody.length
      ? tableBody
      : [columns.map((_, i) => (i === 0 ? '(no rows)' : ''))],
    margin: { left: margin, right: margin, bottom: 60 },
    theme: 'grid',
    tableWidth: 'auto',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 6,
      overflow: 'linebreak',
      halign: 'left',
      valign: 'top',
      lineColor: [220, 220, 225],
      lineWidth: 0.5,
      textColor: 30,
    },
    headStyles: {
      fillColor: [45, 45, 75],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
      valign: 'top',
    },
    bodyStyles: {
      halign: 'left',
      valign: 'top',
    },
    didDrawPage: () => {
      drawPageNumber(doc, pageW, pageH)
    },
  })

  const afterTableY = (doc.lastAutoTable?.finalY ?? tableStartY) + 28
  drawFooter(doc, pageW, pageH, margin, afterTableY, meta, balanceDue)

  const totalPages = doc.internal.getNumberOfPages()
  if (typeof doc.putTotalPages === 'function') {
    doc.putTotalPages('{totalPages}', String(totalPages))
  }

  doc.save(outputFileName)
}
