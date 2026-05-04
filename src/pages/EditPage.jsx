import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as XLSX from 'xlsx'
import { useData } from '../context/DataContext'
import InvoiceMetaModal from '../components/InvoiceMetaModal'
import ConfirmModal from '../components/ConfirmModal'

export default function EditPage() {
  const navigate = useNavigate()
  const {
    workbookData,
    sheetNames,
    fileName,
    updateCell,
    addRow,
    deleteRow,
    moveRow,
    addColumn,
    deleteColumn,
    batchUpdateColumn,
    reset,
  } = useData()

  const [activeSheet, setActiveSheet] = useState('')
  const [newColName, setNewColName] = useState('')
  const [search, setSearch] = useState('')
  const [pdfModalOpen, setPdfModalOpen] = useState(false)
  const [confirmState, setConfirmState] = useState(null)
  const [dragFromIdx, setDragFromIdx] = useState(null)
  const [dragOverIdx, setDragOverIdx] = useState(null)
  const [addColError, setAddColError] = useState('')
  const jumpCursorRef = useRef(0)

  useEffect(() => {
    setDragFromIdx(null)
    setDragOverIdx(null)
    setAddColError('')
    jumpCursorRef.current = 0
  }, [activeSheet])

  const askConfirm = (config) => setConfirmState(config)

  useEffect(() => {
    if (!workbookData) {
      navigate('/')
      return
    }
    if (!activeSheet && sheetNames[0]) setActiveSheet(sheetNames[0])
  }, [workbookData, sheetNames, activeSheet, navigate])

  const currentSheet = activeSheet
  const currentRowsForCols =
    (workbookData && currentSheet && workbookData[currentSheet]) || []
  const currentColumns = currentRowsForCols[0]
    ? Object.keys(currentRowsForCols[0])
    : []

  const normKey = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '')
  const pickCol = (exact, partial) => {
    for (const p of exact) {
      const hit = currentColumns.find((c) => normKey(c) === p)
      if (hit) return hit
    }
    for (const p of partial) {
      const hit = currentColumns.find((c) => normKey(c).includes(p))
      if (hit) return hit
    }
    return null
  }
  const detectedAmountCol = pickCol(
    ['amount', 'total'],
    ['amount', 'total']
  )

  useEffect(() => {
    if (!currentSheet || !detectedAmountCol || !batchUpdateColumn) return
    batchUpdateColumn(currentSheet, detectedAmountCol, (v) => {
      if (v === '' || v === null || v === undefined) return v
      const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''))
      return Number.isFinite(n) ? n.toFixed(2) : v
    })
  }, [currentSheet, detectedAmountCol, batchUpdateColumn])

  if (!workbookData || !activeSheet) return null

  const rows = workbookData[activeSheet] || []
  const columns = rows[0] ? Object.keys(rows[0]) : []

  const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '')
  const findCol = (exactPatterns, partialPatterns) => {
    for (const p of exactPatterns) {
      const hit = columns.find((c) => norm(c) === p)
      if (hit) return hit
    }
    for (const p of partialPatterns) {
      const hit = columns.find((c) => norm(c).includes(p))
      if (hit) return hit
    }
    return null
  }
  const qtyCol = findCol(['quantity', 'qty'], ['quantity', 'qty'])
  const unitPriceCol = findCol(
    ['unitprice', 'unitpriceusd', 'rate'],
    ['unitprice', 'price', 'rate']
  )
  const amountCol = findCol(['amount', 'total'], ['amount', 'total'])

  const toNumber = (v) => {
    const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''))
    return Number.isFinite(n) ? n : NaN
  }

  const hasMoreThan2Decimals = (v) => {
    if (v === '' || v === null || v === undefined) return false
    const s = String(v).trim()
    if (!s) return false
    const match = s.match(/\.(\d+)/)
    return !!match && match[1].length > 2
  }

  const invalidPriceCount = unitPriceCol
    ? rows.reduce(
        (n, r) => n + (hasMoreThan2Decimals(r[unitPriceCol]) ? 1 : 0),
        0
      )
    : 0

  const jumpToNextInvalid = () => {
    const nodes = document.querySelectorAll(
      'input[data-invalid-price="true"]'
    )
    if (nodes.length === 0) return
    const idx = jumpCursorRef.current % nodes.length
    const el = nodes[idx]
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.focus()
    el.select?.()
    jumpCursorRef.current = idx + 1
  }

  const handleCellChange = (rowIdx, col, newValue) => {
    updateCell(activeSheet, rowIdx, col, newValue)
    if (!amountCol || !qtyCol || !unitPriceCol) return
    if (col !== qtyCol && col !== unitPriceCol) return

    const currentRow = rows[rowIdx]
    const qtyVal = col === qtyCol ? newValue : currentRow[qtyCol]
    const priceVal = col === unitPriceCol ? newValue : currentRow[unitPriceCol]
    const q = toNumber(qtyVal)
    const p = toNumber(priceVal)
    const amount =
      Number.isFinite(q) && Number.isFinite(p) ? (q * p).toFixed(2) : ''
    updateCell(activeSheet, rowIdx, amountCol, amount)
  }

  const filteredIndices = rows
    .map((_, i) => i)
    .filter((i) => {
      if (!search) return true
      return Object.values(rows[i]).some((v) =>
        String(v ?? '').toLowerCase().includes(search.toLowerCase())
      )
    })

  const downloadJSON = () => {
    const blob = new Blob([JSON.stringify(workbookData, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName.replace(/\.[^.]+$/, '') + '-edited.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const downloadExcel = () => {
    const wb = XLSX.utils.book_new()
    sheetNames.forEach((name) => {
      const ws = XLSX.utils.json_to_sheet(workbookData[name] || [])
      XLSX.utils.book_append_sheet(wb, ws, name)
    })
    XLSX.writeFile(wb, fileName.replace(/\.[^.]+$/, '') + '-edited.xlsx')
  }

  const handleAddColumn = () => {
    const name = newColName.trim()
    if (!name) return
    if (columns.includes(name)) {
      setAddColError(`Column "${name}" already exists.`)
      return
    }
    addColumn(activeSheet, name)
    setNewColName('')
    setAddColError('')
  }

  const canReorder = !search

  const handleDragStart = (e, idx) => {
    setDragFromIdx(idx)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(idx))
  }

  const handleDragOver = (e, idx) => {
    if (dragFromIdx === null) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dragOverIdx !== idx) setDragOverIdx(idx)
  }

  const handleDrop = (e, idx) => {
    e.preventDefault()
    if (dragFromIdx !== null && dragFromIdx !== idx) {
      moveRow(activeSheet, dragFromIdx, idx)
    }
    setDragFromIdx(null)
    setDragOverIdx(null)
  }

  const handleDragEnd = () => {
    setDragFromIdx(null)
    setDragOverIdx(null)
  }

  const handleReset = () => {
    askConfirm({
      title: 'Start New File?',
      message: 'All current changes will be lost. Are you sure?',
      confirmText: 'Yes, Reset',
      onConfirm: () => {
        reset()
        navigate('/')
      },
    })
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-200 bg-white sticky top-0 z-20">
        <div className="max-w-[1400px] mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-sm tracking-tight">
              ED
            </div>
            <div>
              <h1 className="font-semibold text-sm tracking-tight text-slate-900">
                Data Editor
              </h1>
              <p className="text-xs text-slate-500 truncate max-w-xs">
                {fileName || 'Untitled'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={downloadExcel}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition text-sm font-medium text-slate-700"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Excel
            </button>
            <button
              onClick={() => setPdfModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition text-sm font-semibold shadow-sm"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              Download PDF
            </button>
            <button
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition text-sm font-medium text-slate-700"
            >
              New File
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-6 py-6">
        {sheetNames.length > 1 && (
          <div className="flex flex-wrap gap-1 mb-5 p-1 bg-slate-100 rounded-lg w-fit">
            {sheetNames.map((name) => (
              <button
                key={name}
                onClick={() => setActiveSheet(name)}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition ${
                  activeSheet === name
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {name}
                <span className="ml-2 text-xs text-slate-400">
                  {workbookData[name].length}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 mb-4 p-3 bg-slate-50 border border-slate-200 rounded-xl">
          <div className="relative flex-1 min-w-[220px]">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              placeholder="Search any cell..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-3 py-2 rounded-lg bg-white border border-slate-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-100 outline-none text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="New column name"
              value={newColName}
              onChange={(e) => {
                setNewColName(e.target.value)
                if (addColError) setAddColError('')
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleAddColumn()}
              className={`px-3 py-2 rounded-lg bg-white border focus:ring-2 outline-none text-sm text-slate-900 placeholder:text-slate-400 ${
                addColError
                  ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                  : 'border-slate-200 focus:border-slate-400 focus:ring-slate-100'
              }`}
            />
            <button
              onClick={handleAddColumn}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition text-sm font-medium text-slate-700"
            >
              + Column
            </button>
          </div>
          <button
            onClick={() => addRow(activeSheet)}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition text-sm font-medium text-slate-700"
          >
            + Row
          </button>
        </div>

        {addColError && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {addColError}
          </div>
        )}

        {qtyCol && unitPriceCol && amountCol && (
          <div className="mb-4 flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>
              <span className="font-semibold">{amountCol}</span> is auto-calculated from{' '}
              <span className="font-semibold">{qtyCol}</span> ×{' '}
              <span className="font-semibold">{unitPriceCol}</span>
            </span>
          </div>
        )}

        {unitPriceCol && invalidPriceCount > 0 && (
          <div className="mb-4 flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            <svg className="w-3.5 h-3.5 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span>
              <span className="font-semibold">{invalidPriceCount}</span>{' '}
              <span className="font-semibold">{unitPriceCol}</span>{' '}
              cell{invalidPriceCount > 1 ? 's have' : ' has'} more than 2 decimal places — please fix manually.
            </span>
            <button
              onClick={jumpToNextInvalid}
              className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-600 text-white font-semibold hover:bg-red-700 transition text-xs"
            >
              Jump to next
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-auto max-h-[calc(100vh-280px)]">
            {rows.length === 0 ? (
              <div className="p-16 text-center">
                <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                  <svg className="w-6 h-6 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 mb-1">
                  No data yet
                </h3>
                <p className="text-sm text-slate-500">
                  Click "+ Row" to add your first entry.
                </p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-slate-50 sticky top-0 z-10">
                  <tr className="border-b border-slate-200">
                    <th className="w-8" aria-label="Drag handle"></th>
                    <th className="px-3 py-2.5 text-left font-semibold text-slate-500 text-xs uppercase tracking-wider w-12">
                      #
                    </th>
                    {columns.map((col) => (
                      <th
                        key={col}
                        className="px-3 py-2.5 text-left font-semibold text-slate-700 text-xs uppercase tracking-wider whitespace-nowrap group"
                      >
                        <div className="flex items-center gap-2">
                          <span>{col}</span>
                          <button
                            onClick={() =>
                              askConfirm({
                                title: 'Delete Column',
                                message: `Column "${col}" will be removed from every row. Are you sure?`,
                                confirmText: 'Delete Column',
                                onConfirm: () =>
                                  deleteColumn(activeSheet, col),
                              })
                            }
                            className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-600 transition"
                            title="Delete column"
                          >
                            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="18" y1="6" x2="6" y2="18" />
                              <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                          </button>
                        </div>
                      </th>
                    ))}
                    <th className="px-3 py-2.5 w-12"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredIndices.map((i) => {
                    const isDragging = dragFromIdx === i
                    const isDropTarget =
                      dragOverIdx === i &&
                      dragFromIdx !== null &&
                      dragFromIdx !== i
                    const insertAbove =
                      isDropTarget && dragFromIdx > i
                    const insertBelow =
                      isDropTarget && dragFromIdx < i
                    return (
                    <tr
                      key={i}
                      onDragOver={
                        canReorder ? (e) => handleDragOver(e, i) : undefined
                      }
                      onDrop={
                        canReorder ? (e) => handleDrop(e, i) : undefined
                      }
                      onDragEnd={handleDragEnd}
                      className={`border-b transition-colors ${
                        isDragging
                          ? 'opacity-30 border-slate-100'
                          : 'border-slate-100 hover:bg-slate-50/50'
                      } ${
                        insertAbove ? 'border-t-2 border-t-indigo-500' : ''
                      } ${
                        insertBelow ? 'border-b-2 border-b-indigo-500' : ''
                      }`}
                    >
                      <td className="px-1 py-1 w-8">
                        {canReorder ? (
                          <div
                            draggable
                            onDragStart={(e) => handleDragStart(e, i)}
                            className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-700 flex items-center justify-center py-1 rounded hover:bg-slate-100 transition"
                            title="Drag to reorder"
                          >
                            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                              <circle cx="9" cy="6" r="1.5" />
                              <circle cx="15" cy="6" r="1.5" />
                              <circle cx="9" cy="12" r="1.5" />
                              <circle cx="15" cy="12" r="1.5" />
                              <circle cx="9" cy="18" r="1.5" />
                              <circle cx="15" cy="18" r="1.5" />
                            </svg>
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-1 text-slate-400 text-xs font-mono">
                        {i + 1}
                      </td>
                      {columns.map((col) => {
                        const isAmount = col === amountCol
                        const isUnitPrice = col === unitPriceCol
                        const cellValue = rows[i][col]
                        const isInvalidPrice =
                          isUnitPrice && hasMoreThan2Decimals(cellValue)
                        return (
                          <td key={col} className="px-1 py-1">
                            <input
                              type="text"
                              readOnly={isAmount}
                              value={cellValue ?? ''}
                              onChange={(e) =>
                                handleCellChange(i, col, e.target.value)
                              }
                              data-invalid-price={
                                isInvalidPrice ? 'true' : undefined
                              }
                              title={
                                isAmount
                                  ? 'Auto-calculated: Quantity × Unit Price'
                                  : isInvalidPrice
                                  ? 'More than 2 decimal places — please edit to keep only 2 digits after the decimal point.'
                                  : undefined
                              }
                              className={`w-full px-2 py-1.5 rounded-md outline-none min-w-[120px] text-sm transition ${
                                isAmount
                                  ? 'border border-transparent bg-amber-50 text-amber-900 cursor-not-allowed font-medium'
                                  : isInvalidPrice
                                  ? 'border border-red-400 bg-red-50 text-red-700 font-semibold focus:border-red-500 focus:ring-2 focus:ring-red-100'
                                  : 'border border-transparent text-slate-800 hover:bg-slate-50 focus:bg-white focus:border-slate-400 focus:ring-2 focus:ring-slate-100'
                              }`}
                            />
                          </td>
                        )
                      })}
                      <td className="px-2 py-1 text-right">
                        <button
                          onClick={() =>
                            askConfirm({
                              title: 'Delete Row',
                              message: `Row #${i + 1} will be removed. Are you sure?`,
                              confirmText: 'Delete Row',
                              onConfirm: () => deleteRow(activeSheet, i),
                            })
                          }
                          className="text-slate-400 hover:text-red-600 p-1 rounded transition"
                          title="Delete row"
                        >
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 text-xs text-slate-600 flex justify-between">
            <span>
              <span className="font-semibold text-slate-900">
                {filteredIndices.length}
              </span>{' '}
              of {rows.length} rows
              {search && ' (filtered)'}
            </span>
            <span>
              <span className="font-semibold text-slate-900">
                {columns.length}
              </span>{' '}
              columns
            </span>
          </div>
        </div>
      </main>

      <InvoiceMetaModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        rows={rows}
        fileName={fileName}
      />

      <ConfirmModal
        open={!!confirmState}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmText={confirmState?.confirmText}
        onConfirm={confirmState?.onConfirm}
        onClose={() => setConfirmState(null)}
      />
    </div>
  )
}
