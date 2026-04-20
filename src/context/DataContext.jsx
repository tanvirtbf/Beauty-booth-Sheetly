import { createContext, useCallback, useContext, useState } from 'react'

const DataContext = createContext(null)

export function DataProvider({ children }) {
  const [workbookData, setWorkbookData] = useState(null)
  const [sheetNames, setSheetNames] = useState([])
  const [fileName, setFileName] = useState('')

  const loadWorkbook = useCallback((data, names, name) => {
    setWorkbookData(data)
    setSheetNames(names)
    setFileName(name)
  }, [])

  const updateCell = useCallback((sheet, rowIndex, column, value) => {
    setWorkbookData((prev) => {
      const next = { ...prev }
      const rows = [...next[sheet]]
      rows[rowIndex] = { ...rows[rowIndex], [column]: value }
      next[sheet] = rows
      return next
    })
  }, [])

  const addRow = useCallback((sheet) => {
    setWorkbookData((prev) => {
      const next = { ...prev }
      const cols = next[sheet][0] ? Object.keys(next[sheet][0]) : []
      const empty = cols.reduce((acc, c) => ({ ...acc, [c]: '' }), {})
      next[sheet] = [...next[sheet], empty]
      return next
    })
  }, [])

  const deleteRow = useCallback((sheet, rowIndex) => {
    setWorkbookData((prev) => {
      const next = { ...prev }
      next[sheet] = next[sheet].filter((_, i) => i !== rowIndex)
      return next
    })
  }, [])

  const moveRow = useCallback((sheet, fromIdx, toIdx) => {
    setWorkbookData((prev) => {
      if (!prev || !prev[sheet]) return prev
      const rows = [...prev[sheet]]
      if (
        fromIdx < 0 ||
        fromIdx >= rows.length ||
        toIdx < 0 ||
        toIdx >= rows.length ||
        fromIdx === toIdx
      ) {
        return prev
      }
      const [moved] = rows.splice(fromIdx, 1)
      rows.splice(toIdx, 0, moved)
      return { ...prev, [sheet]: rows }
    })
  }, [])

  const addColumn = useCallback((sheet, colName) => {
    if (!colName) return
    setWorkbookData((prev) => {
      const next = { ...prev }
      next[sheet] = next[sheet].map((row) => ({ ...row, [colName]: '' }))
      if (next[sheet].length === 0) next[sheet] = [{ [colName]: '' }]
      return next
    })
  }, [])

  const deleteColumn = useCallback((sheet, colName) => {
    setWorkbookData((prev) => {
      const next = { ...prev }
      next[sheet] = next[sheet].map((row) => {
        const { [colName]: _, ...rest } = row
        return rest
      })
      return next
    })
  }, [])

  const reset = useCallback(() => {
    setWorkbookData(null)
    setSheetNames([])
    setFileName('')
  }, [])

  const batchUpdateColumn = useCallback((sheet, col, transformer) => {
    setWorkbookData((prev) => {
      if (!prev || !prev[sheet]) return prev
      let changed = false
      const newRows = prev[sheet].map((row) => {
        const oldVal = row[col]
        const newVal = transformer(oldVal)
        if (newVal !== oldVal) {
          changed = true
          return { ...row, [col]: newVal }
        }
        return row
      })
      if (!changed) return prev
      return { ...prev, [sheet]: newRows }
    })
  }, [])

  return (
    <DataContext.Provider
      value={{
        workbookData,
        sheetNames,
        fileName,
        loadWorkbook,
        updateCell,
        addRow,
        deleteRow,
        moveRow,
        addColumn,
        deleteColumn,
        batchUpdateColumn,
        reset,
      }}
    >
      {children}
    </DataContext.Provider>
  )
}

export const useData = () => {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used inside DataProvider')
  return ctx
}
